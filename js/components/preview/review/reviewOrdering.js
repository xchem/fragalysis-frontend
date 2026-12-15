import { createSelector } from 'reselect';
import { REVIEW_SCORE_SORT_PREFIX } from '../../../constants/reviewSettings';
import { createPoseListComparator } from '../molecule/utils/poseListData';
import { getRhsPoseObservation } from '../molecule/utils/rhsObservations';
import { getReviewScore } from './reviewDataModel';

export const REVIEW_BASE_SORT_OPTIONS = [
  { value: 'POSE_NAME', title: 'Pose name' },
  { value: 'ORIGINAL_FILENAME', title: 'Original filename' },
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

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const compareFilenames = (a, b) => collator.compare(a, b) || a.localeCompare(b);

const submittedFilename = path => {
  if (!path) return null;
  const filename = path.split(/[?#]/, 1)[0].split(/[\\/]/).pop();
  try {
    return decodeURIComponent(filename);
  } catch {
    return filename;
  }
};

export const selectOriginalFilenames = createSelector(
  state => state.datasetsReducers?.datasets,
  state => state.datasetsReducers?.moleculeLists,
  (datasets = [], moleculeLists = {}) => {
    const filenames = new Map();
    for (const dataset of datasets) {
      const filename = submittedFilename(dataset.submitted_sdf);
      if (!filename) continue;
      for (const observation of moleculeLists[dataset.id] || []) {
        if (observation == null) continue;
        const id = String(observation.id ?? observation);
        const previous = filenames.get(id);
        // A design has one card even when it belongs to multiple uploads.
        if (!previous || compareFilenames(filename, previous) < 0) filenames.set(id, filename);
      }
    }
    return filenames;
  }
);

export const createReviewComparator = (ordering, tags = [], categories = [], model, weights = new Map()) => {
  const fallback = createPoseListComparator(ordering, tags, categories);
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
  const filenameSort = ordering.sortOption === 'ORIGINAL_FILENAME';
  const sortValue = pose => {
    if (filenameSort) return model?.originalFilenames?.get(id(pose)) ?? null;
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
    if (filenameSort || scoreMetric || ordering.sortOption === 'MOLECULAR_WEIGHT') {
      const first = sortValue(a);
      const second = sortValue(b);
      if (first === null || second === null) {
        if (first !== second) return first === null ? 1 : -1;
        return tie(a, b);
      }
      const comparison = filenameSort ? compareFilenames(first, second) : first - second;
      return (ordering.ascending ? comparison : -comparison) || tie(a, b);
    }
    if (ordering.sortOption === 'POSE_NAME')
      return (
        (ordering.ascending ? collator.compare(name(a), name(b)) : collator.compare(name(b), name(a))) || tie(a, b)
      );
    return fallback(a, b) || tie(a, b);
  };
};
