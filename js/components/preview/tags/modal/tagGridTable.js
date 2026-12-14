import React, { memo, useMemo, useRef, useState } from 'react';
import { IconButton, Popover } from '@mui/material';
import { Add, Remove, Undo } from '@mui/icons-material';
import { SketchPicker } from 'react-color';
import { makeStyles } from '../../../../ui/styles';
import RichTooltip from '../../../tooltip/RichTooltip';
import { compareTagsByCategoryAndNameAsc, TAG_META_CATEGORIES } from '../utils/tagUtils';
import { categoryColour, compoundCount, ENTRY_KEY } from './tagGridDraft';

const columns = [
  ['tag', 'Display name', 225],
  ['category', 'Category', 132],
  ['tag_prefix', 'Tag prefix', 88],
  ['upload_name', 'Upload name', 175],
  ['colour', 'Colour', 76],
  ['hidden', 'Hidden', 70],
  ['meta_category', 'Side', 95],
  ['compounds', '# Compounds', 110],
  ['observations', '# Observations', 120]
];
const initialWidths = Object.fromEntries(columns.map(([key, , width]) => [key, width]));
const actionWidth = 66;
const minWidth = 56;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const sideName = side => (side === TAG_META_CATEGORIES.RHS ? 'Designs' : 'Hits');
// Django copies the display name on creation. Once saved, use the server's value even after a rename.
const displayedUploadName = tag => (tag.id == null ? tag.tag : tag.upload_name ?? '');

const useStyles = makeStyles(theme => ({
  scroll: { overflow: 'auto', minHeight: 0 },
  table: {
    tableLayout: 'fixed',
    borderSpacing: 0,
    minWidth: '100%',
    fontFamily: theme.typography.fontFamily,
    fontSize: theme.typography.pxToRem(13),
    '& th, & td': {
      boxSizing: 'border-box',
      padding: '4px 7px',
      textAlign: 'left',
      overflow: 'hidden',
      borderBottom: '1px solid ' + theme.palette.divider
    },
    '& th': {
      position: 'sticky',
      top: 0,
      zIndex: 2,
      background: theme.palette.background.paper,
      whiteSpace: 'nowrap',
      height: 36
    },
    '& td': { textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    '& input, & select, & button': { font: 'inherit' },
    '& input:not([type]), & select': {
      width: '100%',
      boxSizing: 'border-box',
      background: 'transparent',
      color: 'inherit',
      border: '1px solid transparent',
      borderRadius: 3,
      padding: '4px 3px'
    },
    '& input:not([type]):hover, & select:hover': { borderColor: theme.palette.divider },
    '& input[aria-invalid=true], & select[aria-invalid=true]': { borderColor: theme.palette.error.main },
    '& tfoot td': {
      position: 'sticky',
      bottom: 0,
      zIndex: 1,
      background: theme.palette.background.paper,
      borderTop: '2px solid ' + theme.palette.divider
    },
    '& tbody tr:nth-of-type(even)': { background: '#E8EDF2' },
    '& tbody tr:hover, & tbody tr:focus-within': { background: '#D7E2ED' },
    '& [data-delete]': { opacity: 0 },
    '& tr:hover [data-delete], & tr:focus-within [data-delete]': { opacity: 1 },
    '@media (hover: none)': { '& [data-delete]': { opacity: 1 } }
  },
  sort: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    border: 0,
    color: 'inherit',
    background: 'transparent',
    padding: '3px 4px 3px 0',
    width: '100%',
    '& [data-idle]': { opacity: 0.45 },
    '&:hover [data-idle], &:focus-visible [data-idle]': { opacity: 1 }
  },
  resize: {
    position: 'absolute',
    right: 0,
    top: 4,
    bottom: 4,
    width: 8,
    cursor: 'col-resize',
    touchAction: 'none',
    userSelect: 'none',
    borderRight: '1px solid ' + theme.palette.divider
  },
  removed: { color: theme.palette.text.disabled, '& input:not([type])': { textDecoration: 'line-through' } },
  swatch: {
    width: 36,
    maxWidth: '100%',
    height: 20,
    verticalAlign: 'middle',
    cursor: 'pointer',
    borderRadius: 3,
    border: '1px solid ' + theme.palette.divider
  },
  error: { display: 'block', color: theme.palette.error.main, whiteSpace: 'normal', fontSize: '0.9em' }
}));

