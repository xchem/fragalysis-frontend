import React, { memo } from 'react';
import TagGridRows from './tagGridRows';
import { lhsTagSelection } from './tagRowSelection';

export const TagGridRowsLHS = memo(props => {
  return <TagGridRows {...props} selection={lhsTagSelection} />;
});

export default TagGridRowsLHS;
