import React, { memo, useRef, useCallback, useState, useMemo, useContext, useId } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Switch, Typography, IconButton, GridLegacy as Grid, FormControlLabel, CircularProgress } from '@mui/material';
import { makeStyles } from '../../../../ui/styles';
import { Panel } from '../../../common/Surfaces/Panel';
import TagDetailRow from './tagDetailRow';
import TagGridRows from './tagGridRows';
import {
  compareTagsAsc,
  compareTagsDesc,
  getCategoriesToBeRemovedFromTagDetails,
  getEditNewTagCategories
} from '../utils/tagUtils';
import { categoryColour } from '../modal/tagGridDraft';
import { getFontColorByBackgroundColor } from '../../../../utils/colors';
import { defaultTagSelection, useTagClick } from './tagRowSelection';
import ExpandedTagsDialog from './expandedTagsDialog';
import { UnfoldMore, KeyboardArrowDown, KeyboardArrowUp, KeyboardArrowRight } from '@mui/icons-material';
import SearchField from '../../../common/Components/SearchField';
import { setPanelsExpanded } from '../../../../reducers/layout/actions';
import { withStyles } from '../../../../ui/styles';
import { blue } from '@mui/material/colors';
import { Button } from '../../../common/Inputs/Button';
import { LoadingContext } from '../../../loading';
import { EditTagsModal } from '../modal/editTagsModal';
import { DJANGO_CONTEXT } from '../../../../utils/djangoContext';
import RichTooltip from '../../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../../tooltip/TooltipPathContext';

export const heightOfBody = '172px';
export const defaultHeaderPadding = 15;

const useStyles = makeStyles(theme => ({
  body: {
    containerType: 'inline-size',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0
  },
  groups: {
    overflowY: 'auto',
    minHeight: 0,
    padding: '2px 3px 4px',
    scrollbarGutter: 'stable'
  },
  category: {
    '& + &': { marginTop: 4 }
  },
  categoryButton: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    width: '100%',
    minHeight: 24,
    padding: '1px 7px',
    border: '1px solid rgba(0,0,0,0.65)',
    borderRadius: 14,
    font: 'inherit',
    fontSize: theme.typography.pxToRem(14),
    fontWeight: 500,
    overflowWrap: 'anywhere',
    cursor: 'pointer',
    '&:hover': { boxShadow: 'inset 0 0 0 1px currentColor' },
    '&:focus-visible': { outline: '2px solid ' + theme.palette.primary.main, outlineOffset: 1 }
  },
  count: {
    justifySelf: 'end',
    fontSize: theme.typography.pxToRem(12),
    fontVariantNumeric: 'tabular-nums'
  },
  list: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 108px',
    gap: '3px 10px',
    alignItems: 'center',
    padding: '4px 6px 1px 10px'
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 112px), 1fr))',
    gap: 4,
    padding: '4px 6px 1px 10px'
  },
  tagActions: {
    gap: theme.spacing(0.5),
    '& button': {
      paddingInline: theme.spacing(0.25),
      letterSpacing: 'normal'
    }
  },
  editorActions: {
    display: 'flex',
    gap: theme.spacing(0.5)
  },
  sideLabel: {
    marginLeft: '0.3em',
    '@container (max-width: 448px)': { display: 'none' }
  },
  columnLabel: {
    display: 'flex',
    alignItems: 'center',
    paddingLeft: 4,
    minHeight: 25,
    '& button': { padding: 2 }
  },
  sortButton: {
    width: '0.75em',
    height: '0.75em'
  },
  search: {
    width: 116
  },
  columnTitle: {
    fontSize: theme.typography.pxToRem(13)
  },
  tagModeSwitch: {
    margin: 0,
    '& .MuiFormControlLabel-label': { fontSize: theme.typography.pxToRem(13) }
  },
  headerContainer: {
    display: 'flex',
    gap: theme.spacing(0.5),
    alignItems: 'center',
    height: theme.spacing(3)
  },
  contColButton: {
    minWidth: 'fit-content',
    paddingBottom: 1,
    paddingTop: 1,
    fontWeight: 'bold',
    fontSize: 9,
    borderRadius: 0,
    borderColor: theme.palette.primary.main,
    backgroundColor: theme.palette.primary.light,
    border: '1px solid',
    '&:hover': {
      backgroundColor: theme.palette.primary.light
      // color: theme.palette.primary.contrastText
    },
    '&:disabled': {
      borderRadius: 0,
      borderColor: '#FFFFFF'
    }
  },
  contColButtonSelected: {
    minWidth: 'fit-content',
    paddingBottom: 1,
    paddingTop: 1,
    fontWeight: 'bold',
    fontSize: 9,
    borderRadius: 0,
    backgroundColor: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
    '&:hover': {
      backgroundColor: theme.palette.primary.main
      // color: theme.palette.black
    }
  }
}));

