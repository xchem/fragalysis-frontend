import { createReviewReceptorResolver } from './reviewReceptor';

describe('aligned Review receptor selection', () => {
  it('resolves an observation-code reference only inside the same upload, crystal and site pair', () => {
    expect.hasAssertions();
    const site = { xtalform_site: 5, canon_site_conf: 9 };
    const ref = {
      ...site,
      id: 10,
      apo_file: '/u/1/aligned_files/x1/ref.pdb',
      apo_desolv_file: '/u/1/aligned_files/x1/dry.pdb',
      altloc: 'B'
    };
    const other = {
      ...ref,
      id: 11,
      apo_file: '/u/2/aligned_files/x1/unrelated.pdb',
      apo_desolv_file: '/u/2/aligned_files/x1/dry.pdb'
    };
    const design = { ...site, virtual_pdb_info: '/u/1/crystallographic_files/x1/raw.pdb' };
    const resolver = refs => createReviewReceptorResolver(refs, new Map(refs.map(o => [String(o.id), o])));
    const resolve = resolver([other, ref]);
    expect(resolve(design, 'design')).toStrictEqual({
      url: ref.apo_desolv_file,
      altloc: 'B',
      designReceptor: 'desolvated'
    });
    expect(resolve({ ...design, canon_site_conf: 8 }, 'design')).toBeNull();
    expect(resolver([ref, { ...ref, id: 13, apo_desolv_file: null }])(design, 'design')).toBeNull();
    expect(resolve({ ...design, virtual_ref_observation: 11 }, 'design').url).toBe(other.apo_desolv_file);
    expect(resolve({ ...design, virtual_ref_observation: 99 }, 'design')).toBeNull();
    expect(resolve({ ...design, virtual_pdb_info: '/computed/set/paired.pdb' }, 'design')).toMatchObject({
      url: '/computed/set/paired.pdb',
      designReceptor: 'custom'
    });
    expect(resolve(other).url).toBe(other.apo_file);
    expect(resolver([{ ...ref, apo_file: null }])(design, 'design').url).toBe(ref.apo_desolv_file);
    for (const missing of [null, '/media/None']) {
      const noDryFile = resolver([{ ...ref, apo_desolv_file: missing }]);
      expect(noDryFile(design, 'design')).toMatchObject({ url: null, designReceptor: 'desolvated' });
      expect(noDryFile({ ...design, virtual_ref_observation: 10 }, 'design').url).toBeNull();
    }
  });
});
