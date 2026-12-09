import { REVIEW_SCORE_SORT_PREFIX } from '../../../constants/reviewSettings';
import { createPoseListComparator } from '../molecule/utils/poseListData';
import { getRhsPoseObservation } from '../molecule/utils/rhsObservations';
import { getReviewScore } from './reviewDataModel';

export const REVIEW_BASE_SORT_OPTIONS = [
  { value: 'POSE_NAME', title: 'Pose name' },
  { value: 'COMPOUND_CODE', title: 'Compound code' },
  { value: 'CANONSITE_NUMBER', title: 'CanonSite number' },
  { value: 'CONFORMERSITE_NUMBER', title: 'ConformerSite number' },
  { value: 'OBSERVATION_COUNT', title: 'Observation count' },
  { value: 'MOLECULAR_WEIGHT', title: 'Molecular weight' }
];

export const reviewMetricOptions = definitions => {
  const counts = new Map();
  definitions.forEach(definition => counts.set(definition.label, (counts.get(definition.label) || 0) + 1));
  return definitions
    .map(definition => ({
      ...definition,
      title:
        counts.get(definition.label) > 1
          ? definition.source
            ? `${definition.label} (${definition.source.kind}:${definition.source.id}, ${definition.property}, ${definition.dataType})`
            : `${definition.label} (property ${definition.property})`
          : definition.label
    }))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
};

export const reviewScoreDisplayOptions = definitions =>
  reviewMetricOptions(definitions.filter(definition => definition.dataType === 'float'));

export const createReviewComparator = (ordering, tags = [], categories = [], model, weights = new Map()) => {
  const fallback = createPoseListComparator(ordering, tags, categories);
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const id = pose => String(getRhsPoseObservation(pose)?.id ?? pose.id);
  const item = pose => model?.byId?.get(id(pose));
  const name = pose => item(pose)?.label || getRhsPoseObservation(pose)?.virtual_name || pose.code || '';
  const tie = (a, b) => collator.compare(name(a), name(b)) || collator.compare(id(a), id(b));
  const scoreMetric = ordering.sortOption.startsWith(REVIEW_SCORE_SORT_PREFIX)
    ? ordering.sortOption.slice(REVIEW_SCORE_SORT_PREFIX.length)
    : null;
  const metric = model?.scoreDefinitions.find(
    definition => definition.id === scoreMetric && definition.type === 'number'
  );
  const numeric = pose => {
    if (ordering.sortOption === 'MOLECULAR_WEIGHT') {
      const weight = weights.get(id(pose));
      return weight?.status === 'available' ? weight.value : null;
    }
    const row = item(pose);
    const value = row && metric ? getReviewScore(row, metric.id) : null;
    return value?.available && value.sortable && typeof value.value === 'number' && Number.isFinite(value.value)
      ? value.value
      : null;
  };
  return (a, b) => {
    if (scoreMetric || ordering.sortOption === 'MOLECULAR_WEIGHT') {
      const first = numeric(a);
      const second = numeric(b);
      if (first === null || second === null) {
        if (first !== second) return first === null ? 1 : -1;
        return tie(a, b);
      }
      return (ordering.ascending ? first - second : second - first) || tie(a, b);
    }
    if (ordering.sortOption === 'POSE_NAME')
      return (
        (ordering.ascending ? collator.compare(name(a), name(b)) : collator.compare(name(b), name(a))) || tie(a, b)
      );
    return fallback(a, b) || tie(a, b);
  };
};
