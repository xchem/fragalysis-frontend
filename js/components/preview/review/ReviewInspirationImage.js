import React from 'react';
import { useSelector } from 'react-redux';
import { getReviewLigandIntent, getReviewLigandName } from './reviewLigandState';
import { useReviewInspiration } from './ReviewLigandProvider';
import { ReviewLigandPicture } from './ReviewLigandImage';

export const ReviewInspirationImage = ({ item }) => {
  const active = useSelector(state => Boolean(getReviewLigandName(state, item, true, false)));
  const queued = useSelector(state => {
    const intent = getReviewLigandIntent(state.selectionReducers.toBeDisplayedList, item.id);
    return Boolean(intent && !intent.rendered);
  });
  const { pending = false, error, ready, toggle } = useReviewInspiration(item);
  return (
    <ReviewLigandPicture
      item={item}
      active={active}
      complete={active}
      pending={pending || (queued && !error)}
      error={error}
      ready={ready}
      toggle={toggle}
      independent
    />
  );
};
