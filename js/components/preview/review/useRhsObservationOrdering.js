import { useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { DEFAULT_POSE_LIST_SORTING } from '../molecule/utils/poseListData';
import { useReview } from './ReviewContext';
import { useReviewScores } from './ReviewScoreContext';
import {
  createReviewComparator,
  reviewMetricOptions,
  REVIEW_BASE_SORT_OPTIONS,
  selectOriginalFilenames
} from './reviewOrdering';
import { resolveReviewMetricId } from './reviewDataModel';
import { REVIEW_SCORE_SORT_PREFIX } from '../../../constants/reviewSettings';
import { selectRhsTableState } from './rhsObservationResult';
import { setUnifiedFilterItem } from '../../../reducers/selection/actions';

const EMPTY = [];

export const useRhsObservationOrdering = () => {
  const review = useReview();
  const scores = useReviewScores();
  const definitions = scores?.scoreDefinitions || EMPTY;
  const complete = scores?.scoreDataStatus === 'ready';
  const sortableDefinitions = complete ? definitions : EMPTY;
  const byId = scores?.byId;
  const molecularWeights = scores?.molecularWeights;
  const dispatch = useDispatch();
  const enabled = !!review;
  const ordering = review?.orderingBySide?.rhs;
  const setOrdering = review?.setOrdering;
  const tags = useSelector(state => state.apiReducers.tagList);
  const categories = useSelector(state => state.apiReducers.categoryList);
  const table = useSelector(selectRhsTableState);
  const columnSorting = Object.values(table.sortings || {}).some(setting => setting?.enabled);
  const base = useMemo(() => {
    const settings = { ...DEFAULT_POSE_LIST_SORTING, ...ordering };
    if (settings.sortOption.startsWith(REVIEW_SCORE_SORT_PREFIX)) {
      const saved = settings.sortOption.slice(REVIEW_SCORE_SORT_PREFIX.length);
      settings.sortOption = REVIEW_SCORE_SORT_PREFIX + resolveReviewMetricId(definitions, saved);
    }
    return settings;
  }, [ordering, definitions]);
  const originalFilenames = useSelector(state =>
    base.sortOption === 'ORIGINAL_FILENAME' ? selectOriginalFilenames(state) : undefined
  );
  const value = useMemo(() => (columnSorting ? { ...base, sortOption: 'TABLE_COLUMNS' } : base), [base, columnSorting]);
  const options = useMemo(() => {
    const result = [
      ...REVIEW_BASE_SORT_OPTIONS,
      ...reviewMetricOptions(definitions)
        .filter(definition => definition.type === 'number')
        .map(definition => ({
          value: REVIEW_SCORE_SORT_PREFIX + definition.id,
          title: definition.title,
          disabled: !complete
        }))
    ];
    if (!result.some(option => option.value === base.sortOption))
      result.push({ value: base.sortOption, title: 'Unavailable score', disabled: true });
    if (columnSorting) result.push({ value: 'TABLE_COLUMNS', title: 'Table columns', disabled: true });
    return result;
  }, [definitions, base.sortOption, columnSorting, complete]);
  const onChange = useCallback(
    changes => {
      if (changes.sortOption === 'TABLE_COLUMNS') return;
      dispatch((dispatch, getState) => {
        const current = selectRhsTableState(getState());
        if (Object.keys(current.sortings || {}).length)
          dispatch(setUnifiedFilterItem('rhs', { ...current, sortings: {} }));
      });
      setOrdering?.('rhs', changes);
    },
    [dispatch, setOrdering]
  );
  const compare = useMemo(
    () =>
      createReviewComparator(
        base,
        tags,
        categories,
        { byId, scoreDefinitions: sortableDefinitions, originalFilenames },
        molecularWeights
      ),
    [base, tags, categories, byId, sortableDefinitions, originalFilenames, molecularWeights]
  );
  return useMemo(() => (enabled ? { value, onChange, compare, options, columnSorting } : undefined), [
    enabled,
    value,
    onChange,
    compare,
    options,
    columnSorting
  ]);
};
