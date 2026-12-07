// Keep Coot's scratch molecules outside both the visible scene and its molecule list.
// A card may disappear while the worker is busy. Always wait for the command to
// finish before disposing the models it references.
const polymerResidues = new Set(
  'ALA ARG ASN ASP CYS GLN GLU GLY HIS ILE LEU LYS MET PHE PRO SER THR TRP TYR VAL MSE A C G U DA DC DG DT'.split(' ')
);

export const reviewReceptor = (pdb, altloc, excludeWater = false) => {
  const lines = pdb.split(/\r?\n/);
  if (lines.filter(line => line.startsWith('MODEL ')).length > 1)
    throw Error('Unsupported multiple coordinate models.');
  const atoms = lines.filter(line => /^(ATOM  |HETATM)/.test(line));
  const groups = new Map();
  atoms.forEach(line => {
    const residue = line.slice(17, 27);
    groups.set(residue, (groups.get(residue) || 0) + 1);
  });
  const modres = new Set(lines.filter(line => line.startsWith('MODRES')).map(line => line.slice(12, 15).trim()));
  const receptor = atoms.filter(line => {
    const name = line.slice(17, 20).trim();
    if (['HOH', 'DOD', 'WAT'].includes(name)) return !excludeWater;
    return (
      line.startsWith('ATOM  ') ||
      polymerResidues.has(name) ||
      modres.has(name) ||
      (groups.get(line.slice(17, 27)) === 1 && /^(CA|ZN|MG|MN|FE|CO|NI|CU|NA|K|CL|BR|IOD|CD|SR|BA)$/.test(name))
    );
  });
  if (!receptor.length) throw Error('Unsupported receptor without polymer, water or ions.');
  const alternatives = [...new Set(receptor.map(line => line[16]?.trim()).filter(Boolean))].sort();
  const conformer = alternatives.length ? (altloc && altloc !== '0' ? altloc : alternatives[0]) : '';
  if (conformer && !alternatives.includes(conformer))
    throw Error('Unsupported receptor conformer for this observation.');
  return { pdb: receptor.filter(line => !line[16].trim() || line[16] === conformer).join('\n') + '\nEND\n', conformer };
};

export async function calculateMoorhenReviewContacts(instance, { pdb, sdf, altloc, excludeWater, signal }) {
  const receptor = reviewReceptor(pdb, altloc, excludeWater);
  const coot = instance.cootCommand;
  const command = async (name, args, returnType) => {
    const reply = await instance.commandCentre.cootCommand({ command: name, commandArgs: args, returnType }, false);
    if (reply.data.result.status !== 'Completed') throw Error(`Moorhen failed to run ${name}.`);
    return reply.data.result.result;
  };
  const scratch = [];
  const read = async text => {
    const result = await command('read_coords_string', [text, 'Review'], 'status');
    if (!Number.isInteger(result?.first) || result.first < 0) throw Error('Unsupported molecular coordinates.');
    scratch.push(result.first);
    return result.first;
  };
  let merged;
  try {
    signal.throwIfAborted();
    const converted = await command('mol_text_to_pdb', [sdf, 'UNL', 10, 100, true, false], 'str_str_pair');
    if (!converted.first || !converted.second) throw Error('Unsupported ligand coordinates or dictionary.');
    signal.throwIfAborted();
    const protein = await read(receptor.pdb);
    const ligand = await read(
      converted.first
        .split(/\r?\n/)
        .map(line => (/^(ATOM  |HETATM)/.test(line) ? line.slice(0, 21) + 'L' + line.slice(22) : line))
        .join('\n')
    );
    await command('read_dictionary_string', [converted.second, ligand], 'status');
    signal.throwIfAborted();
    merged = await coot.make_merged_molecule(protein, '/*', ligand, '/*');
    if (!Number.isInteger(merged?.imol) || merged.imol < 0)
      throw Error('Moorhen could not merge the review coordinates.');
    await command('read_dictionary_string', [converted.second, merged.imol], 'status');
    const chains = merged.chains.filter(chain => chain.imol === ligand);
    if (chains.length !== 1) throw Error('Unsupported ligand chain mapping.');
    const chain = chains[0].chainId;
    const selection = `//${chain}`;
    const sourceChain = id => merged.chains.find(entry => entry.chainId === id)?.sourceChainId ?? id;
    const contacts = [];
    const add = (type, xyz, partner, distance, distanceKind, ring = false) => {
      contacts.push({
        type,
        xyz,
        ring,
        distance,
        distanceKind,
        partnerAtoms: [
          {
            resname: partner.resName,
            resno: partner.resNo,
            inscode: partner.insCode || '',
            chainname: sourceChain(partner.chainId),
            atomname: partner.atomName,
            altloc: partner.altLoc || '',
            modelIndex: 0,
            water: ['HOH', 'WAT', 'DOD'].includes(partner.resName)
          }
        ]
      });
    };
    for (const bond of await coot.get_h_bonds_between(merged.imol, selection, '/*')) {
      const donor = bond.donor || bond.hydrogen;
      const [endpoint, partner] = bond.donorSelection === 1 ? [donor, bond.acceptor] : [bond.acceptor, donor];
      add('hbond', endpoint.xyz, partner, bond.distance, bond.hydrogen ? 'H–acceptor' : 'donor–acceptor');
    }
    signal.throwIfAborted();
    for (const bridge of await coot.get_salt_bridges(merged.imol, selection, '/*', 4)) {
      add('salt-bridge', bridge.atom1.xyz, bridge.atom2, bridge.distance, 'atom–atom');
    }
    signal.throwIfAborted();
    for (const row of await coot.detect_xhpi_interactions(merged.imol, { UNL: converted.second })) {
      const donor = row.X_chain === chain;
      if (donor === (row.pi_chain === chain)) continue;
      const ligandXYZ = donor
        ? [row.X_xyz_x, row.X_xyz_y, row.X_xyz_z]
        : [row.pi_center_x, row.pi_center_y, row.pi_center_z];
      const prefix = donor ? 'pi' : 'X';
      add(
        'xh-pi',
        ligandXYZ,
        {
          chainId: row[prefix + '_chain'],
          resNo: row[prefix + '_id'],
          resName: row[prefix + '_res'],
          insCode: row[prefix + '_seqid'].replace(/^-?\d+/, ''),
          atomName: donor ? row.pi_ring : row.X_atom
        },
        row.dist_X_Pi,
        'atom–ring centre',
        !donor
      );
    }
    return { contacts, profile: { conformer: receptor.conformer } };
  } finally {
    try {
      if (Number.isInteger(merged?.imol) && merged.imol >= 0) await coot.delete_merged_molecule(merged.imol);
    } finally {
      await Promise.all(scratch.map(id => command('close_molecule', [id], 'status')));
    }
  }
}
