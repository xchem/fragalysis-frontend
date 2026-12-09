// Initial estimate; the mounted Review grid measures the actual controls and fits one complete card row.
export const DEFAULT_REVIEW_HEIGHT = 670;
export const MIN_REVIEW_HEIGHT = 160;
export const MIN_REVIEW_CARD_PERCENT = 50;
export const MAX_REVIEW_CARD_PERCENT = 100;
export const REVIEW_CARD_PERCENT_STEP = 5;
export const SET_REVIEW_SETTINGS = 'SET_REVIEW_SETTINGS';
export const SET_REVIEW_OWNERSHIP = 'SET_REVIEW_OWNERSHIP';
export const UPDATE_REVIEW_CARD = 'UPDATE_REVIEW_CARD';

const sides = ['lhs', 'rhs'];
const sorts = ['POSE_NAME', 'COMPOUND_CODE', 'OBSERVATION_COUNT', 'CANONSITE_NUMBER', 'CONFORMERSITE_NUMBER'];
export const REVIEW_SCORE_SORT_PREFIX = 'SCORE:';
export const normalizeReviewMetricId = value => {
  if (typeof value !== 'string') return null;
  try {
    const parts = JSON.parse(value);
    if (
      Array.isArray(parts) &&
      parts.length === 2 &&
      parts[0] === 'result-property' &&
      typeof parts[1] === 'string' &&
      parts[1].length > 0
    ) {
      return JSON.stringify(parts);
    }
    return Array.isArray(parts) &&
      parts.length === 5 &&
      ['computed-set', 'result-upload', 'dataset', 'target'].includes(parts[0]) &&
      (typeof parts[1] === 'string' || (parts[0] === 'target' && parts[1] === null)) &&
      typeof parts[2] === 'string' &&
      typeof parts[3] === 'string' &&
      (parts[4] === null || typeof parts[4] === 'string')
      ? JSON.stringify(parts)
      : null;
  } catch (error) {
    return null;
  }
};
export const normalizeReviewScoreDisplay = value => ({
  headerMetric: normalizeReviewMetricId(value?.headerMetric),
  overrides: Object.fromEntries(
    Object.entries(value?.overrides && !Array.isArray(value.overrides) ? value.overrides : {}).flatMap(([id, metric]) =>
      id && normalizeReviewMetricId(metric) ? [[id, normalizeReviewMetricId(metric)]] : []
    )
  )
});
const normalizeSort = (value, side) => {
  if (sorts.includes(value) || (side === 'rhs' && ['MOLECULAR_WEIGHT', 'ORIGINAL_FILENAME'].includes(value))) {
    return value;
  }
  if (side === 'rhs' && typeof value === 'string' && value.startsWith(REVIEW_SCORE_SORT_PREFIX)) {
    const metric = normalizeReviewMetricId(value.slice(REVIEW_SCORE_SORT_PREFIX.length));
    if (metric) return REVIEW_SCORE_SORT_PREFIX + metric;
  }
  return 'POSE_NAME';
};
const id = value =>
  (typeof value === 'string' && value.length) || (typeof value === 'number' && Number.isFinite(value));
const ids = values => [...new Set((Array.isArray(values) ? values : []).filter(id).map(String))];

export function normalizeCardCamera(camera) {
  const vector = (v, n) => Array.isArray(v) && v.length === n && Array.from(v).every(Number.isFinite);
  if (!vector(camera?.origin, 3) || !vector(camera.quat4, 4) || !Number.isFinite(camera.zoom) || camera.zoom <= 0)
    return null;
  const magnitude = Math.hypot(...camera.quat4);
  if (!Number.isFinite(magnitude) || magnitude < 1e-8) return null;
  // Keep the native float32 rotation exactly for a round trip.
  const quat4 = Math.abs(magnitude - 1) < 1e-4 ? [...camera.quat4] : camera.quat4.map(v => v / magnitude);
  return { origin: [...camera.origin], quat4, zoom: camera.zoom };
}

export function normalizeCardView(value) {
  const view = {};
  if (['2D', 'Interactions', '3D'].includes(value?.mode)) view.mode = value.mode;
  const enabledMapIds = ids(value?.enabledMapIds);
  if (enabledMapIds.length) view.enabledMapIds = enabledMapIds;
  const hiddenInspirationIds = ids(value?.hiddenInspirationIds);
  if (hiddenInspirationIds.length) view.hiddenInspirationIds = hiddenInspirationIds;
  const camera = normalizeCardCamera(value?.camera);
  if (camera) view.camera = camera;
  return view;
}

