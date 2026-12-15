import { buildRhsObservationData } from '../molecule/utils/rhsObservations';
import { designPose } from '../molecule/utils/fixtures/designPose';
import { resolveRhsReviewGroup } from './rhsReviewInspirations';
import { buildReviewDataModel, createReviewDataSelector, getReviewMetricId, getReviewScore } from './reviewDataModel';

const source = () => {
  const observations = [
    {
      id: 1,
      code: 'set',
      virtual_name: 'v1a',
      virtual_molecule_name: 'P810',
      cmpd: 5,
      compound_code: 'cmp-5',
      smiles: 'CCO',
      computed_inspirations: [10, 11, 10, 99, 1],
      computed_inspirations_by_set: { 7: [10, 99], 8: [11] }
    },
    { id: 2, code: 'v1b', cmpd: 5, smiles: 'CCO' },
    { id: 10, code: 'x10', compound_code: 'insp', cmpd: 10, smiles: 'CC' },
    { id: 11, code: 'x11', cmpd: 11, smiles: 'CO' }
  ];
  const poses = [
    {
      id: 20,
      code: 'pose',
      main_site_observation: 1,
      associatedObs: observations.slice(0, 2),
      site_observations: [1, 2],
      computed_inspirations: [11]
    }
  ];
  const moleculeLists = {
    7: [observations[0], observations[1]],
    8: [{ ...observations[0], numerical_scores: { Energy: 0, _id: 1 }, text_scores: { Energy: '0' } }]
  };
  const selectedTags = [{ id: 'custom', additional_info: { computed_set: 7 } }];
  const definitions = [
    { id: 3, result_property: 'Energy', unit: 'kcal/mol', data_type: 'float' },
    { id: 4, result_property: 'Outcome', data_type: 'text' }
  ];
  const records = [
    {
      id: 100,
      computed_set: 7,
      site_observation: 1,
      result_property: 3,
      float_value: -36.665237,
      raw_value: '-36.665237'
    },
    { id: 101, computed_set: 8, site_observation: 1, result_property: 3, float_value: 0 },
    { id: 102, computed_set: 7, site_observation: 2, result_property: 3, float_value: null, raw_value: null },
    { id: 103, computed_set: 7, site_observation: 1, result_property: 4, text_value: 'acceptable' },
    { id: 104, computed_set: 100, compound: 5, result_property: 3, float_value: 88 },
    { id: 105, computed_set: 7, site_observation: 1, result_property: 999, float_value: 99 }
  ];
  return {
    observations,
    poses,
    moleculeLists,
    selectedTags,
    datasets: [
      { id: 7, name: 'Method A' },
      { id: 8, title: 'Method B' }
    ],
    scoreData: { definitions, records }
  };
};
const modelFor = input => buildReviewDataModel({ ...input, data: buildRhsObservationData(input), targetId: 1 });
const metric = (model, kind, source, name, type) =>
  model.scoreDefinitions.find(
    definition =>
      definition.source?.kind === kind &&
      definition.source?.id === source &&
      definition.name === name &&
      (!type || definition.type === type)
  );

