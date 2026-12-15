import { ReviewContactAnalysis } from './reviewContactAnalysis';
import { createLigandDepiction, mapDepictionAtoms } from './ligandDepiction';

const sdf = 'ligand\nM  END\n';
const kit = { version: () => 'fixture' };
const input = { receptor: 'receptor', ligand: 'ligand' };
const setup = (overrides = {}) => {
  const calculate = jest.fn(async () => ({ contacts: [{}] }));
  const read = jest.fn(async key => (key === 'ligand' ? sdf : 'ATOM  ' + key));
  const service = new ReviewContactAnalysis({
    calculateContacts: calculate,
    read,
    depict: () => ({ svg: '<svg/>' }),
    hash: async v => v,
    ...overrides
  });
  return { service, read, calculate };
};

describe('review contact jobs', () => {
  it('shares pending work, bounds cache entries, and includes both coordinate inputs and conformer in the cache', async () => {
    expect.hasAssertions();
    const { service, read, calculate } = setup();
    const first = service.acquire(input, kit);
    const second = service.acquire(input, kit);
    expect(first.promise).toBe(second.promise);
    first.release();
    const result = await second.promise;
    await Promise.resolve();
    expect(await service.acquire(input, kit).promise).toBe(result);
    await Promise.resolve();
    expect(calculate).toHaveBeenCalledTimes(1);
    await service.acquire({ ...input, sdf: 'altered\nM  END\n' }, kit).promise;
    await service.acquire({ ...input, altloc: 'B' }, kit).promise;
    expect(calculate).toHaveBeenCalledTimes(3);
    for (let i = 0; i < 35; i++) await service.acquire({ ...input, receptor: 'pdb' + i }, kit).promise;
    expect(service.results.size).toBe(32);
    expect(read).toHaveBeenCalledWith('receptor', expect.anything());
    service.dispose();
    expect(service.results.size).toBe(0);
  });

  it('cancels queued jobs before fetching and aborts the active fetch when the last card leaves', async () => {
    expect.hasAssertions();
    const read = jest.fn(
      (url, signal) =>
        new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(Error('aborted'))))
    );
    const { service, calculate } = setup({ read });
    const a = service.acquire(input, kit),
      b = service.acquire({ ...input, receptor: 'second' }, kit);
    const results = Promise.allSettled([a.promise, b.promise]);
    service.dispose();
    expect((await results).map(r => r.status)).toStrictEqual(['rejected', 'rejected']);
    expect(read).toHaveBeenCalledTimes(2);
    expect(calculate).not.toHaveBeenCalled();
  });

  it('keeps design and experimental calculations separate even for identical coordinate files', async () => {
    expect.hasAssertions();
    const { service, calculate } = setup();
    const design = service.acquire({ ...input, designReceptor: 'custom' }, kit);
    const hit = service.acquire(input, kit);
    await Promise.all([design.promise, hit.promise]);
    expect(calculate.mock.calls.map(([request]) => request.excludeWater)).toStrictEqual([true, false]);
    expect(service.results.size).toBe(2);
  });

  it('identifies an unavailable desolvated receptor separately from a missing design ligand', async () => {
    expect.hasAssertions();
    const design = { ...input, designReceptor: 'desolvated' };
    const { service, calculate } = setup({ read: async url => (url === 'ligand' ? sdf : null) });
    expect(await service.acquire(design, kit).promise).toStrictEqual({ status: 'missing-desolvated' });
    const missingLigand = setup({ read: async url => (url === 'receptor' ? 'ATOM  ' : null) });
    expect(await missingLigand.service.acquire(design, kit).promise).toStrictEqual({ status: 'missing' });
    expect(calculate).not.toHaveBeenCalled();
    expect(missingLigand.calculate).not.toHaveBeenCalled();
  });

  it('identifies unavailable and malformed coordinates before starting a worker', async () => {
    expect.hasAssertions();
    for (const [value, status] of [
      [null, 'missing'],
      ['<html/>', 'unsupported']
    ]) {
      const { service, calculate } = setup({ read: async () => value });
      expect((await service.acquire(input, kit).promise).status).toBe(status);
      expect(calculate).not.toHaveBeenCalled();
    }
  });

  it('maps reordered retained atoms across interleaved explicit H and rejects coincident identities', () => {
    expect.hasAssertions();
    const source = ['H', 'C', 'H', 'N'].map((element, id) => ({ element, coords: [id, 0, 1] }));
    expect(mapDepictionAtoms(source, [source[3], source[1]])).toStrictEqual([3, 1]);
    expect(() => mapDepictionAtoms([...source, source[1]], [source[1]])).toThrow('Ambiguous');
    expect(() => createLigandDepiction(kit, '', {})).toThrow('one ligand');
    expect(() => createLigandDepiction(kit, sdf + '$$$$\n' + sdf, {})).toThrow('one ligand');
    const mol = { get_v3Kmolblock: () => '', delete: jest.fn() };
    expect(() => createLigandDepiction({ get_mol: () => mol }, sdf, {})).toThrow('atom table');
    expect(mol.delete).toHaveBeenCalledTimes(1);
  });
});