function Header({ column: [key, title], width, sort, onSort, onResize, classes }) {
  const drag = useRef(null);
  const direction = sort.key === key ? (sort.ascending ? 'ascending' : 'descending') : 'none';
  return (
    <th scope="col" aria-sort={direction}>
      <button className={classes.sort} onClick={() => onSort(key)} aria-label={'Sort by ' + title}>
        {title}
        <span aria-hidden="true" data-idle={direction === 'none' || undefined}>
          {direction === 'none' ? ' ↕' : sort.ascending ? ' ↑' : ' ↓'}
        </span>
      </button>
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label={'Resize ' + title}
        tabIndex={0}
        aria-valuenow={width}
        aria-valuemin={minWidth}
        className={classes.resize}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.preventDefault();
          drag.current = { x: event.clientX, width };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          if (drag.current) onResize(key, drag.current.width + event.clientX - drag.current.x);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            onResize(key, width + (event.key === 'ArrowRight' ? 12 : -12));
          }
        }}
      />
    </th>
  );
}

const TagRow = memo(function TagRow({
  row,
  entryIds,
  categories,
  categoriesById,
  compoundsByObservation,
  errors,
  busy,
  locked,
  edit,
  toggleDelete,
  add,
  setFocusedCell,
  classes
}) {
  const tag = { ...row.base, ...row.changes };
  const [colourAnchor, setColourAnchor] = useState(null);
  const entry = row.key === ENTRY_KEY;
  const ids = entry ? entryIds : tag.site_observations;
  const disabled = busy || !!row.deleted || locked;
  const restricted = row.base.id != null && !categories.some(c => c.id === row.base.category);
  const change = changes => edit(row, changes);
  const name = tag.tag || 'new tag';
  const uploadName = displayedUploadName(tag);
  return (
    <tr aria-label={entry ? 'New tag' : name} className={row.deleted ? classes.removed : undefined}>
      <td>
        <input
          aria-label="Display name"
          aria-invalid={!!errors?.tag}
          value={tag.tag}
          placeholder={entry ? 'New tag name' : undefined}
          disabled={disabled}
          onFocus={() => setFocusedCell({ key: row.key, field: 'tag', value: tag.tag })}
          onBlur={() => setFocusedCell(null)}
          onChange={event => change({ tag: event.target.value })}
        />
        {errors?.tag && <span className={classes.error}>{errors.tag}</span>}
        {errors?.request && (
          <span role="alert" className={classes.error}>
            {errors.request}
          </span>
        )}
      </td>
      <td>
        {restricted ? (
          categoriesById.get(tag.category)?.category || 'Unknown'
        ) : (
          <select
            aria-label="Category"
            aria-invalid={!!errors?.category}
            value={tag.category}
            disabled={disabled}
            onChange={event => {
              const category = categories.find(c => String(c.id) === event.target.value);
              change({ category: category.id, colour: categoryColour(category) });
            }}
          >
            {!categories.some(c => c.id === tag.category) && <option value={tag.category}>Choose category</option>}
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.category}
              </option>
            ))}
          </select>
        )}
        {errors?.category && <span className={classes.error}>{errors.category}</span>}
      </td>
      <td title={tag.tag_prefix}>{tag.tag_prefix}</td>
      <td>
        <RichTooltip path="uploadName" values={{ uploadName }}>
          <span>{uploadName}</span>
        </RichTooltip>
      </td>
      <td>
        <button
          aria-label="Colour"
          aria-haspopup="dialog"
          className={classes.swatch}
          style={{ backgroundColor: tag.colour }}
          title={tag.colour}
          disabled={disabled}
          onClick={event => {
            setFocusedCell({ key: row.key, field: 'colour', value: tag.colour });
            setColourAnchor(event.currentTarget);
          }}
        />
        {colourAnchor && (
          <Popover
            open
            anchorEl={colourAnchor}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
            slotProps={{ paper: { role: 'dialog', 'aria-label': 'Choose tag colour' } }}
            onClose={() => {
              setColourAnchor(null);
              setFocusedCell(null);
            }}
          >
            <SketchPicker disableAlpha color={tag.colour} onChange={colour => change({ colour: colour.hex })} />
          </Popover>
        )}
      </td>
      <td>
        <input
          aria-label="Hidden"
          type="checkbox"
          checked={tag.hidden}
          disabled={disabled}
          onChange={event => change({ hidden: event.target.checked })}
        />
      </td>
      <td>
        <select
          aria-label="Side"
          value={tag.meta_category}
          disabled={disabled}
          onChange={event => change({ meta_category: event.target.value })}
        >
          <option value="lhs">Hits</option>
          <option value="rhs">Designs</option>
        </select>
      </td>
      <td>{compoundCount(ids, compoundsByObservation)}</td>
      <td>{ids?.length || 0}</td>
      <td>
        {entry ? (
          <IconButton size="small" aria-label="Add tag" onClick={add} disabled={busy}>
            <Add />
          </IconButton>
        ) : (
          !restricted && (
            <IconButton
              size="small"
              data-delete={row.deleted ? undefined : true}
              aria-label={(row.deleted ? 'Undo deletion of ' : 'Remove ') + name}
              title={row.deleted ? 'Undo deletion' : 'Remove tag'}
              disabled={busy || locked}
              onClick={() => toggleDelete(row)}
            >
              {row.deleted ? <Undo /> : <Remove />}
            </IconButton>
          )
        )}
      </td>
    </tr>
  );
});

