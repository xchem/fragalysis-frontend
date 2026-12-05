import { memo, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { refreshQualityStatuses } from './api/apiActions';

export const QualityStatusService = memo(() => {
  const dispatch = useDispatch();

  useEffect(() => {
    const refresh = () => dispatch(refreshQualityStatuses());
    refresh();
    const interval = setInterval(refresh, 600000);
    return () => {
      clearInterval(interval);
    };
  }, [dispatch]);

  return null;
});
