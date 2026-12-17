import { DEFAULT_CATEGORY, DEFAULT_TAG_COLOR, isTagVisibleOnSide, TAG_META_CATEGORIES } from '../utils/tagUtils';

export const ENTRY_KEY = 'entry';

export const categoryColour = category =>
  category?.colour ? '#' + category.colour.replace(/^#/, '') : DEFAULT_TAG_COLOR;

export function savedRows(tags, categoriesById, side) {
  return tags
    .filter(tag => !tag.additional_info?.downloadName && isTagVisibleOnSide(tag, side))
    .map(tag => ({
      key: 'tag-' + tag.id,
      base: {
        ...tag,
        colour: tag.colour || categoryColour(categoriesById.get(tag.category)),
        meta_category: tag.meta_category?.trim().toLowerCase() || TAG_META_CATEGORIES.LHS,
        hidden: !!tag.hidden
      },
      changes: {}
    }));
}

export function emptyEntry(side, category) {
  return {
    key: ENTRY_KEY,
    base: {
      tag: '',
      category: category?.id ?? DEFAULT_CATEGORY,
      colour: categoryColour(category),
      hidden: false,
      meta_category: side
    },
    changes: {}
  };
}

export function stageEntry(entry, key, observationIds = []) {
  return { ...entry, key, base: { ...entry.base, site_observations: [...observationIds] } };
}

export function editRow(row, edits) {
  const changes = { ...row.changes, ...edits };
  for (const field of Object.keys(edits)) {
    if (changes[field] === row.base[field]) delete changes[field];
  }
  return { ...row, changes };
}

export function hasRowChanges(row) {
  return row.deleted || Object.keys(row.changes).length > 0 || (row.key !== ENTRY_KEY && row.base.id == null);
}

export function validateRow(row, assignableCategories) {
  const values = { ...row.base, ...row.changes };
  const errors = {};
  const restricted = row.base.id != null && !assignableCategories.some(category => category.id === row.base.category);
  if (row.deleted) {
    if (restricted) errors.category = 'This tag cannot be deleted.';
    return errors;
  }
  if (!values.tag?.trim()) errors.tag = 'Enter a display name.';
  if (values.tag === '-- new tag --') errors.tag = 'Choose a different display name.';
  if (
    !values.category ||
    (restricted
      ? values.category !== row.base.category
      : !assignableCategories.some(category => category.id === values.category))
  ) {
    errors.category = 'Choose an available category.';
  }
  return errors;
}

export function indexObservationCompounds(observations) {
  return new Map(observations.map(obs => [obs.id, JSON.stringify([obs.cmpd, obs.canon_site_conf])]));
}

export function compoundCount(ids, compoundsByObservation) {
  const compounds = new Set();
  for (const id of ids || []) {
    if (compoundsByObservation.has(id)) compounds.add(compoundsByObservation.get(id));
  }
  return compounds.size;
}
