import { calculateMoorhenReviewContacts, reviewReceptor } from './moorhenReviewContacts';

const atom = 'ATOM      1  N   LYS A  33      12.314  14.926  18.901  1.00 12.00           N';
const ligand = 'HETATM    1  O1  UNL     1      11.425  15.426  16.601  1.00 12.00           O';
const base = { pdb: atom, sdf: 'coordinates' };

const runtime = () => {
  let nextId = 10;
  const cootCommand = jest.fn(async ({ command }) => {
    const result =
      command === 'mol_text_to_pdb'
        ? { first: ligand, second: 'data_UNL' }
        : command === 'read_coords_string'
        ? { first: nextId++ }
        : 1;
    return { data: { result: { status: 'Completed', result } } };
  });
  const donor = { chainId: 'R', resNo: 33, resName: 'LYS', atomName: 'NZ', xyz: [1, 2, 3] };
  const acceptor = { chainId: 'Z', xyz: [4, 5, 6] };
  const coot = {
    make_merged_molecule: jest.fn(async () => ({
      imol: 12,
      chains: [
        { imol: 10, chainId: 'R', sourceChainId: 'A' },
        { imol: 11, chainId: 'Z', sourceChainId: 'L' }
      ]
    })),
    get_h_bonds_between: jest.fn(async () => [{ donor, acceptor, donorSelection: 2, distance: 2.9 }]),
    get_salt_bridges: jest.fn(async () => [{ atom1: acceptor, atom2: donor, distance: 3.7 }]),
    detect_xhpi_interactions: jest.fn(async () => [
      {
        X_chain: 'R',
        pi_chain: 'Z',
        X_res: 'LYS',
        X_id: 33,
        X_seqid: '33B',
        X_atom: 'NZ',
        pi_center_x: 1,
        pi_center_y: 3,
        pi_center_z: 4,
        dist_X_Pi: 3.5
      },
      { X_chain: 'R', pi_chain: 'R' }
    ]),
    delete_merged_molecule: jest.fn(async () => {})
  };
  return { api: { cootCommand: coot, commandCentre: { cootCommand } }, coot, cootCommand };
};

const closed = commands =>
  commands.mock.calls.filter(([call]) => call.command === 'close_molecule').map(([call]) => call.commandArgs[0]);

describe('moorhen review contacts', () => {
  it('uses the remapped ligand selection, dictionaries and source residues for all three native classes', async () => {
    expect.hasAssertions();
    const { api, coot, cootCommand } = runtime();
    const graph = await calculateMoorhenReviewContacts(api, { ...base, signal: new AbortController().signal });
    expect(coot.get_h_bonds_between).toHaveBeenCalledWith(12, '//Z', '/*');
    expect(coot.get_salt_bridges).toHaveBeenCalledWith(12, '//Z', '/*', 4);
    expect(coot.detect_xhpi_interactions).toHaveBeenCalledWith(12, { UNL: 'data_UNL' });
    expect(
      cootCommand.mock.calls
        .filter(([call]) => call.command === 'read_dictionary_string')
        .map(([call]) => call.commandArgs)
    ).toStrictEqual([
      ['data_UNL', 11],
      ['data_UNL', 12]
    ]);
    expect(graph.contacts.map(contact => contact.type)).toStrictEqual(['hbond', 'salt-bridge', 'xh-pi']);
    expect(graph.contacts[0]).toMatchObject({ xyz: [4, 5, 6], partnerAtoms: [{ chainname: 'A', atomname: 'NZ' }] });
    expect(graph.contacts[2]).toMatchObject({ ring: true, xyz: [1, 3, 4], partnerAtoms: [{ inscode: 'B' }] });
    expect(closed(cootCommand)).toStrictEqual([10, 11]);
    expect(coot.delete_merged_molecule).toHaveBeenCalledWith(12);
  });

  it.each(['cancel', 'failure'])('releases all scratch coordinates after an in-flight %s', async reason => {
    expect.hasAssertions();
    const { api, coot, cootCommand } = runtime();
    const controller = new AbortController();
    coot.get_h_bonds_between.mockImplementationOnce(async () => {
      if (reason === 'failure') throw Error('detector failed');
      controller.abort();
      return [];
    });
    await expect(calculateMoorhenReviewContacts(api, { ...base, signal: controller.signal })).rejects.toThrow(
      reason === 'cancel' ? /abort/i : 'detector failed'
    );
    expect(coot.get_salt_bridges).not.toHaveBeenCalled();
    expect(coot.delete_merged_molecule).toHaveBeenCalledTimes(1);
    expect(closed(cootCommand)).toStrictEqual([10, 11]);
  });

  it('retains shared atoms and the selected conformer and excludes the bound copy of the ligand', () => {
    expect.hasAssertions();
    const variant = code => atom.slice(0, 16) + code + atom.slice(17);
    const pdb = [variant('B'), ligand, atom, variant('A')].join('\n');
    expect(reviewReceptor(pdb, 'B')).toStrictEqual({ pdb: [variant('B'), atom, 'END', ''].join('\n'), conformer: 'B' });
    expect(reviewReceptor(pdb).conformer).toBe('A');
    expect(() => reviewReceptor(pdb, 'C')).toThrow('conformer');
    expect(() => reviewReceptor('MODEL        1\n' + pdb + '\nMODEL        2')).toThrow('multiple');
  });

  it('removes water before detecting design contacts and retains it for experimental hits', async () => {
    expect.hasAssertions();
    const waters = ['HOH', 'DOD', 'WAT'].map(name => ligand.replace('UNL', name));
    const pdb = [atom, ligand, ...waters].join('\n');
    expect(reviewReceptor(pdb).pdb).toBe([atom, ...waters, 'END', ''].join('\n'));
    const { api, cootCommand } = runtime();
    await calculateMoorhenReviewContacts(api, {
      ...base,
      pdb,
      excludeWater: true,
      signal: new AbortController().signal
    });
    const [proteinRead] = cootCommand.mock.calls.filter(([request]) => request.command === 'read_coords_string');
    expect(proteinRead[0].commandArgs[0]).toBe(atom + '\nEND\n');
  });
});
