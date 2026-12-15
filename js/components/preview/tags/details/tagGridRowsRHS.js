import React, { memo } from 'react';
import TagGridRows from './tagGridRows';
import { rhsTagSelection } from './tagRowSelection';

export const TagGridRowsRHS = memo(props => {
  return <TagGridRows {...props} selection={rhsTagSelection} />;
});

export default TagGridRowsRHS;
