import { createReviewComparator, reviewMetricOptions, selectOriginalFilenames } from './reviewOrdering';
import { getReviewMetricId } from './reviewDataModel';
import { REVIEW_SCORE_SORT_PREFIX } from '../../../constants/reviewSettings';

const definition = (source = '1', type = 'float', unit = 'kcal/mol') => {
  const metric = {
    source: { kind: 'computed-set', id: source, label: 'Method' },
    property: 'Energy',
    name: 'Energy',
    label: 'Energy (Method)',
    type: type === 'text' ? 'text' : 'number',
    dataType: type,
    unit
  };
  return { ...metric, id: getReviewMetricId(metric) };
};
const pose = id => ({
  id,
  code: 'same-upload-name',
  main_site_observation: id,
  associatedObs: [{ id, virtual_name: `v${id}a` }],
  site_observations: [id]
});
const fixture = () => {
  const metric = definition();
  const values = [-12, 0, -12, null, NaN, 5];
  const items = values.map((value, index) => ({
    id: String(index + 1),
    label: `v${index + 1}a`,
    scores: {
      [metric.id]: { value, available: value !== null, sortable: true }
    }
  }));
  return {
    metric,
    model: { byId: new Map(items.map(item => [item.id, item])), scoreDefinitions: [metric] },
    poses: items.map(item => pose(Number(item.id)))
  };
};
const ordered = (input, ascending, weights) =>
  input.poses
    .slice()
    .sort(
      createReviewComparator(
        {
          sortOption: weights ? 'MOLECULAR_WEIGHT' : REVIEW_SCORE_SORT_PREFIX + input.metric.id,
          ascending
        },
        [],
        [],
        input.model,
        weights
      )
    )
    .map(item => item.id);

describe('shared Review ordering', () => {
  it('groups designs by uploaded SDF basename in both directions and keeps missing files last', () => {
    expect.hasAssertions();
    const datasets = [
      { id: 1, title: 'Method A', submitted_sdf: '/media/a/Run%2010.sdf?download=1' },
      { id: 2, title: 'Method B', submitted_sdf: 'https://example.test/media/z/Run%202.sdf' },
      { id: 3, submitted_sdf: 'Run 10.sdf' },
      { id: 4, title: 'Missing file' }
    ];
    const moleculeLists = { 1: [1, 4], 2: [{ id: 4 }, 2], 3: [3], 4: [5] };
    const originalFilenames = selectOriginalFilenames({ datasetsReducers: { datasets, moleculeLists } });
    expect(originalFilenames.get('4')).toBe('Run 2.sdf');
    const poses = [6, 5, 4, 3, 2, 1].map(pose);
    const model = { originalFilenames, scoreDefinitions: [] };
    const order = ascending => {
      const compare = createReviewComparator({ sortOption: 'ORIGINAL_FILENAME', ascending }, [], [], model);
      return [...poses].sort(compare).map(row => row.id);
    };
    expect(order(true)).toStrictEqual([2, 4, 1, 3, 5, 6]);
    expect(order(false)).toStrictEqual([1, 3, 2, 4, 5, 6]);
  });

  it('sorts negative and zero values numerically, keeps missing/invalid last both ways and resolves ties by label/ID', () => {
    expect.hasAssertions();
    const input = fixture();
    expect(ordered(input, true)).toStrictEqual([1, 3, 2, 6, 4, 5]);
    expect(ordered(input, false)).toStrictEqual([6, 2, 1, 3, 4, 5]);
    input.model.byId.get('6').scores[input.metric.id].sortable = false;
    expect(ordered(input, false)).toStrictEqual([2, 1, 3, 4, 5, 6]);
    input.model.scoreDefinitions = [definition('2')];
    expect(ordered(input, false)).toStrictEqual([1, 2, 3, 4, 5, 6]);
  });

  it('uses prepared molecular weights and natural pose names, with deterministic unavailable fallbacks', () => {
    expect.hasAssertions();
    const input = fixture();
    const weights = new Map([
      ['1', { status: 'available', value: 46.069 }],
      ['2', { status: 'available', value: 16.04 }],
      ['3', { status: 'pending', value: null }]
    ]);
    expect(ordered(input, true, weights)).toStrictEqual([2, 1, 3, 4, 5, 6]);
    expect(ordered(input, false, weights)).toStrictEqual([1, 2, 3, 4, 5, 6]);
    const compare = createReviewComparator({ sortOption: 'POSE_NAME', ascending: true }, [], [], input.model);
    expect([pose(10), pose(2)].sort(compare).map(value => value.id)).toStrictEqual([2, 10]);
  });

  it('keeps duplicate metric labels distinguishable by source, property and type', () => {
    expect.hasAssertions();
    const options = reviewMetricOptions([definition(), definition('2'), definition('1', 'text')]);
    expect(new Set(options.map(option => option.title)).size).toBe(3);
    expect(options.map(option => option.id)).toContain(definition().id);
    expect(options.map(option => option.id)).toContain(definition('1', 'text').id);
  });

  it('orders a large result independently of pagination without modifying input', () => {
    expect.hasAssertions();
    const metric = definition();
    const poses = Array.from({ length: 10000 }, (_, index) => pose(index + 1));
    const model = {
      scoreDefinitions: [metric],
      byId: new Map(
        poses.map(item => [
          String(item.id),
          {
            id: String(item.id),
            label: `v${item.id}`,
            scores: { [metric.id]: { available: true, sortable: true, value: 10001 - item.id } }
          }
        ])
      )
    };
    const sorted = poses
      .slice()
      .sort(
        createReviewComparator({ sortOption: REVIEW_SCORE_SORT_PREFIX + metric.id, ascending: true }, [], [], model)
      );
    expect(sorted[0].id).toBe(10000);
    expect(sorted.at(-1).id).toBe(1);
    expect(sorted.slice(30, 60).map(item => item.id)).toStrictEqual(
      Array.from({ length: 30 }, (_, index) => 9970 - index)
    );
    expect(poses[0].id).toBe(1);
  });
});