function normalizeCardViews(views) {
  if (!views || typeof views !== 'object' || Array.isArray(views)) return {};
  return Object.fromEntries(
    Object.entries(views)
      .map(([key, value]) => [key, normalizeCardView(value)])
      .filter(([key, view]) => key && !Object.hasOwn(Object.prototype, key) && Object.keys(view).length)
  );
}

// Whitelist only serializable ownership intent. Renderer handles and pending work never enter this record.
export const normalizeReviewOwnership = value => {
  const members = (Array.isArray(value?.members) ? value.members : [])
    .filter(member => member && id(member.id) && typeof member.code === 'string')
    .map(member => ({
      id: String(member.id),
      code: member.code,
      owned: [
        ...new Set(
          (Array.isArray(member.owned) ? member.owned : [])
            .filter(v => v === null || id(v))
            .map(v => (v === null ? null : String(v)))
        )
      ],
      held: (Array.isArray(member.held) ? member.held : []).filter(v => typeof v === 'string')
    }));
  const known = new Set(members.map(member => member.id));
  const groups = (Array.isArray(value?.groups) ? value.groups : [])
    .filter(group => group && id(group.id))
    .map(group => ({
      id: String(group.id),
      members: ids(group.members).filter(member => known.has(member)),
      releasing: group.releasing === true
    }))
    .filter(group => group.members.length);
  const used = new Set(groups.flatMap(group => group.members));
  return { groups, members: members.filter(member => used.has(member.id)) };
};

export const normalizeReviewSettings = value => ({
  owner: sides.includes(value?.owner) ? value.owner : null,
  open: sides.includes(value?.owner) && value?.open === true,
  height:
    typeof value?.height === 'number' && Number.isFinite(value.height)
      ? Math.max(MIN_REVIEW_HEIGHT, value.height)
      : DEFAULT_REVIEW_HEIGHT,
  cardSizePercent: Number.isFinite(value?.cardSizePercent)
    ? Math.min(
        MAX_REVIEW_CARD_PERCENT,
        Math.max(
          MIN_REVIEW_CARD_PERCENT,
          Math.round(value.cardSizePercent / REVIEW_CARD_PERCENT_STEP) * REVIEW_CARD_PERCENT_STEP
        )
      )
    : MAX_REVIEW_CARD_PERCENT,
  orderingBySide: Object.fromEntries(
    sides
      .filter(side => value?.orderingBySide?.[side])
      .map(side => [
        side,
        {
          sortOption: normalizeSort(value.orderingBySide[side].sortOption, side),
          ascending: value.orderingBySide[side].ascending !== false
        }
      ])
  ),
  cardViews: normalizeCardViews(value?.cardViews),
  diagramMembers: Object.fromEntries(
    Object.entries(
      value?.diagramMembers && typeof value.diagramMembers === 'object' && !Array.isArray(value.diagramMembers)
        ? value.diagramMembers
        : {}
    )
      .filter(([cardId, memberId]) => cardId && id(memberId))
      .map(([cardId, memberId]) => [cardId, String(memberId)])
  ),
  scoreDisplay: normalizeReviewScoreDisplay(value?.scoreDisplay),
  ligandGroups: normalizeReviewOwnership(value?.ligandGroups)
});

export const normalizeReviewSelection = savedSelection => {
  const selection = savedSelection ?? {};
  const rhs = selection.unifiedFilter?.rhs || {};
  return {
    ...selection,
    review: normalizeReviewSettings(selection.review),
    unifiedFilter: {
      ...selection.unifiedFilter,
      rhs: {
        ...rhs,
        filters:
          rhs.filters || (selection.unifiedFilter?.detailRHS ? { detail: selection.unifiedFilter.detailRHS } : {}),
        sortings: rhs.sortings || {},
        generalFilter: rhs.generalFilter ?? selection.filter ?? { active: false },
        mainStatusFilters: ['GOOD', 'MEDIOCRE', 'BAD', 'NONE'].filter(
          status => Array.isArray(rhs.mainStatusFilters) && rhs.mainStatusFilters.includes(status)
        ),
        activeOnly: rhs.activeOnly === true
      }
    }
  };
};