export function TagGridTable({
  rows,
  entry,
  entryIds,
  categories,
  categoriesById,
  compoundsByObservation,
  errors,
  busy,
  checkpoints,
  edit,
  toggleDelete,
  add
}) {
  const classes = useStyles();
  const [sort, setSort] = useState({ key: null, ascending: true });
  const [widths, setWidths] = useState(initialWidths);
  const [focusedCell, setFocusedCell] = useState(null);
  const ordered = useMemo(() => {
    const values = rows.map(row => {
      const tag = { ...row.base, ...row.changes };
      if (focusedCell?.key === row.key) tag[focusedCell.field] = focusedCell.value;
      let value = tag[sort.key];
      if (sort.key === 'category') value = categoriesById.get(tag.category)?.category;
      if (sort.key === 'upload_name') value = displayedUploadName(tag);
      if (sort.key === 'meta_category') value = sideName(tag.meta_category);
      if (sort.key === 'compounds') value = compoundCount(tag.site_observations, compoundsByObservation);
      if (sort.key === 'observations') value = tag.site_observations?.length || 0;
      return { row, tag, value };
    });
    return values
      .sort((a, b) => {
        if (!sort.key) return compareTagsByCategoryAndNameAsc(a.tag, b.tag);
        const cmp = typeof a.value === 'number' ? a.value - b.value : collator.compare(a.value ?? '', b.value ?? '');
        return sort.ascending ? cmp : -cmp;
      })
      .map(item => item.row);
  }, [rows, sort, categoriesById, compoundsByObservation, focusedCell]);

  const rowProps = {
    categories,
    categoriesById,
    compoundsByObservation,
    busy,
    edit,
    toggleDelete,
    classes,
    setFocusedCell
  };
  const tableWidth = actionWidth + Object.values(widths).reduce((sum, width) => sum + width, 0);
  return (
    <div className={classes.scroll}>
      <table className={classes.table} style={{ width: tableWidth }} aria-label="Tags">
        <colgroup>
          {columns.map(([key]) => (
            <col key={key} style={{ width: widths[key] }} />
          ))}
          <col style={{ width: actionWidth }} />
        </colgroup>
        <thead>
          <tr>
            {columns.map(column => (
              <Header
                key={column[0]}
                column={column}
                width={widths[column[0]]}
                classes={classes}
                sort={sort}
                onSort={key => setSort(prev => ({ key, ascending: key !== prev.key || !prev.ascending }))}
                onResize={(key, width) => setWidths(prev => ({ ...prev, [key]: Math.max(minWidth, width) }))}
              />
            ))}
            <th scope="col" aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {ordered.map(row => (
            <TagRow
              key={row.key}
              {...rowProps}
              row={row}
              errors={errors[row.key]}
              locked={!!(checkpoints.get(row.key)?.pendingCreate || checkpoints.get(row.key)?.pendingPost)}
            />
          ))}
        </tbody>
        <tfoot>
          <TagRow {...rowProps} row={entry} entryIds={entryIds} errors={errors[ENTRY_KEY]} add={add} />
        </tfoot>
      </table>
    </div>
  );
}
