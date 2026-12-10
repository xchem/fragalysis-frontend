import {
  appendTagList,
  removeFromTagList,
  setAllMolLists,
  setLHSCompoundsList,
  setRHSCompoundsList,
  setMoleculeTags,
  setNoTagsReceived,
  updateTag
} from '../../../../reducers/api/actions';
import {
  removeFromSelectedTagList,
  removeLHSSelectedTag,
  removeRHSSelectedTag,
  setObservationsForLHSCmp
} from '../../../../reducers/selection/actions';
import { METHOD } from '../../../../utils/api';
import { DJANGO_CONTEXT } from '../../../../utils/djangoContext';
import { createTagPost, findTagPostUrl, isDiscourseAvailable } from '../../../../utils/discourse';
import { getTags, writeTag } from '../api/tagsApi';
import {
  createMoleculeTagObject,
  getDefaultTagDiscoursePostText,
  getEditNewTagCategories,
  isTagVisibleOnSide
} from '../utils/tagUtils';
import { validateRow } from './tagGridDraft';

function tagPayload(tag, targetId) {
  return createMoleculeTagObject(
    tag.tag,
    targetId,
    tag.category,
    DJANGO_CONTEXT.pk,
    tag.colour,
    tag.discourse_url,
    [...(tag.site_observations || [])],
    tag.create_date,
    tag.additional_info,
    tag.mol_group,
    tag.hidden,
    tag.tag_prefix,
    tag.upload_name,
    tag.meta_category
  );
}

const uncertainResponse = error => !error.response || error.response.status >= 500 || error.response.status === 408;

async function createTag(values, target, knownTags, progress) {
  if (progress.pendingCreate) {
    // A lost response can follow a committed POST. A name alone is not unique.
    const { payload, knownIds } = progress.pendingCreate;
    const tags = await getTags(target.id);
    const candidates = tags.filter(
      tag => !knownIds.has(tag.id) && (tag.upload_name === payload.tag || tag.tag === payload.tag)
    );
    const matches = candidates.filter(
      tag =>
        tag.category === payload.category &&
        tag.user === payload.user &&
        new Date(tag.create_date).getTime() === new Date(payload.create_date).getTime()
    );
    if (matches.length === 1) return matches[0];
    if (candidates.length) throw new Error('A matching tag exists. Verify the saved tag before retrying.');
    progress.pendingCreate = null;
  }

  const payload = tagPayload(values, target.id);
  if (progress.pendingPost) {
    progress.discourseUrl = await findTagPostUrl({ tag: progress.pendingPost }, target.name);
    progress.pendingPost = null;
  }
  if (!progress.discourseUrl && isDiscourseAvailable()) {
    const response = await createTagPost(payload, target.name, getDefaultTagDiscoursePostText(payload)).catch(error => {
      if (uncertainResponse(error)) progress.pendingPost = payload.tag;
      throw error;
    });
    progress.discourseUrl = response.data?.['Post url'];
    if (!progress.discourseUrl) {
      if (response.data?.message) throw new Error(response.data.message);
      progress.pendingPost = payload.tag;
      throw new Error('The discussion link could not be confirmed. Retry to look it up.');
    }
  }
  payload.discourse_url = progress.discourseUrl || 'a';
  const attempt = { payload, knownIds: new Set(knownTags.map(tag => tag.id)) };
  try {
    const saved = await writeTag(METHOD.POST, payload);
    if (saved?.id == null) throw new Error('The server did not return the new tag ID.');
    return saved;
  } catch (error) {
    if (uncertainResponse(error)) progress.pendingCreate = attempt;
    throw error;
  }
}

