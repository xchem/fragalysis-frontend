import configureStore from 'redux-mock-store';
import { thunk } from 'redux-thunk';
import { generateComplexObject, generateHitProteinObject } from './generatingObjects';

jest.mock('../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));

const reference = { id: 314, apo_file: '/3vws-b_delig.pdb', apo_desolv_file: '/3vws-b_delig-desolv.pdb' };
const design = { id: 437, virtual_name: 'v23b', virtual_ref_observation: 314, virtual_pdb_info: '/3vws.pdb' };
const makeStore = (hit = reference) =>
  configureStore([thunk])({
    apiReducers: {
      all_mol_lists: [{ id: 313, apo_file: '/3vws-a_delig.pdb' }, hit, design],
      ligandData: [
        { obsId: design.id, ligandData: 'P369 coordinates' },
        { obsId: hit.id, ligandData: 'hit coordinates' }
      ]
    }
  });

describe('reference selection for the main viewer', () => {
  const controls = [
    ['HIT_PROTEIN', generateHitProteinObject, 'apo_file'],
    ['COMPLEX', generateComplexObject, 'apo_desolv_file']
  ];

  it.each(controls)(
    'uses the exact reference for %s and keeps the design ligand',
    async (objectType, generate, field) => {
      expect.hasAssertions();
      for (const datasetId of [undefined, 1]) {
        const target = await makeStore().dispatch(generate(design, 'cyan', '', datasetId));
        expect(target).toMatchObject({
          name: `v23b_${objectType}${datasetId ? '_1' : ''}`,
          moleculeId: design.id,
          prot_url: reference[field],
          sdf_info: 'P369 coordinates'
        });
      }
    }
  );

  it.each([
    [{ apo_file: '/aligned.pdb', pdb_info: '/custom.pdb' }, '/aligned.pdb'],
    [{ pdb_info: '/custom.pdb', virtual_ref_observation: null }, '/custom.pdb'],
    [{}, '/3vws.pdb']
  ])('retains the original URL precedence without a reference ID', async (files, expected) => {
    expect.hasAssertions();
    const legacy = { ...design, virtual_ref_observation: undefined, ...files };
    for (const [, generate] of controls) {
      expect((await makeStore().dispatch(generate(legacy))).prot_url).toBe(expected);
    }
  });

  it.each(controls)('leaves %s unavailable when the reference or its file is missing', async (_, generate, field) => {
    expect.hasAssertions();
    for (const hit of [
      { ...reference, id: 315 },
      { ...reference, [field]: null },
      { ...reference, [field]: '/media/None' }
    ]) {
      expect((await makeStore(hit).dispatch(generate(design))).prot_url).toBeNull();
    }
  });
});
