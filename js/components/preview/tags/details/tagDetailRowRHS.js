import React, { memo } from 'react';
import TagDetailRow from './tagDetailRow';
import { rhsTagSelection } from './tagRowSelection';

export const TagDetailRowRHS = memo(props => {
  return <TagDetailRow {...props} selection={rhsTagSelection} />;
});

export default TagDetailRowRHS;
