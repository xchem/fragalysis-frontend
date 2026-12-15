// The concatenated structure appends every supplied SDF atom in record order.
export function contactGraph(structure, receptor, ligand, contacts, data, profile) {
  const ligandOffset = structure.atomCount - ligand.atomCount;
  const receptorIndices = [];
  receptor.eachAtom(a => receptorIndices.push(a.index));
  const partnerAtom = index => {
    const a = receptor.getAtomProxy(receptorIndices[index]);
    return {
      atomname: a.atomname,
      serial: a.serial,
      element: a.element,
      resname: a.resname,
      resno: a.resno,
      inscode: a.inscode,
      chainname: a.chainname,
      chainid: a.chainid,
      modelIndex: a.modelIndex,
      water: a.isWater(),
      altloc: a.altloc
    };
  };
  const ligandAtoms = [];
  ligand.eachAtom(a => ligandAtoms.push({ element: a.element, formalCharge: a.formalCharge, coords: [a.x, a.y, a.z] }));
  const edges = [];
  data.picking.array.forEach((pick, row) => {
    // Picking contains the contactStore indices *after* all class, refinement and selection filters.
    const { index1, index2, type } = contacts.contactStore;
    const sets = [index1[pick], index2[pick]].map(feature => Array.from(contacts.features.atomSets[feature]));
    const ligandSide = sets.findIndex(set => set.every(idx => idx >= ligandOffset));
    if (ligandSide < 0 || !sets[1 - ligandSide].every(idx => idx < ligandOffset)) return;
    const partnerAtoms = sets[1 - ligandSide].map(partnerAtom);
    const distance = Math.hypot(
      ...[0, 1, 2].map(axis => data.position1[row * 3 + axis] - data.position2[row * 3 + axis])
    );
    edges.push({
      type: type[pick],
      ligandAtoms: sets[ligandSide].map(idx => idx - ligandOffset),
      partnerAtoms,
      distance,
      distanceKind: sets.every(set => set.length === 1) ? 'atom–atom' : 'feature-centre'
    });
  });
  return {
    schema: 1,
    provider: 'ngl',
    version: '2.0.0-dev.37',
    profile,
    warnings: profile.conformer ? [`Using receptor conformer ${profile.conformer} with common atoms.`] : [],
    ligandAtoms,
    contacts: edges
  };
}
