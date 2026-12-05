import fs from 'fs';
import path from 'path';
import { readReviewLigandAtoms, getReviewLigandFocus } from './reviewLigandGeometry';

const sdf = fs.readFileSync(path.join(__dirname, 'contacts/fixtures/complex-ligand.sdf'), 'utf8');
const v3000 = fs.readFileSync(path.join(__dirname, 'contacts/fixtures/complex-ligand-v3000.sdf'), 'utf8');

describe('review ligand masses', () => {
  it('reads original coordinates, relative and absolute isotope labels, and explicit deuterium', () => {
    expect.hasAssertions();
    const relative = sdf.replace('C   0', 'C   1').replace('N   0', 'D   0');
    const carbon13 = readReviewLigandAtoms(relative)[0];
    expect(carbon13).toStrictEqual({ x: 41.4, y: 0, z: 4.4, mass: 13.00335484 });
    const labeled = relative.replace('M  END', 'M  ISO  1   2  14\nM  END');
    const atoms = readReviewLigandAtoms(labeled);
    expect(atoms).toHaveLength(9);
    expect(atoms[0].mass).toBe(12.011);
    expect(atoms[1].mass).toBeCloseTo(14.00324199, 7);
    expect(atoms[2].mass).toBe(12.011);
    expect(atoms[6].mass).toBeCloseTo(2.014101778, 8);
    expect(readReviewLigandAtoms(v3000)).toStrictEqual(readReviewLigandAtoms(sdf));
    expect(readReviewLigandAtoms(v3000.replace('10 C 41.4 0 4.4 0', '10 C 41.4 0 4.4 0 MASS=13'))[0]).toStrictEqual(
      carbon13
    );
  });

  it('weights all positioned atoms once, retains the widest-axis rotation and fits around that center', () => {
    expect.hasAssertions();
    const groups = [
      [
        { x: 0, y: 0, z: 0, mass: 12 },
        { x: 0, y: 1, z: 0, mass: 2 }
      ],
      [{ x: 0, y: 10, z: 0, mass: 16 }]
    ];
    const focus = getReviewLigandFocus(groups, [0, 0, 0, 1]);
    expect(focus.origin[1]).toBeCloseTo(-162 / 30, 12);
    expect(focus.radius).toBeCloseTo(162 / 30);
    expect(focus.quat4[2]).toBeCloseTo(-Math.SQRT1_2);
    expect(focus.quat4[3]).toBeCloseTo(Math.SQRT1_2);
  });

  it('rejects missing atoms, bad coordinates and unknown masses before moving any camera', () => {
    expect.hasAssertions();
    for (const invalid of [
      '',
      sdf.replace('41.4000', 'invalid'),
      sdf.replace('C   0', '*   0'),
      sdf.replace('M  END', 'M  ISO  1   1 999\nM  END'),
      sdf + '\n$$$$\n' + sdf
    ]) {
      expect(() => readReviewLigandAtoms(invalid)).toThrow(/ligand|atomic mass/);
    }
    expect(() => getReviewLigandFocus([], [])).toThrow('No ligand atoms');
    expect(() => getReviewLigandFocus([[{ x: NaN, y: 0, z: 0, mass: 1 }]], [])).toThrow(
      'Invalid ligand mass or position'
    );
  });
});
