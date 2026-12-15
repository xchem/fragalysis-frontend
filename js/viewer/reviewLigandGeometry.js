// Webpack resolves only .js and .jsx implicitly in this project.
import atomicMasses from './atomicMasses.json'; // eslint-disable-line import/extensions
import { getMoorhenLigandFocus } from './moorhenAdapterUtils';

// Source: RDKit Release_2025_09_1, Code/GraphMol/atomic_data.cpp (see atomicMasses.LICENSE).
// masses[i] is the tabulated mass of isotope (first + i). Missing entries are unknown.
const atomMass = ({ element, isotope, difference }) => {
  const hydrogenIsotope = element === 'D' ? 2 : element === 'T' ? 3 : 0;
  const entry = atomicMasses[hydrogenIsotope ? 'H' : element];
  const label = isotope ?? (difference ? entry?.reference + difference : hydrogenIsotope);
  const mass = label === 0 ? entry?.average : entry?.masses?.[label - entry.first];
  if (!Number.isFinite(mass) || mass <= 0) throw new Error(`Unknown atomic mass for ${element} (${label}).`);
  return mass;
};

const numberField = field => (field?.trim() ? Number(field) : NaN);

const v2000Atoms = lines => {
  const count = numberField(lines[3].slice(0, 3));
  const isotopeRecords = lines.slice(4 + count).filter(line => line.startsWith('M  ISO'));
  const atoms = lines.slice(4, 4 + count).map(line => ({
    x: numberField(line.slice(0, 10)),
    y: numberField(line.slice(10, 20)),
    z: numberField(line.slice(20, 30)),
    element: line.slice(31, 34).trim(),
    // M  ISO records supersede all mass-difference fields in the V2000 atom block.
    difference: isotopeRecords.length ? 0 : Number(line.slice(34, 36).trim())
  }));
  if (atoms.length !== count || atoms.some(atom => !Number.isInteger(atom.difference))) {
    throw new Error('Invalid ligand atom block.');
  }
  for (const line of isotopeRecords) {
    const [pairs, ...fields] = line
      .slice(6)
      .trim()
      .split(/\s+/)
      .map(Number);
    if (!Number.isInteger(pairs) || fields.length !== 2 * pairs) throw new Error('Invalid ligand isotope record.');
    for (let i = 0; i < fields.length; i += 2) {
      const atom = atoms[fields[i] - 1];
      if (!atom || !Number.isInteger(fields[i + 1]) || fields[i + 1] < 0) throw new Error('Invalid ligand isotope.');
      atom.isotope = fields[i + 1];
    }
  }
  return atoms;
};

const v3000Atoms = lines => {
  const tokens = lines.filter(line => line.startsWith('M  V30 ')).map(line => line.slice(7).trim());
  const count = Number(tokens.find(line => line.startsWith('COUNTS '))?.split(/\s+/)[1]);
  const start = tokens.indexOf('BEGIN ATOM');
  const end = tokens.indexOf('END ATOM', start + 1);
  if (start < 0 || end - start - 1 !== count) throw new Error('Invalid V3000 ligand atom block.');
  const seen = new Set();
  return tokens.slice(start + 1, end).map(line => {
    const [id, element, x, y, z, , ...properties] = line.split(/\s+/);
    if (seen.has(id)) throw new Error('Duplicate V3000 ligand atom.');
    seen.add(id);
    const mass = properties.find(property => property.startsWith('MASS='));
    return {
      element,
      x: numberField(x),
      y: numberField(y),
      z: numberField(z),
      isotope: mass && numberField(mass.slice(5))
    };
  });
};

// A displayed observation owns one MOL/SDF ligand. Read only its coordinate-bearing atoms,
// including explicit H/D/T. An implicit hydrogen has no supplied position.
export const readReviewLigandAtoms = sdf => {
  const records = (sdf || '').split(/^\$\$\$\$[^\S\n]*$/m).filter(record => record.trim());
  if (records.length !== 1) throw new Error('Expected coordinates for one ligand.');
  const lines = records[0].replace(/-\r?\nM {2}V30 /g, '').split(/\r?\n/);
  const end = lines.findIndex(line => /^M {2}END\s*$/.test(line));
  if (end < 4) throw new Error('Incomplete ligand coordinate file.');
  const block = lines.slice(0, end);
  const atoms = /V3000\s*$/.test(lines[3]) ? v3000Atoms(block) : v2000Atoms(block);
  if (!atoms.length || atoms.some(atom => ![atom.x, atom.y, atom.z].every(Number.isFinite))) {
    throw new Error('Missing or invalid ligand coordinates.');
  }
  return atoms.map(atom => ({ x: atom.x, y: atom.y, z: atom.z, mass: atomMass(atom) }));
};

export const getReviewLigandFocus = (groups, quaternion, aspect) => {
  let total = 0;
  const moment = [0, 0, 0];
  if (!groups.length || groups.some(group => !group.length)) throw new Error('No ligand atoms to center.');
  for (const atoms of groups) {
    for (const { x, y, z, mass } of atoms) {
      if (![x, y, z, mass].every(Number.isFinite) || mass <= 0) throw new Error('Invalid ligand mass or position.');
      total += mass;
      moment[0] += mass * x;
      moment[1] += mass * y;
      moment[2] += mass * z;
    }
  }
  const center = moment.map(value => value / total);
  if (!center.every(Number.isFinite)) throw new Error('Invalid ligand center of mass.');
  return getMoorhenLigandFocus(groups, quaternion, aspect, center);
};
