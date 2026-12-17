import {
  categoryColour,
  compoundCount,
  editRow,
  emptyEntry,
  hasRowChanges,
  indexObservationCompounds,
  savedRows,
  stageEntry,
  validateRow
} from './tagGridDraft';

const categories = [{ id: 8, category: 'Other', colour: 'abcdef' }];
const byId = new Map(categories.map(item => [item.id, item]));
const ordinary = { id: 1, category: 8, tag: 'Original' };
const structural = { id: 2, category: 1, tag: 'Structural', hidden: true };
const [regular, restricted] = savedRows([ordinary, structural], byId, 'lhs');

describe('tag grid drafts', () => {
  it('includes hidden and legacy Hits, scopes Designs and excludes download tags', () => {
    expect.hasAssertions();
    const tags = [
      ordinary,
      structural,
      { ...ordinary, id: 3, meta_category: ' RHS ' },
      { ...ordinary, id: 4, additional_info: { downloadName: 'file' } }
    ];
    expect(savedRows(tags, byId, 'lhs').map(row => row.base.id)).toStrictEqual([1, 2]);
    expect(savedRows(tags, byId, 'rhs').map(row => row.base.id)).toStrictEqual([3]);
    expect(regular.base.colour).toBe('#abcdef');
    expect(restricted.base.colour).toBe(categoryColour(null));
    expect(ordinary.colour).toBeUndefined();
  });

  it('permits structural metadata edits but locks category and deletion', () => {
    expect.hasAssertions();
    expect(
      validateRow(editRow(restricted, { tag: 'Updated', hidden: false, meta_category: 'rhs' }), categories)
    ).toStrictEqual({});
    expect(validateRow(editRow(restricted, { category: 8 }), categories)).toHaveProperty('category');
    expect(validateRow({ ...restricted, deleted: true }, categories)).toHaveProperty('category');
    expect(validateRow({ ...regular, deleted: true }, categories)).toStrictEqual({});
    expect(hasRowChanges(editRow(editRow(regular, { tag: 'Updated' }), { tag: 'Original' }))).toBe(false);
  });

  it('distinguishes blank, incomplete and valid entries and captures owned observation IDs', () => {
    expect.hasAssertions();
    const empty = emptyEntry('rhs');
    expect(hasRowChanges(empty)).toBe(false);
    const incomplete = editRow(empty, { hidden: true });
    expect(hasRowChanges(incomplete)).toBe(true);
    expect(validateRow(incomplete, categories)).toHaveProperty('tag');
    expect(validateRow(editRow(empty, { tag: '-- new tag --' }), categories)).toHaveProperty('tag');
    const ids = [1, 2, 3];
    const staged = stageEntry(editRow(empty, { tag: 'Original' }), 'new-1', ids);
    expect(validateRow(staged, categories)).toStrictEqual({});
    expect(staged.base.meta_category).toBe('rhs');
    ids.pop();
    expect(staged.base.site_observations).toStrictEqual([1, 2, 3]);
  });

  it('counts distinct compound and canonical-site combinations across matched observations', () => {
    expect.hasAssertions();
    const index = indexObservationCompounds([1, 1, 2].map((site, i) => ({ id: i, cmpd: 8, canon_site_conf: site })));
    expect(compoundCount([0, 0, 1, 2, 99], index)).toBe(2);
  });
});
