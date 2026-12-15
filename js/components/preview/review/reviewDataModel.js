import { createSelector } from 'reselect';
import { createRhsReviewItems, selectRhsObservationData } from '../molecule/utils/rhsObservations';
import { getComputedInspirationsForPose } from '../molecule/utils/computedInspirations';
import { createReviewReceptorResolver } from './reviewReceptor';
import { getReviewDescriptorInput } from './reviewDescriptors';

const EMPTY = [];
const EMPTY_OBJECT = {};
const present = value => value !== undefined && value !== null && value !== 'null';
const key = value => (present(value) ? String(value) : null);
const numeric = value =>
  (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));
const label = observation => observation.virtual_name || observation.code || observation.name || String(observation.id);
const summary = (observation, displayLabel = label(observation), pose = {}) => ({
  id: String(observation.id),
  label: displayLabel,
  designId: observation.virtual_molecule_name || displayLabel,
  compoundId: key(observation.cmpd ?? pose.compound),
  compoundCode: observation.compound_code || observation.cmpd_code || pose.main_site_observation_cmpd_code || null,
  smiles: observation.smiles || pose.smiles || '',
  observation
});
const scoreType = type =>
  ['float', 'integer', 'number'].includes(type) ? 'number' : type === 'link' ? 'link' : 'text';
const MISSING_SCORE = {
  value: null,
  rawValue: null,
  available: false,
  sortable: false,
  reason: 'missing-value',
  records: []
};

export const getReviewScore = (item, metricId) => item.scores[metricId] || MISSING_SCORE;

export const getReviewMetricId = ({ source, property, dataType, unit }) =>
  source
    ? JSON.stringify([source.kind, source.id, String(property), dataType, unit || null])
    : JSON.stringify(['result-property', String(property)]);

// Old snapshots identify even backend properties by upload. Resolve those selections using the loaded records.
export const resolveReviewMetricId = (definitions, saved) => {
  if (!saved || definitions.some(metric => metric.id === saved)) return saved;
  return definitions.find(metric => metric.previousIds?.has(saved))?.id ?? saved;
};

const recordValue = (record, dataType) => {
  const raw = record.raw_value ?? record.value ?? null;
  if (record.parsing_error) return { value: null, rawValue: raw, available: false, reason: 'parsing-error' };
  const type = scoreType(dataType);
  const value =
    type === 'number'
      ? record.float_value ?? record.int_value ?? record.value ?? raw
      : type === 'link'
      ? record.link_value ?? record.value ?? raw
      : record.text_value ?? record.value ?? raw;
  const valid = type === 'number' ? numeric(value) : typeof value === 'string' && value.length > 0;
  return {
    value: valid ? (type === 'number' ? Number(value) : value) : null,
    rawValue: raw,
    available: valid,
    reason: valid ? null : value === null || value === '' ? 'missing-value' : 'invalid-value',
    numericModifier: record.numeric_modifier ?? null
  };
};

