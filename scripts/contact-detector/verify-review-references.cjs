// Offline comparison with the original NGL contact representation and published structural observations.
// Supply a directory of <id>.pdb and <id>.sdf files as documented under revision step 6d.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const examples = [
  {
    id: '2reg',
    expected: [
      [2, 'TRP', 43],
      [2, 'TRP', 90],
      [2, 'TRP', 205]
    ]
  },
  {
    id: '3ptb',
    expected: [
      [1, 'ASP', 189],
      [4, 'GLY', 219],
      [4, 'HOH', 416]
    ]
  },
  {
    id: '1acj',
    expected: [
      [3, 'TRP', 84],
      [3, 'PHE', 330]
    ]
  },
  { id: '3hs4', expected: [[7, 'ZN', 301]] },
  { id: '1p5e', expected: [[5, 'LEU', 83]] },
  {
    id: '3pxf',
    hydrophobic: true,
    expected: [
      [1, 'LYS', 33],
      [4, 'ASP', 145],
      [4, 'PHE', 146],
      [6, 'LEU', 55],
      [6, 'LYS', 56]
    ]
  }
];

const signature = (type, ligandAtoms, serials, distance) =>
  JSON.stringify([
    type,
    Array.from(ligandAtoms).sort((a, b) => a - b),
    Array.from(serials).sort((a, b) => a - b),
    Math.round(distance * 10000)
  ]);

async function compare(NGL, window, detector, folder, { id, hydrophobic = false, expected }) {
  const pdb = fs.readFileSync(path.join(folder, id + '.pdb'), 'utf8');
  const sdf = fs.readFileSync(path.join(folder, id + '.sdf'), 'utf8');
  const { graph } = await detector.detectContacts({ pdb, sdf, diagram: true, parameters: { hydrophobic } });
  const resources = [];
  const own = resource => {
    resources.push(resource);
    return resource;
  };
  try {
    const protein = own(await NGL.autoLoad(new window.Blob([pdb]), { ext: 'pdb' }));
    const ligand = own(await NGL.autoLoad(new window.Blob([sdf]), { ext: 'sdf' }));
    const alternate = graph.profile.conformer;
    const excluded = [];
    protein.eachResidue(residue => {
      if (residue.isIon() && residue.atomCount > 1) residue.eachAtom(atom => excluded.push(atom.index));
    });
    let receptor = own(
      protein.getView(new NGL.Selection(alternate ? `not ligand and (% or %${alternate})` : 'not ligand'))
    );
    if (excluded.length) {
      const ignored = new Set(excluded);
      const indices = [];
      receptor.eachAtom(atom => {
        if (!ignored.has(atom.index)) indices.push(atom.index);
      });
      receptor = own(protein.getView(new NGL.Selection('@' + indices.join(','))));
    }
    if (id === '2reg') assert.ok(graph.contacts.every(c => c.partnerAtoms.every(a => a.resname !== 'CHT')));
    const structure = own(NGL.concatStructures('reference', receptor, ligand));
    const view = own(structure.getView(new NGL.Selection('/0 or /1')));
    const geometry = NGL.RepresentationRegistry.get('contact').prototype.getContactData.call(
      { ...detector.contactDefaults, hydrophobic, filterSele: ['/0', '/1'] },
      view
    );
    const contacts = geometry.picking.contacts;
    const native = Array.from(geometry.picking.array, (pick, row) => {
      const endpoints = [contacts.contactStore.index1[pick], contacts.contactStore.index2[pick]].map(feature =>
        Array.from(contacts.features.atomSets[feature])
      );
      const ligandSide = endpoints[0][0] >= receptor.atomCount ? 0 : 1;
      const distance = Math.hypot(
        ...[0, 1, 2].map(axis => geometry.position1[3 * row + axis] - geometry.position2[3 * row + axis])
      );
      return signature(
        contacts.contactStore.type[pick],
        endpoints[ligandSide].map(i => i - receptor.atomCount),
        endpoints[1 - ligandSide].map(i => structure.getAtomProxy(i).serial),
        distance
      );
    });
    assert.deepEqual(
      graph.contacts
        .map(c =>
          signature(
            c.type,
            c.ligandAtoms,
            c.partnerAtoms.map(a => a.serial),
            c.distance
          )
        )
        .sort(),
      native.sort()
    );
    for (const [type, name, number] of expected) {
      assert.ok(
        graph.contacts.some(
          c =>
            c.type === type && c.partnerAtoms.some(a => a.chainname === 'A' && a.resname === name && a.resno === number)
        ),
        `${id} missing ${name} ${number} category ${type}`
      );
    }
    console.log(id, native.length, 'contacts agree with native NGL. Reference assignments checked:', expected.length);
  } finally {
    resources.reverse().forEach(resource => resource.dispose());
  }
}

async function main() {
  const folder = process.argv[2];
  if (!folder) throw new Error('Supply the local reference PDB/SDF directory.');
  const detector = await import('../../js/viewer/contacts/vendor/detector.mjs');
  const { window } = new JSDOM('');
  const NGL = {};
  try {
    vm.runInNewContext(fs.readFileSync(require.resolve('ngl/dist/ngl.js'), 'utf8'), {
      exports: NGL,
      module: { exports: NGL },
      window,
      document: window.document,
      navigator: window.navigator,
      self: window,
      console,
      setTimeout,
      clearTimeout,
      FileReader: window.FileReader,
      File: window.File,
      Blob: window.Blob,
      Uint8Array,
      Float32Array,
      ArrayBuffer
    });
    for (const example of examples) await compare(NGL, window, detector, folder, example);
  } finally {
    window.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
