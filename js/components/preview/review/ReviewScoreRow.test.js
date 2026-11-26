import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore, applyMiddleware, combineReducers } from 'redux';
import { thunk } from 'redux-thunk';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { getReviewMetricId } from './reviewDataModel';
import { ReviewScoreRow } from './ReviewScoreRow';
import { setReviewHeaderScore } from './reviewScoreSettings';

const metric = type => {
  const data = {
    name: 'Energy',
    label: 'Energy (Method)',
    property: 'Energy',
    source: { kind: 'computed-set', id: '1', label: 'Method' },
    dataType: type,
    type: type === 'text' ? 'text' : 'number',
    unit: null
  };
  return { ...data, id: getReviewMetricId(data) };
};

describe('read-only card score choices', () => {
  it('displays numeric/text zero and clears the card choice even when the new header metric is unavailable', () => {
    expect.hasAssertions();
    const number = metric('float');
    const text = metric('text');
    const missing = metric('integer');
    const item = {
      id: '10',
      label: 'v1a',
      scores: { [number.id]: { available: true, value: 0 }, [text.id]: { available: true, value: '0' } }
    };
    const store = legacy_createStore(combineReducers({ selectionReducers }), applyMiddleware(thunk));
    store.dispatch(setReviewHeaderScore(number.id));
    const wrapper = ({ children }) => (
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>{children}</ThemeProvider>
      </Provider>
    );
    const view = render(<ReviewScoreRow item={item} definitions={[number, text]} />, { wrapper });
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('0');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: text.id } });
    expect(screen.getByRole('combobox')).toHaveValue(text.id);
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('0');
    act(() => store.dispatch(setReviewHeaderScore(missing.id)));
    expect(screen.getByRole('combobox')).toHaveValue('');
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('Unavailable');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: text.id } });
    expect(screen.getByRole('combobox')).toHaveValue(text.id);
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('0');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } });
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('Unavailable');
    view.unmount();
    render(<ReviewScoreRow item={item} definitions={[number, text]} />, { wrapper });
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('Unavailable');
    expect(store.getState().selectionReducers.review.scoreDisplay.overrides).toStrictEqual({});
    expect(item.scores[number.id].value).toBe(0);
  });
});
