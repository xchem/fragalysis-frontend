const caches = new WeakMap();
const MAX_MOLECULES = 512;
const unavailable = reason => ({ status: 'unavailable', value: null, unit: 'g/mol', reason });
const positiveNumber = value =>
  (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
  Number.isFinite(Number(value)) &&
  Number(value) > 0;

// Only explicit molecular-weight fields have known semantics; an arbitrary imported "MW" score does not.
export const getReviewDescriptorInput = (observation = {}, smiles = observation.smiles || '') => {
  const field = ['mw', 'mol_wt', 'molecular_weight'].find(name => positiveNumber(observation[name]));
  return {
    smiles,
    molecularWeight: field ? Number(observation[field]) : null,
    molecularWeightSource: field || null
  };
};

// Called on demand by descriptor consumers, never while projecting the entire card list.
// Cache plain results by RDKit module and SMILES, including invalid input; native handles never escape.
export const getReviewMolecularWeight = (input, RDKitModule) => {
  if (positiveNumber(input?.molecularWeight))
    return {
      status: 'available',
      value: Number(input.molecularWeight),
      unit: 'g/mol',
      source: input.molecularWeightSource || 'backend'
    };
  const smiles = typeof input?.smiles === 'string' ? input.smiles.trim() : '';
  if (!smiles) return unavailable('missing-smiles');
  if (!RDKitModule) return { status: 'pending', value: null, unit: 'g/mol', reason: 'rdkit-not-ready' };
  let cache = caches.get(RDKitModule);
  if (!cache) {
    cache = new Map();
    caches.set(RDKitModule, cache);
  }
  if (cache.has(smiles)) {
    const result = cache.get(smiles);
    cache.delete(smiles);
    cache.set(smiles, result);
    return result;
  }
  let molecule;
  let result;
  try {
    molecule = RDKitModule.get_mol(smiles);
    if (!molecule || (molecule.is_valid && !molecule.is_valid())) result = unavailable('invalid-smiles');
    else {
      const value = JSON.parse(molecule.get_descriptors()).amw;
      result = positiveNumber(value)
        ? { status: 'available', value: Number(value), unit: 'g/mol', source: 'rdkit.amw' }
        : unavailable('missing-amw');
    }
  } catch (error) {
    result = unavailable('descriptor-failed');
  } finally {
    molecule?.delete();
  }
  cache.set(smiles, result);
  if (cache.size > MAX_MOLECULES) cache.delete(cache.keys().next().value);
  return result;
};
