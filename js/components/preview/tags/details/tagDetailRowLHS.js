import React, { memo } from 'react';
import TagDetailRow from './tagDetailRow';
import { lhsTagSelection } from './tagRowSelection';

export const TagDetailRowLHS = memo(props => {
  return <TagDetailRow {...props} selection={lhsTagSelection} />;
});

export default TagDetailRowLHS;
