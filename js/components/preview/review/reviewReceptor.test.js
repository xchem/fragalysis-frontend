import { createReviewReceptorResolver } from './reviewReceptor';

describe('aligned Review receptor selection', () => {
  it('resolves an observation-code reference only inside the same upload, crystal and site pair', () => {
    expect.hasAssertions();
    const site = { xtalform_site: 5, canon_site_conf: 9 };
    const ref = { ...site, id: 10, apo_file: '/u/1/aligned_files/x1/ref.pdb', altloc: 'B' };
    const other = { ...ref, id: 11, apo_file: '/u/2/aligned_files/x1/unrelated.pdb' };
    const design = { ...site, virtual_pdb_info: '/u/1/crystallographic_files/x1/raw.pdb' };
    const resolver = refs => createReviewReceptorResolver(refs, new Map(refs.map(o => [String(o.id), o])));
    const resolve = resolver([other, ref]);
    expect(resolve(design)).toStrictEqual({ url: ref.apo_file, altloc: 'B' });
    expect(resolve({ ...design, canon_site_conf: 8 })).toBeNull();
    expect(resolver([ref, { ...ref, id: 13 }])(design)).toBeNull();
    expect(resolve({ ...design, virtual_ref_observation: 11 })).toStrictEqual({ url: other.apo_file, altloc: 'B' });
    expect(resolve({ ...design, virtual_ref_observation: 99 })).toBeNull();
    expect(resolve({ ...design, virtual_pdb_info: '/computed/set/paired.pdb' }).url).toBe('/computed/set/paired.pdb');
    expect(resolve(other).url).toBe(other.apo_file);
  });
});
