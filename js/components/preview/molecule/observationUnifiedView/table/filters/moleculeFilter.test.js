import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore } from 'redux';
import { MoleculeFilter } from './moleculeFilter';

jest.mock('../../../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('../../../../../rdkit/RDKitContext', () => ({ useRDKit: () => ({ RDKitModule: null }) }));
jest.mock('@loschmidt/jsme-react', () => ({
  // Like JSME, the drawing survives an empty SMILES input on an existing canvas.
  Jsme: function Sketcher({ smiles, onChange }) {
    const [drawing, setDrawing] = require('react').useState(smiles);
    return (
      <button
        aria-label="Draw benzene"
        onClick={() => {
          setDrawing('c1ccccc1');
          onChange('c1ccccc1');
        }}
      >
        {drawing}
      </button>
    );
  }
}));

const Filter = ({ controlled, applyMoleculeFilter }) => {
  const [value, setValue] = useState();
  return (
    <MoleculeFilter
      controlled={controlled}
      value={value}
      onFilterChange={setValue}
      viewConfig={{ applyMoleculeFilter }}
    />
  );
};

const openFilter = (controlled, applyMoleculeFilter) => {
  const state = {
    apiReducers: { target_id_list: [] },
    targetReducers: {},
    selectionReducers: { unifiedFilter: {} }
  };
  const store = legacy_createStore(() => state);
  render(
    <Provider store={store}>
      <Filter controlled={controlled} applyMoleculeFilter={applyMoleculeFilter} />
    </Provider>
  );
  fireEvent.click(screen.getByTestId('FilterAltIcon').closest('button'));
};

const sketcher = () => screen.getByRole('button', { name: 'Draw benzene' });
const reset = () => fireEvent.click(screen.getByTestId('RestartAltIcon').closest('button'));

const navigators = [
  ['Hits', false],
  ['Designs', true]
];

describe('molecule filter', () => {
  it.each(navigators)('%s clears the open drawing and query and allows drawing again', async (_, controlled) => {
    expect.hasAssertions();
    const apply = jest.fn().mockResolvedValue([1]);
    openFilter(controlled, apply);
    const query = screen.getByRole('textbox');
    const original = sketcher();
    fireEvent.click(original);
    fireEvent.click(screen.getByRole('radio', { name: 'Substructure match' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply filter' })));
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ query: 'c1ccccc1', is_substructure: true }));
    expect(sketcher()).toBe(original);
    expect(sketcher()).toHaveTextContent('c1ccccc1');
    expect(screen.getByTestId('CircleIcon')).toBeInTheDocument();

    reset();
    expect(sketcher()).toBeEmptyDOMElement();
    expect(screen.getByRole('textbox')).toBe(query);
    expect(query).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Exact match' })).toBeChecked();
    expect(screen.queryByTestId('CircleIcon')).not.toBeInTheDocument();
    fireEvent.click(sketcher());
    expect(query).toHaveValue('c1ccccc1');
    reset();
    expect(sketcher()).toBeEmptyDOMElement();
  });

  it.each(navigators)('%s ignores a filter response that arrives after reset', async (_, controlled) => {
    expect.hasAssertions();
    let finish;
    const pending = new Promise(resolve => {
      finish = resolve;
    });
    openFilter(controlled, () => pending);
    fireEvent.click(sketcher());
    fireEvent.click(screen.getByRole('button', { name: 'Apply filter' }));
    reset();
    await act(async () => finish([1]));
    expect(screen.queryByTestId('CircleIcon')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(sketcher()).toBeEmptyDOMElement();
  });
});
