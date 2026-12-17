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

export const defaultTagSelection = {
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

export const useTagClick = ({ addTag, removeTag }) => {
  const dispatch = useDispatch();
  return useCallback((selected, tag) => dispatch(selected ? removeTag(tag) : addTag(tag)), [
    dispatch,
    addTag,
    removeTag
  ]);
};

export const useTagRowSelection = (tagId, selection = defaultTagSelection) => {
  const selectedTags = useSelector(selection.selectTags);
  const handleTagClick = useTagClick(selection);
  return { selected: selectedTags.some(tag => tag.id === tagId), handleTagClick };
};
