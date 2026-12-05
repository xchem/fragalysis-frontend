import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  appendLHSSelectedTag,
  appendRHSSelectedTag,
  removeLHSSelectedTag,
  removeRHSSelectedTag
} from '../../../../reducers/selection/actions';
import { getAllSelectedTags, getLHSSelectedTags, getRHSSelectedTags } from '../../molecule/redux/selectors';
import { addSelectedTag, removeSelectedTag } from '../redux/dispatchActions';

const defaultTagSelection = {
  selectTags: getAllSelectedTags,
  addTag: addSelectedTag,
  removeTag: removeSelectedTag
};

export const lhsTagSelection = {
  selectTags: getLHSSelectedTags,
  addTag: appendLHSSelectedTag,
  removeTag: removeLHSSelectedTag
};

export const rhsTagSelection = {
  selectTags: getRHSSelectedTags,
  addTag: appendRHSSelectedTag,
  removeTag: removeRHSSelectedTag
};

export const useTagRowSelection = (tagId, { selectTags, addTag, removeTag } = defaultTagSelection) => {
  const selectedTags = useSelector(selectTags);
  const dispatch = useDispatch();
  const handleTagClick = useCallback((selected, tag) => dispatch(selected ? removeTag(tag) : addTag(tag)), [
    dispatch,
    addTag,
    removeTag
  ]);
  return { selected: selectedTags.some(tag => tag.id === tagId), handleTagClick };
};