function syncObservationMembership(state, dispatch, tagId, members) {
  // Each pose and the open observation dialog may own a different copy of the observation.
  const updateObservation = observation => {
    const ids = observation.tags_set || [];
    if (ids.includes(tagId) === members.has(observation.id)) return observation;
    return { ...observation, tags_set: members.has(observation.id) ? [...ids, tagId] : ids.filter(id => id !== tagId) };
  };
  const updateList = (list, update, action) => {
    if (!list?.length) return;
    const next = list.map(update);
    if (next.some((value, i) => value !== list[i])) dispatch(action(next));
  };
  const updatePose = pose => {
    const observations = pose.associatedObs;
    if (!observations) return pose;
    const next = observations.map(updateObservation);
    return next.some((obs, i) => obs !== observations[i]) ? { ...pose, associatedObs: next } : pose;
  };
  updateList(state.apiReducers.all_mol_lists, updateObservation, setAllMolLists);
  updateList(state.apiReducers.lhs_compounds_list, updatePose, setLHSCompoundsList);
  updateList(state.apiReducers.rhs_compounds_list, updatePose, setRHSCompoundsList);
  updateList(state.selectionReducers.observationsForLHSCmp, updateObservation, setObservationsForLHSCmp);
}

function publishTag(state, dispatch, tag, deleted, created) {
  const { tagList, moleculeTags = [] } = state.apiReducers;
  const previous = tagList.find(item => item.id === tag.id);
  if (deleted) {
    if (previous) dispatch(removeFromTagList(previous));
    dispatch(setMoleculeTags(moleculeTags.filter(item => item.id !== tag.id)));
  } else {
    dispatch(previous ? updateTag(tag) : appendTagList(tag));
    const exists = moleculeTags.some(item => item.id === tag.id);
    dispatch(
      setMoleculeTags(exists ? moleculeTags.map(item => (item.id === tag.id ? tag : item)) : [...moleculeTags, tag])
    );
    if (created) dispatch(setNoTagsReceived(false));
  }
  if (deleted || created)
    syncObservationMembership(state, dispatch, tag.id, new Set(deleted ? [] : tag.site_observations));

  let deselectedHidden = false;
  const { selectedTagList, lhs_selectedTagList, rhs_selectedTagList } = state.selectionReducers;
  const removeSelection = (list, action, side) => {
    if (list?.some(item => item.id === tag.id) && (deleted || tag.hidden || (side && !isTagVisibleOnSide(tag, side)))) {
      dispatch(action(tag));
      if (!deleted && tag.hidden) deselectedHidden = true;
    }
  };
  removeSelection(selectedTagList, removeFromSelectedTagList);
  removeSelection(lhs_selectedTagList, removeLHSSelectedTag, 'lhs');
  removeSelection(rhs_selectedTagList, removeRHSSelectedTag, 'rhs');
  return deselectedHidden;
}

export const saveTagGridRow = (row, target, progress) => async (dispatch, getState) => {
  const { target_on, tagList, moleculeTags = [], categoryList } = getState().apiReducers;
  if (!DJANGO_CONTEXT.pk || target_on !== target.id) throw new Error('The editing session has changed.');
  const id = row.base.id;
  const current = tagList.find(tag => tag.id === id);
  if (id != null && (!current || current.additional_info?.downloadName))
    throw new Error('This tag is no longer available.');
  const errors = validateRow(current ? { ...row, base: current } : row, getEditNewTagCategories(categoryList));
  if (Object.keys(errors).length) throw new Error(Object.values(errors).join(' '));

  let saved;
  if (row.deleted) {
    try {
      await writeTag(METHOD.DELETE, current, id);
    } catch (error) {
      // Retrying a delete whose response was lost can legitimately return 404.
      if (error.response?.status !== 404) throw error;
    }
    saved = current;
  } else if (current) {
    const moleculeTag = moleculeTags.find(tag => tag.id === id);
    const payload = tagPayload(
      {
        ...moleculeTag,
        ...current,
        site_observations: moleculeTag?.site_observations ?? current.site_observations,
        ...row.changes
      },
      target.id
    );
    if (current.help_text !== undefined && current.help_text !== current.tag) payload.help_text = current.help_text;
    const response = await writeTag(METHOD.PUT, payload, id);
    saved = { ...current, ...payload, ...response, id };
  } else {
    saved = await createTag({ ...row.base, ...row.changes }, target, tagList, progress);
  }
  if (getState().apiReducers.target_on !== target.id) return false;
  return publishTag(getState(), dispatch, saved, row.deleted, id == null);
};