describe('shared Review card data', () => {
  it('uses the referenced dry protein for a design and the hydrated protein for its experimental inspiration', () => {
    expect.hasAssertions();
    const input = source();
    input.observations[0].virtual_ref_observation = 10;
    input.observations[0].virtual_ligand_mol = '/design.mol';
    Object.assign(input.observations[2], { apo_file: '/wet.pdb', apo_desolv_file: '/dry.pdb', altloc: 'B' });
    const design = modelFor(input).byId.get('1');
    expect(design.observation.virtual_ligand_mol).toBe('/design.mol');
    expect(design.reviewReceptor).toStrictEqual({ url: '/dry.pdb', altloc: 'B', designReceptor: 'desolvated' });
    expect(design.inspirations[0].reviewReceptor).toStrictEqual({ url: '/wet.pdb', altloc: 'B' });
  });

  it('preserves observation/compound identity, source membership and current inspiration rules without mutation', () => {
    expect.hasAssertions();
    const input = source();
    const before = JSON.stringify(input);
    const model = modelFor(input);
    expect(model.items.map(item => item.id)).toStrictEqual(['1', '2']);
    const first = model.byId.get('1');
    expect(first).toMatchObject({
      label: 'v1a',
      designId: 'P810',
      compoundId: '5',
      compoundCode: 'cmp-5',
      poseId: '20',
      datasetIds: ['7', '8'],
      sources: [
        { id: '7', label: 'Method A' },
        { id: '8', label: 'Method B' }
      ]
    });
    expect(first.inspirations).toMatchObject([{ id: '10', label: 'x10', smiles: 'CC', compoundCode: 'insp' }]);
    expect(first.missingInspirationIds).toStrictEqual(['99']);
    expect(first.descriptorInput).toMatchObject({ smiles: 'CCO', molecularWeight: null });
    expect(model.byId.get('2').inspirations.map(item => item.id)).toStrictEqual(['11']);
    const state = {
      apiReducers: { all_mol_lists: input.observations, rhs_compounds_list: input.poses },
      datasetsReducers: { moleculeLists: input.moleculeLists },
      selectionReducers: { rhs_selectedTagList: input.selectedTags }
    };
    expect(resolveRhsReviewGroup(state, 1).map(item => String(item.id))).toStrictEqual([
      '1',
      ...first.inspirations.map(item => item.id)
    ]);
    expect(JSON.stringify(input)).toBe(before);
  });

  it('retains the source of each result and keeps legacy scores and conflicting values distinct', () => {
    expect.hasAssertions();
    const model = modelFor(source());
    const first = model.byId.get('1');
    const energy = model.scoreDefinitions.find(definition => definition.id === getReviewMetricId({ property: 3 }));
    expect(energy).toMatchObject({
      type: 'number',
      dataType: 'float',
      unit: 'kcal/mol',
      label: 'Energy [kcal/mol]'
    });
    expect(getReviewScore(first, energy.id)).toMatchObject({
      available: false,
      sortable: false,
      reason: 'multiple-values',
      records: [
        { value: -36.665237, source: { id: '7' } },
        { value: 0, source: { id: '8' } }
      ]
    });
    expect(getReviewScore(first, getReviewMetricId({ property: 4 })).value).toBe('acceptable');
    expect(getReviewScore(first, metric(model, 'dataset', '8', 'Energy', 'number').id).value).toBe(0);
    expect(getReviewScore(first, metric(model, 'dataset', '8', 'Energy', 'text').id).value).toBe('0');
    expect(getReviewScore(model.byId.get('2'), energy.id)).toMatchObject({
      value: null,
      available: false,
      reason: 'missing-value'
    });
    expect(getReviewScore(model.byId.get('2'), 'absent')).toMatchObject({ available: false, sortable: false });
    expect(
      model.scoreDefinitions.some(
        definition => definition.source?.id === '100' || definition.property === '999' || definition.name === '_id'
      )
    ).toBe(false);
    expect(new Set(model.scoreDefinitions.map(definition => definition.id)).size).toBe(model.scoreDefinitions.length);
  });

  it('shares a backend property across uploads while keeping a different property with the same name separate', () => {
    expect.hasAssertions();
    const input = source();
    input.moleculeLists = { 7: [input.observations[0]], 8: [input.observations[1]] };
    input.scoreData.definitions.push({ ...input.scoreData.definitions[0], id: 9 });
    input.scoreData.records = [
      { site_observation: 1, computed_set: 7, result_property: 3, float_value: -4 },
      { site_observation: 2, computed_set: 8, result_property: '3', float_value: 0 },
      { site_observation: 2, result_upload: 6, result_property: 9, float_value: 5 }
    ];
    const model = modelFor(input);
    expect(model.scoreDefinitions.map(d => d.property)).toStrictEqual(['3', '9']);
    const metricId = getReviewMetricId({ property: 3 });
    expect(model.items.map(item => getReviewScore(item, metricId).value)).toStrictEqual([-4, 0]);
    expect(getReviewScore(model.byId.get('2'), getReviewMetricId({ property: 9 })).value).toBe(5);
  });

  it('does not silently average conflicting results, coerce invalid numerics, or sort qualified measurements as exact', () => {
    expect.hasAssertions();
    const input = source();
    input.scoreData.records = [
      { id: 1, site_observation: 1, computed_set: 7, result_property: 3, float_value: 0 },
      { id: 2, site_observation: 1, computed_set: 7, result_property: 3, float_value: 5 },
      { id: 3, site_observation: 2, computed_set: 7, result_property: 3, raw_value: 'Infinity' },
      {
        id: 4,
        site_observation: 1,
        computed_set: 7,
        property_name: 'Qualified',
        data_type: 'float',
        float_value: 2,
        numeric_modifier: 1
      },
      { id: 5, site_observation: 2, computed_set: 7, property_name: 'Invalid', data_type: 'float', float_value: false },
      {
        id: 6,
        site_observation: 2,
        computed_set: 7,
        property_name: 'Parse',
        data_type: 'float',
        float_value: 1,
        parsing_error: true
      }
    ];
    const model = modelFor(input);
    const energy = getReviewMetricId({ property: 3 });
    expect(getReviewScore(model.byId.get('1'), energy)).toMatchObject({
      value: null,
      reason: 'multiple-values',
      sortable: false
    });
    expect(getReviewScore(model.byId.get('2'), energy)).toMatchObject({
      value: null,
      available: false,
      reason: 'invalid-value'
    });
    expect(getReviewScore(model.byId.get('1'), metric(model, 'computed-set', '7', 'Qualified').id)).toMatchObject({
      value: 2,
      available: true,
      sortable: false
    });
    expect(getReviewScore(model.byId.get('2'), metric(model, 'computed-set', '7', 'Invalid').id).available).toBe(false);
    expect(getReviewScore(model.byId.get('2'), metric(model, 'computed-set', '7', 'Parse').id).reason).toBe(
      'parsing-error'
    );
  });

  it('supports backend poses with dataset-only observations, orphan poses and legacy inspiration data', () => {
    expect.hasAssertions();
    const input = source();
    input.poses.push({
      id: 'orphan',
      code: 'v99',
      main_site_observation: 99,
      compound: 99,
      smiles: 'bad',
      computed_inspirations: [11]
    });
    input.moleculeLists[9] = [{ id: 3, code: 'dataset-only', cmpd: 3, numerical_scores: { Other: -2 } }];
    input.poses.push(designPose(input.moleculeLists[9][0]));
    const model = modelFor(input);
    expect(model.byId.get('99')).toMatchObject({
      label: 'v99',
      compoundId: '99',
      descriptorInput: { smiles: 'bad' },
      inspirations: [{ id: '11' }]
    });
    expect(model.byId.get('3')).toMatchObject({ label: 'dataset-only', sources: [{ id: '9', label: 'Dataset 9' }] });
    const legacy = modelFor({ ...input, selectedTags: [{ id: 'rhs-8' }] });
    expect(legacy.byId.get('1').inspirations.map(item => item.id)).toStrictEqual(['11']);
    expect(legacy.byId.get('1').missingInspirationIds).toStrictEqual([]);
  });

  it('indexes compound data but never applies another observation-specific result to its sibling pose', () => {
    expect.hasAssertions();
    const input = source();
    input.scoreData.records = [
      { id: 1, compound: 5, result_property: 3, computed_set: 7, int_value: 0 },
      { id: 2, compound: 5, site_observation: 1, result_property: 4, computed_set: 7, text_value: 'only v1a' }
    ];
    const model = modelFor(input);
    const energy = getReviewMetricId({ property: 3 });
    expect(model.items.every(item => getReviewScore(item, energy).value === 0)).toBe(true);
    expect(getReviewScore(model.byId.get('2'), getReviewMetricId({ property: 4 })).available).toBe(false);
  });

  it('rejects results from other targets even when this target has no property definitions', () => {
    expect.hasAssertions();
    const input = source();
    input.moleculeLists = { 7: input.observations.slice(0, 2) };
    input.scoreData.definitions = [];
    expect(modelFor(input).scoreDefinitions).toStrictEqual([]);
  });

  it('reuses the entire model and row identities across unrelated viewer/status/selection updates', () => {
    expect.hasAssertions();
    const input = source();
    const state = {
      apiReducers: { target_on: 1, all_mol_lists: input.observations, rhs_compounds_list: input.poses },
      datasetsReducers: { ...input, scoreDatasetMap: {} },
      selectionReducers: { rhs_selectedTagList: input.selectedTags }
    };
    const selector = createReviewDataSelector();
    const model = selector(state, input.scoreData);
    for (let count = 0; count < 30; count++) {
      const next = {
        ...state,
        apiReducers: { ...state.apiReducers, quality_statuses: [count] },
        nglReducers: { pending: count },
        selectionReducers: { ...state.selectionReducers, fragmentDisplayList: [count] }
      };
      expect(selector(next, input.scoreData)).toBe(model);
      expect(selector(next, input.scoreData).items[0]).toBe(model.items[0]);
    }
    expect(selector.recomputations()).toBe(1);
  });
});
