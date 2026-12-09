import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore, applyMiddleware, combineReducers } from 'redux';
import { thunk } from 'redux-thunk';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { getReviewMetricId } from './reviewDataModel';
import { ReviewScoreRow } from './ReviewScoreRow';
import { ReviewScoreToolbar } from './ReviewScoreToolbar';
import { setReviewCardScore, setReviewHeaderScore } from './reviewScoreSettings';

const metric = (type, name) => {
  const data = {
    name,
    label: `${name} (Method)`,
    property: name,
    source: { kind: 'computed-set', id: '1', label: 'Method' },
    dataType: type,
    type: type === 'float' || type === 'integer' ? 'number' : type,
    unit: null
  };
  return { ...data, id: getReviewMetricId(data) };
};

describe('read-only card score choices', () => {
  it('shows when more scores are downloading while the available scores can be selected', () => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers }), applyMiddleware(thunk));
    const wrapper = ({ children }) => (
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>{children}</ThemeProvider>
      </Provider>
    );
    const energy = metric('float', 'Energy');
    const fit = metric('float', 'Fit');
    const toolbar = (scoreDefinitions, scoreDataStatus) => (
      <ReviewScoreToolbar model={{ scoreDefinitions, scoreDataStatus }} cardSizePercent={100} />
    );
    const view = render(toolbar([], 'loading'), { wrapper });
    const selector = () => screen.getByRole('combobox', { name: 'Header score' });
    expect(selector()).toBeDisabled();
    expect(selector()).toHaveTextContent('Loading scores…');

    view.rerender(toolbar([energy, fit], 'loading'));
    expect(screen.getByRole('status')).toHaveTextContent('Downloading more scores…');
    expect(selector()).toBeEnabled();
    fireEvent.change(selector(), { target: { value: fit.id } });
    expect(selector()).toHaveValue(fit.id);

    for (const status of ['error', 'ready']) {
      view.rerender(toolbar([energy, fit], status));
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(selector()).toHaveValue(fit.id);
    }
  });

  it('offers only float fields, including zero, and handles saved non-float choices as unavailable', () => {
    expect.hasAssertions();
    const number = metric('float', 'Energy');
    const text = metric('text', 'Result code');
    const nonFloats = [text, metric('integer', 'Atom count'), metric('link', 'Reference')];
    const item = {
      id: '10',
      label: 'v1a',
      scores: { [number.id]: { available: true, value: 0 }, [text.id]: { available: true, value: '0' } }
    };
    const store = legacy_createStore(combineReducers({ selectionReducers }), applyMiddleware(thunk));
    const wrapper = ({ children }) => (
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>{children}</ThemeProvider>
      </Provider>
    );
    const selectors = (definitions, status) => (
      <>
        <ReviewScoreToolbar model={{ scoreDefinitions: definitions }} cardSizePercent={100} />
        <ReviewScoreRow item={item} definitions={definitions} status={status} />
      </>
    );
    const view = render(selectors(nonFloats), { wrapper });
    expect(screen.getByRole('combobox', { name: 'Header score' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Score for v1a' })).toBeDisabled();
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('No scores available');
    view.rerender(selectors(nonFloats, 'loading'));
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('Loading scores');
    view.rerender(selectors(nonFloats, 'error'));
    expect(screen.getByLabelText('Score value for v1a')).toHaveTextContent('Scores could not be loaded');

    view.rerender(selectors([...nonFloats, number]));
    const header = screen.getByRole('combobox', { name: 'Header score' });
    const card = screen.getByRole('combobox', { name: 'Score for v1a' });
    const value = screen.getByLabelText('Score value for v1a');
    const optionValues = select =>
      within(select)
        .getAllByRole('option')
        .map(option => option.value);
    expect(optionValues(header)).toStrictEqual([number.id]);
    expect(optionValues(card)).toStrictEqual(['', number.id]);
    expect(header).toHaveValue(number.id);
    expect(value).toHaveTextContent('0');

    act(() => store.dispatch(setReviewCardScore(item.id, text.id)));
    expect(within(card).getByRole('option', { name: 'Unavailable score' })).toBeDisabled();
    expect(value).toHaveTextContent('Unavailable');
    fireEvent.change(card, { target: { value: '' } });
    expect(value).toHaveTextContent('0');
    act(() => store.dispatch(setReviewHeaderScore(text.id)));
    expect(within(header).getByRole('option', { name: 'Unavailable score' })).toBeDisabled();
    expect(value).toHaveTextContent('Unavailable');
    fireEvent.change(header, { target: { value: number.id } });
    expect(value).toHaveTextContent('0');
  });
});
