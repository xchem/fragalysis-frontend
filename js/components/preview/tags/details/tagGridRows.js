import React, { memo } from 'react';
import { useSelector } from 'react-redux';
import TagView from '../tagView';
import { useTagRowSelection } from './tagRowSelection';

/**
 * TagGridRows represents a  Grid view for tags
 */
const TagGridRows = memo(({ tag, selection }) => {
  const { selected, handleTagClick } = useTagRowSelection(tag.id, selection);
  const tagList = useSelector(state => state.apiReducers.tagList);

  return (
    <>
      {/* TagView Chip */}
      <TagView
        tags={tagList}
        key={`tag-item-editor${tag.id}`}
        tag={tag}
        selected={selected}
        handleClick={handleTagClick}
        // disabled={!DJANGO_CONTEXT.pk}
        disabled={false}
        isEdit={true}
        isTagEditor={true}
      ></TagView>
    </>
  );
});

export default TagGridRows;