const TagModeSwitch = withStyles({
  switchBase: {
    color: blue[300],
    '&$checked': {
      color: blue[500]
    },
    '&$checked + $track': {
      backgroundColor: blue[500]
    }
  },
  checked: {},
  track: {}
})(Switch);

const categoryLabels = {
  CanonSites: 'Site',
  Crystalforms: 'Crystal form',
  Quatassemblies: 'Quaternary assembly',
  DataTypes: 'Data type'
};

function TagGroup({ group, search, selectedIds, grid, classes, children }) {
  const [expanded, setExpanded] = useState(false);
  const [collapsedSearch, setCollapsedSearch] = useState(null);
  const id = useId();
  const { label, colour, tags } = group;
  if (!tags.length) return null;

  // Searching temporarily reveals matches without changing the user's normal expansion choices.
  const open = search ? collapsedSearch !== search : expanded;
  const toggle = () => (search ? setCollapsedSearch(open ? search : null) : setExpanded(!expanded));
  const selected = tags.filter(tag => selectedIds.has(tag.id)).length;

  return (
    <div className={classes.category}>
      <button
        type="button"
        className={classes.categoryButton}
        style={{ backgroundColor: colour, color: getFontColorByBackgroundColor(colour) }}
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        aria-describedby={id + '-count'}
        onClick={toggle}
      >
        {open ? <KeyboardArrowDown fontSize="small" /> : <KeyboardArrowRight fontSize="small" />}
        {label}
        <span className={classes.count} aria-hidden="true">
          {selected ? selected + ' / ' : ''}
          {tags.length}
        </span>
      </button>
      <span id={id + '-count'} hidden>
        {selected} of {tags.length} selected
      </span>
      <div id={id} hidden={!open}>
        {open && <div className={grid ? classes.grid : classes.list}>{tags.map(children)}</div>}
      </div>
    </div>
  );
}