// Derived runtime data only. No fetched values, result arrays or descriptors are written into snapshot state.
export const buildReviewDataModel = ({
  data,
  observations = EMPTY,
  selectedTags = EMPTY,
  datasets = EMPTY,
  moleculeLists = EMPTY_OBJECT,
  scoreDatasetMap = EMPTY_OBJECT,
  scoreData = EMPTY_OBJECT,
  targetId
}) => {
  const baseItems = createRhsReviewItems(data.poses, data.datasetIdsByObservation);
  const allById = new Map(observations.map(observation => [String(observation.id), observation]));
  const resolveReceptor = createReviewReceptorResolver(observations, allById);
  const sourceNames = new Map(
    datasets.map(dataset => [String(dataset.id), dataset.title || dataset.name || String(dataset.id)])
  );
  const columns = new Map((scoreData.definitions || EMPTY).map(column => [String(column.id), column]));
  const rowsByObservation = new Map();
  const rowsByCompound = new Map();
  const seenRows = new Set();
  const includeRow = record => {
    if (!record || seenRows.has(present(record.id) ? `id:${record.id}` : record)) return;
    seenRows.add(present(record.id) ? `id:${record.id}` : record);
    // Compound requests may include other targets. Only this target's downloaded property definitions qualify.
    if (
      Array.isArray(scoreData.definitions) &&
      present(record.result_property) &&
      !columns.has(String(record.result_property))
    )
      return;
    const byObservation = present(record.site_observation);
    const id = key(byObservation ? record.site_observation : record.compound);
    if (id === null) return;
    const index = byObservation ? rowsByObservation : rowsByCompound;
    if (!index.has(id)) index.set(id, []);
    index.get(id).push(record);
  };
  (scoreData.records || EMPTY).forEach(includeRow);
  data.poses.forEach(pose => (pose.activityData || EMPTY).forEach(includeRow));

  const legacyByObservation = new Map();
  Object.entries(moleculeLists).forEach(([datasetId, members]) => {
    (members || EMPTY).forEach(member => {
      const observation = typeof member === 'object' && member ? member : allById.get(String(member));
      if (!observation) return;
      const id = String(observation.id);
      if (!legacyByObservation.has(id)) legacyByObservation.set(id, new Map());
      legacyByObservation.get(id).set(datasetId, observation);
    });
  });

  const definitions = new Map();
  const items = baseItems.map(item => {
    const details = summary(item.observation, item.label, item.pose);
    const values = new Map();
    const addValue = (record, source, property, name, dataType, unit, description) => {
      const sourceId = getReviewMetricId({ source, property, dataType, unit });
      const shared = present(record.result_property);
      const id = shared ? getReviewMetricId({ property }) : sourceId;
      if (!definitions.has(id))
        definitions.set(id, {
          id,
          property: String(property),
          name,
          label: `${name}${shared ? '' : ` (${source.label})`}${unit ? ` [${unit}]` : ''}`,
          source: shared ? null : source,
          previousIds: shared ? new Set() : undefined,
          dataType,
          type: scoreType(dataType),
          unit: unit || null,
          description: description || ''
        });
      if (shared) definitions.get(id).previousIds.add(sourceId);
      if (!values.has(id)) values.set(id, []);
      values.get(id).push({ ...recordValue(record, dataType), resultId: key(record.id), source });
    };
    const rows = [...(rowsByObservation.get(item.id) || EMPTY), ...(rowsByCompound.get(details.compoundId) || EMPTY)];
    rows.forEach(record => {
      const column = columns.get(String(record.result_property)) || {};
      const name = column.result_property || record.property_name;
      if (!name) return;
      let source;
      if (present(record.computed_set)) {
        const id = String(record.computed_set);
        // Do not copy a compound's score from another computed set onto this observation.
        if (item.datasetIds.length && !item.datasetIds.includes(id)) return;
        source = { kind: 'computed-set', id, label: sourceNames.get(id) || `Computed set ${id}` };
      } else if (present(record.result_upload)) {
        source = { kind: 'result-upload', id: String(record.result_upload), label: `Upload ${record.result_upload}` };
      } else source = { kind: 'target', id: key(targetId), label: 'Target' };
      const dataType =
        column.data_type ||
        record.data_type ||
        (present(record.float_value)
          ? 'float'
          : present(record.int_value)
          ? 'integer'
          : present(record.link_value)
          ? 'link'
          : 'text');
      addValue(
        record,
        source,
        record.result_property ?? name,
        name,
        dataType,
        column.unit ?? record.unit,
        column.description
      );
    });
    const legacy = legacyByObservation.get(item.id) || new Map();
    // Tag-only/orphan records may have old inline scores without a dataset container.
    if (!legacy.size) legacy.set(null, item.observation);
    legacy.forEach((observation, datasetId) => {
      ['numerical_scores', 'text_scores'].forEach(container => {
        Object.entries(observation[container] || {}).forEach(([name, value]) => {
          if (name === '_id') return;
          const definition = scoreDatasetMap[datasetId]?.[name] || {};
          const source = datasetId
            ? { kind: 'dataset', id: datasetId, label: sourceNames.get(datasetId) || `Dataset ${datasetId}` }
            : { kind: 'target', id: key(targetId), label: 'Target' };
          addValue(
            { value },
            source,
            definition.id ?? name,
            definition.display_name || definition.name || name,
            definition.data_type || (container === 'numerical_scores' ? 'float' : 'text'),
            definition.unit,
            definition.description
          );
        });
      });
    });
    const scores = Object.fromEntries(
      [...values].map(([id, records]) => {
        const first = records[0];
        const same = records.every(record => record.available === first.available && record.value === first.value);
        return [
          id,
          {
            ...first,
            value: same ? first.value : null,
            available: same && first.available,
            reason: same ? first.reason : 'multiple-values',
            sortable: same && first.available && records.every(record => record.numericModifier === null),
            records
          }
        ];
      })
    );
    const inspirationIds = getComputedInspirationsForPose(
      { data: item.pose, observations: item.pose.associatedObs || [item.observation] },
      selectedTags
    );
    const seen = new Set([item.id]);
    const inspirations = [];
    const missingInspirationIds = [];
    inspirationIds.forEach(value => {
      const id = String(value);
      if (seen.has(id)) return;
      seen.add(id);
      const observation = allById.get(id);
      if (observation) inspirations.push({ ...summary(observation), reviewReceptor: resolveReceptor(observation) });
      else missingInspirationIds.push(id);
    });
    return {
      ...item,
      ...details,
      reviewReceptor: resolveReceptor(item.observation, 'design'),
      poseId: key(item.pose.parent_pose_id ?? item.pose.id),
      sources: item.datasetIds.map(id => ({ id, label: sourceNames.get(id) || `Dataset ${id}` })),
      inspirations,
      missingInspirationIds,
      scores,
      descriptorInput: getReviewDescriptorInput(item.observation, details.smiles)
    };
  });
  return { items, byId: new Map(items.map(item => [item.id, item])), scoreDefinitions: [...definitions.values()] };
};

export const createReviewDataSelector = () =>
  createSelector(
    selectRhsObservationData,
    state => state.apiReducers.all_mol_lists || EMPTY,
    state => state.selectionReducers.rhs_selectedTagList || EMPTY,
    state => state.datasetsReducers?.datasets || EMPTY,
    state => state.datasetsReducers?.moleculeLists || EMPTY_OBJECT,
    state => state.datasetsReducers?.scoreDatasetMap || EMPTY_OBJECT,
    state => state.apiReducers.target_on,
    (_state, scoreData) => scoreData,
    (data, observations, selectedTags, datasets, moleculeLists, scoreDatasetMap, targetId, scoreData) =>
      buildReviewDataModel({
        data,
        observations,
        selectedTags,
        datasets,
        moleculeLists,
        scoreDatasetMap,
        targetId,
        scoreData
      })
  );
