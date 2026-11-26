import { getReviewDescriptorInput, getReviewMolecularWeight } from './reviewDescriptors';

const toolkit = value => {
  const molecule = {
    is_valid: jest.fn(() => true),
    get_descriptors: jest.fn(() => JSON.stringify({ amw: value })),
    delete: jest.fn()
  };
  return { module: { get_mol: jest.fn(() => molecule) }, molecule };
};

describe('review molecular weight', () => {
  it('prefers a known backend average molecular weight without allocating RDKit handles', () => {
    expect.hasAssertions();
    const { module } = toolkit(10);
    const input = getReviewDescriptorInput({ smiles: 'CCO', mw: '46.07', numerical_scores: { MW: 1 } });
    expect(getReviewMolecularWeight(input, module)).toMatchObject({ value: 46.07, source: 'mw', unit: 'g/mol' });
    expect(module.get_mol).not.toHaveBeenCalled();
    expect(getReviewDescriptorInput({ smiles: 'CCO', mw: null, mol_wt: 46.069 })).toMatchObject({
      molecularWeight: 46.069,
      molecularWeightSource: 'mol_wt'
    });
    expect(getReviewDescriptorInput({ numerical_scores: { MW: 1 }, mw: false }).molecularWeight).toBeNull();
  });

  it('computes amw once for shared SMILES, retains precision and releases the native molecule', () => {
    expect.hasAssertions();
    const { module, molecule } = toolkit(46.069);
    molecule.circular = molecule;
    const input = getReviewDescriptorInput({ smiles: 'CCO' });
    const result = getReviewMolecularWeight(input, module);
    expect(result).toStrictEqual({ status: 'available', value: 46.069, unit: 'g/mol', source: 'rdkit.amw' });
    expect(getReviewMolecularWeight({ ...input, smiles: ' CCO ' }, module)).toBe(result);
    expect(module.get_mol).toHaveBeenCalledTimes(1);
    expect(molecule.delete).toHaveBeenCalledTimes(1);
    expect(() => JSON.stringify(result)).not.toThrow();
    expect(result).not.toHaveProperty('circular');
    const other = toolkit(50);
    expect(getReviewMolecularWeight(input, other.module).value).toBe(50);
  });

  it('does not cache an unready toolkit, and caches malformed SMILES without leaking handles', () => {
    expect.hasAssertions();
    const input = { smiles: 'broken' };
    expect(getReviewMolecularWeight(input, null).status).toBe('pending');
    const { module, molecule } = toolkit(20);
    molecule.is_valid.mockReturnValue(false);
    const result = getReviewMolecularWeight(input, module);
    expect(result.reason).toBe('invalid-smiles');
    expect(getReviewMolecularWeight(input, module)).toBe(result);
    expect(molecule.get_descriptors).not.toHaveBeenCalled();
    expect(molecule.delete).toHaveBeenCalledTimes(1);
    expect(getReviewMolecularWeight({ smiles: '' }, module).reason).toBe('missing-smiles');
    module.get_mol.mockReturnValue(null);
    expect(getReviewMolecularWeight({ smiles: 'null-molecule' }, module).reason).toBe('invalid-smiles');
  });

  it.each(['not-json', '{"amw":null}', '{"amw":-1}'])('cleans up after bad descriptor output: %s', output => {
    expect.hasAssertions();
    const { module, molecule } = toolkit(1);
    molecule.get_descriptors.mockReturnValue(output);
    expect(getReviewMolecularWeight({ smiles: 'CC' }, module).status).toBe('unavailable');
    expect(molecule.delete).toHaveBeenCalledTimes(1);
  });

  it('bounds the plain-result cache and never retains an RDKit molecule', () => {
    expect.hasAssertions();
    const { module, molecule } = toolkit(1);
    for (let index = 0; index < 513; index++) getReviewMolecularWeight({ smiles: String(index) }, module);
    expect(molecule.delete).toHaveBeenCalledTimes(513);
    getReviewMolecularWeight({ smiles: '0' }, module);
    expect(module.get_mol).toHaveBeenCalledTimes(514);
  });
});