const TagDetails = memo(
  ({
    expandHandler = null,
    preTagList,
    selection = defaultTagSelection,
    expandedPlacement = 'right-start',
    panelLayoutItemName,
    TagDetailRowComponent = TagDetailRow,
    itemLabelPlural = 'hits',
    TagGridRowsComponent = TagGridRows,
    tagFilteringMode,
    displayAllMolecules,
    displayUntaggedMolecules,
    tagDetailView,
    searchResetKey,
    onTagFilteringModeChange = () => {},
    onDisplayAllMoleculesChange = () => {},
    onDisplayUntaggedMoleculesChange = () => {},
    onTagDetailViewChange = () => {},
    onSelectAllTags = () => {},
    onClearAllTags = () => {},
    metaCategory = null
  }) => {
    const classes = useStyles();
    const ref = useRef(null);
    const dispatch = useDispatch();
    const [sortDirection, setSortDirection] = useState(null);
    const { moleculesAndTagsAreLoading } = useContext(LoadingContext);
    const targetId = useSelector(state => state.apiReducers.target_on);
    const tagCategories = useSelector(state => state.apiReducers.categoryList);
    const selectedTags = useSelector(selection.selectTags);
    const handleTagClick = useTagClick(selection);
    const selectedIds = useMemo(() => new Set(selectedTags.map(tag => tag.id)), [selectedTags]);
    const [editor, setEditor] = useState(null);
    const [expansion, setExpansion] = useState(null);
    const expanded = !!expansion && expansion.targetId === targetId;
    const dialogId = useId();
    const [tagSearch, setTagSearch] = useState(null);
    const searchKey = `${targetId}-${searchResetKey}`;
    const search = tagSearch?.key === searchKey && tagSearch.value ? tagSearch : null;
    const setSearchString = useCallback(value => setTagSearch({ key: searchKey, value }), [searchKey]);

    const tagList = useMemo(() => {
      const excluded = new Set(getCategoriesToBeRemovedFromTagDetails(tagCategories).map(category => category.id));
      return preTagList
        .filter(tag => tag.hidden !== true && !tag.additional_info?.downloadName && !excluded.has(tag.category))
        .sort(sortDirection === 'desc' ? compareTagsDesc : compareTagsAsc);
    }, [preTagList, tagCategories, sortDirection]);
    const allTagsAreSelected = tagList.length > 0 && tagList.every(tag => selectedIds.has(tag.id));

    const groups = useMemo(() => {
      const categories = new Map(tagCategories.map(category => [category.id, category]));
      const editable = new Set(getEditNewTagCategories(tagCategories).map(category => category.id));
      const byId = new Map();
      const query = search?.value.toLowerCase();
      for (const tag of tagList) {
        if (!byId.has(tag.category)) {
          const category = categories.get(tag.category);
          const label = categoryLabels[category?.category] || category?.category || 'Uncategorised';
          byId.set(tag.category, {
            id: tag.category,
            label,
            colour: categoryColour(category),
            canCreate: editable.has(tag.category),
            tags: []
          });
        }
        if (!query || tag.tag.toLowerCase().includes(query)) byId.get(tag.category).tags.push(tag);
      }
      return [...byId.values()];
    }, [tagCategories, tagList, search]);

    const moleculesToEditIds = useSelector(state => state.selectionReducers.moleculesToEdit);
    const allMolecules = useSelector(state => state.apiReducers.all_mol_lists);
    const moleculesToEdit = useMemo(() => {
      if (!moleculesToEditIds?.length || (moleculesToEditIds.length === 1 && moleculesToEditIds[0] === null)) {
        return [];
      }
      const byId = new Map();
      allMolecules.forEach(molecule => {
        if (!Number.isNaN(molecule.id) && !byId.has(molecule.id)) byId.set(molecule.id, molecule);
      });
      return moleculesToEditIds.map(id => byId.get(id));
    }, [allMolecules, moleculesToEditIds]);

    const handleHeaderSort = () => {
      setSortDirection(current => (current === 'desc' ? 'asc' : current === 'asc' ? null : 'desc'));
    };

    const filteringModeSwitched = () => {
      onTagFilteringModeChange(!tagFilteringMode);
    };

    const viewModeSwitched = () => {
      onTagDetailViewChange(!tagDetailView);
    };

    const handleAllMoleculesButton = () => {
      onDisplayUntaggedMoleculesChange(false);
      onDisplayAllMoleculesChange(!displayAllMolecules);
    };

    const handleShowUntaggedMoleculesButton = () => {
      onDisplayAllMoleculesChange(false);
      onClearAllTags();
      onDisplayUntaggedMoleculesChange(!displayUntaggedMolecules);
    };

    const handleSelectionButton = () => {
      onDisplayUntaggedMoleculesChange(false);
      if (allTagsAreSelected) onClearAllTags();
      else onSelectAllTags(tagList);
    };

    const closeExpansion = () => {
      setExpansion(null);
      expansion?.trigger.focus();
    };

    return (
      <Panel
        ref={ref}
        hasHeader
        hasExpansion
        defaultExpanded
        title="Tag Details"
        onExpandChange={useCallback(
          expanded => {
            if (!expanded) setExpansion(null);
            dispatch(setPanelsExpanded(panelLayoutItemName, expanded));
            expandHandler && expandHandler(expanded);
          },
          [dispatch, expandHandler, panelLayoutItemName]
        )}
        headerActions={[
          <div className={classes.headerContainer}>
            <RichTooltip path={tagFilteringMode ? 'mode.intersection' : 'mode.union'}>
              <FormControlLabel
                className={classes.tagModeSwitch}
                control={
                  <TagModeSwitch
                    checked={tagFilteringMode}
                    onChange={filteringModeSwitched}
                    name="tag-filtering-mode"
                    size="small"
                  />
                }
                label={tagFilteringMode ? 'Intersection' : 'Union'}
              />
            </RichTooltip>
            <RichTooltip path={tagDetailView ? 'view.list' : 'view.grid'}>
              <FormControlLabel
                className={classes.tagModeSwitch}
                control={
                  <TagModeSwitch
                    checked={tagDetailView}
                    onChange={viewModeSwitched}
                    name="tag-filtering-mode"
                    size="small"
                  />
                }
                label={tagDetailView ? 'Grid' : 'List'}
              />
            </RichTooltip>
            <SearchField
              className={classes.search}
              id={panelLayoutItemName + '-search'}
              onChange={setSearchString}
              resetKey={searchKey}
            />
          </div>
        ]}
      >
        <div className={classes.body}>
          <Grid container justifyContent="center" alignItems="center" className={classes.tagActions}>
            <Grid item>
              <Button
                onClick={() => handleShowUntaggedMoleculesButton()}
                disabled={false}
                color="inherit"
                variant="text"
                size="small"
                data-id="showUntaggedHitsButton"
                aria-label={'Show untagged ' + itemLabelPlural}
                aria-pressed={Boolean(displayUntaggedMolecules)}
                className={displayUntaggedMolecules ? classes.contColButtonSelected : classes.contColButton}
              >
                Show untagged <span className={classes.sideLabel}>{itemLabelPlural}</span>
              </Button>
            </Grid>
            <Grid item>
              <Button
                onClick={() => handleAllMoleculesButton()}
                disabled={false}
                color="inherit"
                variant="text"
                size="small"
                data-id="showAllHitsButton"
                aria-label={'Show all ' + itemLabelPlural}
                aria-pressed={Boolean(displayAllMolecules)}
                className={displayAllMolecules ? classes.contColButtonSelected : classes.contColButton}
              >
                Show all <span className={classes.sideLabel}>{itemLabelPlural}</span>
              </Button>
            </Grid>
            <Grid item>
              <Button
                onClick={handleSelectionButton}
                disabled={false}
                color="inherit"
                variant="text"
                size="small"
                data-id="tagSelectionButton"
                aria-pressed={allTagsAreSelected}
                className={!allTagsAreSelected ? classes.contColButton : classes.contColButtonSelected}
              >
                Select all tags
              </Button>
            </Grid>
            <Grid item className={classes.editorActions}>
              {DJANGO_CONTEXT.pk && (
                <Button
                  onClick={() => setEditor({})}
                  color="inherit"
                  variant="text"
                  size="small"
                  data-id="editTagsButton"
                  className={classes.contColButton}
                >
                  Edit tags
                </Button>
              )}
              <Button
                onClick={event =>
                  setExpansion(expanded ? null : { anchorEl: ref.current, trigger: event.currentTarget, targetId })
                }
                color="inherit"
                variant="text"
                size="small"
                aria-haspopup="dialog"
                aria-controls={expanded ? dialogId : undefined}
                aria-expanded={expanded}
                className={expanded ? classes.contColButtonSelected : classes.contColButton}
              >
                {expanded ? 'Collapse tags' : 'Expand tags'}
              </Button>
            </Grid>
            {DJANGO_CONTEXT.pk && (
              <TooltipPathProvider path="editModal">
                <EditTagsModal
                  open={!!editor}
                  setOpenDialog={() => setEditor(null)}
                  metaCategory={metaCategory}
                  initialCategoryId={editor?.categoryId}
                />
              </TooltipPathProvider>
            )}
          </Grid>
          {expanded && (
            <ExpandedTagsDialog
              id={dialogId}
              anchorEl={expansion.anchorEl}
              placement={expandedPlacement}
              itemLabelPlural={itemLabelPlural}
              groups={groups}
              selectedIds={selectedIds}
              showAll={displayAllMolecules}
              onShowAll={handleAllMoleculesButton}
              onTagClick={handleTagClick}
              onNewTag={DJANGO_CONTEXT.pk ? categoryId => setEditor({ categoryId }) : undefined}
              onClose={closeExpansion}
              searching={!!search}
            />
          )}
          <div className={classes.columnLabel}>
            <Typography className={classes.columnTitle} variant="subtitle1">
              Tag name
            </Typography>
            <IconButton size="small" aria-label="Sort by tag name" onClick={handleHeaderSort}>
              <RichTooltip path="sort" className={classes.sortButton}>
                {sortDirection === 'desc' ? (
                  <KeyboardArrowDown />
                ) : sortDirection === 'asc' ? (
                  <KeyboardArrowUp />
                ) : (
                  <UnfoldMore />
                )}
              </RichTooltip>
            </IconButton>
          </div>
          <div className={classes.groups}>
            {search && !moleculesAndTagsAreLoading && !groups.some(group => group.tags.length) && (
              <Typography role="status" variant="body2">
                No matching tags
              </Typography>
            )}
            {groups.map(group => (
              <TagGroup
                key={targetId + '-' + group.id}
                group={group}
                search={search}
                selectedIds={selectedIds}
                grid={tagDetailView}
                classes={classes}
              >
                {tag =>
                  tagDetailView ? (
                    <TagGridRowsComponent key={tag.id} tag={tag} />
                  ) : (
                    <TagDetailRowComponent
                      key={tag.id}
                      itemLabelPlural={itemLabelPlural}
                      tag={tag}
                      moleculesToEditIds={moleculesToEditIds}
                      moleculesToEdit={moleculesToEdit}
                    />
                  )
                }
              </TagGroup>
            ))}
            {moleculesAndTagsAreLoading && (
              <Grid container justifyContent="center">
                <CircularProgress />
              </Grid>
            )}
          </div>
        </div>
      </Panel>
    );
  }
);

export default TagDetails;
