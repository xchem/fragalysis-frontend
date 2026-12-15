// Source IDs are zero-based atom record positions in the single ligand CTAB (including explicit H).
// RDKit's V3000 writer emits rows in molecule order, even for an originally non-sequential V3000 file.
const atomRows = mol => {
  const block = mol
    .get_v3Kmolblock()
    .split('M  V30 BEGIN ATOM\n')[1]
    ?.split('M  V30 END ATOM')[0];
  if (!block) throw new Error('RDKit returned no ligand atom table.');
  return block
    .trimEnd()
    .replace(/-\r?\nM {2}V30 /g, '')
    .split('\n')
    .map(line => {
      const [, , , element, x, y, z] = line.trim().split(/\s+/);
      return { element: element.toUpperCase(), coords: [x, y, z].map(Number) };
    });
};

export const mapDepictionAtoms = (source, retained) => {
  // Compare the two coordinate tables written by the same RDKit molecule before generating 2D coordinates.
  // Ambiguous coincident atoms must never silently acquire each other's contact lines.
  const key = atom => JSON.stringify([atom.element, ...atom.coords]);
  const index = new Map();
  source.forEach((atom, id) => {
    const value = key(atom);
    index.set(value, index.has(value) ? null : id);
  });
  return retained.map(atom => {
    const id = index.get(key(atom));
    if (!Number.isInteger(id)) throw new Error('Ambiguous ligand atom mapping.');
    return id;
  });
};

export const createLigandDepiction = (rdkit, sdf, graph) => {
  if (
    typeof sdf !== 'string' ||
    !/^M {2}END\s*$/m.test(sdf) ||
    sdf.split(/^\$\$\$\$[^\S\n]*$/m).filter(part => part.trim()).length !== 1
  ) {
    throw new Error('Expected one ligand MOL/SDF coordinate record.');
  }
  const mol = rdkit.get_mol(sdf, JSON.stringify({ removeHs: false }));
  if (!mol) throw new Error('RDKit could not read this ligand.');
  try {
    const original = atomRows(mol);
    const chemistry = JSON.parse(mol.get_json());
    if (!graph.ligandAtoms) {
      // Native atom positions come through PDB (three decimal places).
      // Match XH–π ring centres to the original CTAB ring membership.
      const rings = chemistry.molecules[0].extensions?.find(ext => ext.name === 'rdkitRepresentation')?.atomRings || [];
      for (const contact of graph.contacts) {
        const candidates = contact.ring ? rings : original.map((_, id) => [id]);
        const matches = candidates.filter(ids =>
          contact.xyz.every(
            (value, axis) =>
              Math.abs(value - ids.reduce((sum, id) => sum + original[id].coords[axis], 0) / ids.length) <= 0.003
          )
        );
        if (matches.length !== 1) throw new Error('Ambiguous Moorhen ligand atom mapping.');
        contact.ligandAtoms = matches[0];
      }
      graph.ligandAtoms = original;
    }
    if (
      chemistry.molecules[0].atoms.some(
        (atom, id) =>
          graph.ligandAtoms[id]?.formalCharge !== undefined &&
          (atom.chg ?? chemistry.defaults.atom.chg) !== graph.ligandAtoms[id].formalCharge
      )
    ) {
      throw new Error('The detector and RDKit disagree on a ligand formal charge.');
    }
    if (
      original.length !== graph.ligandAtoms.length ||
      original.some(({ element, coords }, id) => {
        const source = graph.ligandAtoms[id];
        // NGL stores coordinates as float32. The RDKit CTAB writer uses six decimal places.
        return (
          (['D', 'T'].includes(source.element) ? 'H' : source.element.toUpperCase()) !== element ||
          coords.some(
            (v, axis) =>
              !Number.isFinite(v) ||
              !Number.isFinite(source.coords[axis]) ||
              Math.abs(Math.fround(v) - source.coords[axis]) > 0.00005
          )
        );
      })
    )
      throw new Error('Ligand atom identity differs between the detector and RDKit.');
    const referenced = new Set(graph.contacts.flatMap(contact => contact.ligandAtoms));
    const keepHydrogens = original.some((atom, id) => ['H', 'D', 'T'].includes(atom.element) && referenced.has(id));
    if (!keepHydrogens) mol.remove_hs_in_place();
    const mapping = keepHydrogens ? original.map((_, id) => id) : mapDepictionAtoms(original, atomRows(mol));
    if (!mol.set_new_coords()) throw new Error('RDKit could not lay out this ligand.');
    // Extract atom centres and the drawing from ONE draw call: two draws can autoscale differently.
    const svg = mol.get_svg_with_highlights(
      JSON.stringify({
        width: 184,
        height: 142,
        atoms: mapping.map((_, idx) => idx),
        bonds: [],
        atomHighlightsAreCircles: true,
        standardColoursForHighlightedAtoms: true,
        clearBackground: false,
        highlightRadius: 0.06
      })
    );
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const positions = {};
    doc.querySelectorAll('ellipse').forEach(ellipse => {
      const cls = /^atom-(\d+)$/.exec(ellipse.getAttribute('class'));
      if (!cls) return;
      const id = mapping[Number(cls[1])];
      const x = parseFloat(ellipse.getAttribute('cx'));
      const y = parseFloat(ellipse.getAttribute('cy'));
      if (Number.isInteger(id) && Number.isFinite(x) && Number.isFinite(y)) positions[id] = { x, y };
      ellipse.remove();
    });
    if (
      !mapping.length ||
      Object.keys(positions).length !== mapping.length ||
      [...referenced].some(id => !positions[id])
    ) {
      throw new Error('RDKit could not locate the interacting ligand atoms.');
    }
    return { positions, svg: new XMLSerializer().serializeToString(doc.documentElement) };
  } finally {
    mol.delete();
  }
};
