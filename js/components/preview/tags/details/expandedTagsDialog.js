import React, { useLayoutEffect, useRef, useState } from 'react';
import { IconButton, Popper, Typography } from '@mui/material';
import { Check, Close } from '@mui/icons-material';
import { makeStyles, useTheme } from '../../../../ui/styles';
import { getFontColorByBackgroundColor } from '../../../../utils/colors';
import { Panel } from '../../../common/Surfaces/Panel';
import RichTooltip from '../../../tooltip/RichTooltip';

const modifiers = [
  { name: 'flip', enabled: false },
  { name: 'preventOverflow', options: { padding: 8 } }
];

const useStyles = makeStyles(theme => ({
  popper: {
    zIndex: theme.zIndex.modal - 1,
    width: 'max-content',
    maxWidth: 'calc(100vw - 16px)'
  },
  panel: {
    boxShadow: theme.shadows[6],
    '&:focus': { outline: 'none' }
  },
  columns: {
    display: 'flex',
    gap: 6,
    overflowX: 'auto',
    overscrollBehavior: 'contain',
    alignItems: 'flex-start'
  },
  column: {
    flex: '1 0 154px',
    width: 184,
    maxWidth: 184,
    minWidth: 0,
    '&:first-child': { flex: '0 0 104px', width: 104 }
  },
  heading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    overflowWrap: 'anywhere',
    padding: '2px 6px',
    minHeight: 26,
    margin: '0 2px 2px',
    backgroundColor: 'var(--category-colour)',
    color: 'var(--heading-text)',
    border: '1px solid rgba(0,0,0,0.65)',
    borderRadius: 16,
    fontSize: theme.typography.pxToRem(14),
    fontWeight: 500,
    lineHeight: 1.2
  },
  tags: {
    display: 'flex',
    flexDirection: 'column',
    padding: 2,
    gap: 4,
    maxHeight: 'min(55vh, 500px)',
    overflowY: 'auto',
    overscrollBehavior: 'contain'
  },
  tag: {
    position: 'relative',
    flexShrink: 0,
    width: '100%',
    minHeight: 25,
    padding: '3px 8px',
    borderRadius: 15,
    border: '2px solid color-mix(in srgb, var(--category-colour), black 16%)',
    background: theme.palette.background.paper,
    color: theme.palette.text.primary,
    font: 'inherit',
    fontSize: theme.typography.pxToRem(13),
    lineHeight: 1.3,
    overflowWrap: 'anywhere',
    cursor: 'pointer',
    '&:hover': { background: 'color-mix(in srgb, var(--category-colour) 15%, white)' },
    '&:focus-visible': { outline: '2px solid ' + theme.palette.primary.main },
    '&[aria-pressed=true]': {
      paddingInline: 18,
      background: 'var(--category-colour)',
      color: 'var(--heading-text)',
      fontWeight: 600
    },
    '& svg': { position: 'absolute', top: '50%', left: 3, transform: 'translateY(-50%)', fontSize: 14 }
  },
  empty: { padding: 8, minWidth: 142 }
}));

function TagColumn({ label, colour, classes, children }) {
  return (
    <section
      className={classes.column}
      aria-label={label}
      style={{ '--category-colour': colour, '--heading-text': getFontColorByBackgroundColor(colour) }}
    >
      <h3 className={classes.heading}>{label}</h3>
      <div className={classes.tags}>{children}</div>
    </section>
  );
}

export default function ExpandedTagsDialog({
  id,
  anchorEl,
  placement,
  itemLabelPlural,
  groups,
  selectedIds,
  showAll,
  onShowAll,
  onTagClick,
  onNewTag,
  onClose,
  searching
}) {
  const classes = useStyles();
  const theme = useTheme();
  const popper = useRef(null);
  const [panel, setPanel] = useState(null);
  const title = 'Expanded tags · ' + itemLabelPlural[0].toUpperCase() + itemLabelPlural.slice(1);
  const visible = groups.filter(group => group.tags.length);

  useLayoutEffect(() => {
    if (!panel) return undefined;
    const update = () => {
      const bounds = anchorEl.getBoundingClientRect();
      const space = placement === 'left-start' ? bounds.left : window.innerWidth - bounds.right;
      panel.style.maxWidth = Math.max(0, space - 8) + 'px';
      popper.current?.update();
    };
    update();
    panel.focus({ preventScroll: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(anchorEl);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [panel, anchorEl, placement]);

  return (
    <Popper
      open
      role="presentation"
      anchorEl={anchorEl}
      placement={placement}
      popperRef={popper}
      modifiers={modifiers}
      className={classes.popper}
    >
      <Panel
        ref={setPanel}
        id={id}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
        hasHeader
        secondaryBackground
        className={classes.panel}
        style={{ height: 'auto' }}
        title={title}
        headerActions={[
          <IconButton color="inherit" aria-label="Close expanded tags" onClick={onClose}>
            <Close />
          </IconButton>
        ]}
      >
        <div className={classes.columns}>
          <TagColumn classes={classes} label="All data" colour={theme.palette.black}>
            <button type="button" className={classes.tag} aria-pressed={!!showAll} onClick={onShowAll}>
              {showAll && <Check />}All
            </button>
          </TagColumn>
          {visible.map(({ id, label, colour, tags, canCreate }) => (
            <TagColumn key={id} classes={classes} label={label} colour={colour}>
              {tags.map(tag => {
                const selected = selectedIds.has(tag.id);
                return (
                  <RichTooltip
                    key={tag.id}
                    absolutePath
                    path="fragalysis.components.tagView.name"
                    values={{ tagName: tag.tag }}
                  >
                    <button
                      type="button"
                      className={classes.tag}
                      aria-pressed={selected}
                      onClick={() => onTagClick(selected, tag)}
                    >
                      {selected && <Check />}
                      {tag.tag_prefix ? `${tag.tag_prefix} - ${tag.tag}` : tag.tag}
                    </button>
                  </RichTooltip>
                );
              })}
              {canCreate && onNewTag && (
                <button
                  type="button"
                  className={classes.tag}
                  aria-label={'New tag in ' + label}
                  onClick={() => onNewTag(id)}
                >
                  + New tag
                </button>
              )}
            </TagColumn>
          ))}
          {!visible.length && (
            <Typography role="status" className={classes.empty}>
              {searching ? 'No matching tags' : 'No tags'}
            </Typography>
          )}
        </div>
      </Panel>
    </Popper>
  );
}
