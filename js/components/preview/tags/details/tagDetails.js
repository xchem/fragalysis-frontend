import React, { memo, useRef, useEffect, useCallback, useState, useMemo, useContext } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Switch, Typography, IconButton, GridLegacy as Grid, FormControlLabel, CircularProgress } from '@mui/material';
import { makeStyles } from '../../../../ui/styles';
import { Panel } from '../../../common/Surfaces/Panel';
import TagDetailRow from './tagDetailRow';
import TagGridRows from './tagGridRows';
import {
  compareTagsAsc,
  compareTagsDesc,
  compareTagsByCategoryAsc,
  compareTagsByCategoryDesc,
  compareTagsByCreatorAsc,
  compareTagsByCreatorDesc,
  compareTagsByDateAsc,
  compareTagsByDateDesc,
  getCategoriesToBeRemovedFromTagDetails
} from '../utils/tagUtils';
import { UnfoldMore, KeyboardArrowDown, KeyboardArrowUp } from '@mui/icons-material';
import classNames from 'classnames';
import SearchField from '../../../common/Components/SearchField';
import { setPanelsExpanded } from '../../../../reducers/layout/actions';
import { withStyles } from '../../../../ui/styles';
import { blue } from '@mui/material/colors';
import { Button } from '../../../common/Inputs/Button';
import { LoadingContext } from '../../../loading';
import { EditTagsModal } from '../modal/editTagsModal';
import { DJANGO_CONTEXT } from '../../../../utils/djangoContext';
import { createUuid } from '../../../../utils/uuid';
import RichTooltip from '../../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../../tooltip/TooltipPathContext';

export const heightOfBody = '172px';
export const defaultHeaderPadding = 15;

const useStyles = makeStyles(theme => ({
  containerExpanded: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'auto',
    width: '100%',
    justifyContent: 'space-between',
    paddingTop: '5px'
  },
  tagActions: {
    gap: theme.spacing(0.5),
    '& button': {
      paddingInline: theme.spacing(0.25),
      letterSpacing: 'normal'
    }
  },
  tagListWrapper: {
    overflowY: 'auto',
    overflowX: 'hidden',
    height: '100%'
  },
  newTagRow: {
    maxHeight: '42px'
  },
  sortButton: {
    width: '0.75em',
    height: '0.75em'
  },
  container: {
    display: 'grid',
    gridTemplateColumns: '210px 65px 80px min-content 20px min-content auto',
    alignItems: 'center',
    gap: 1
  },
  columnLabel: {
    display: 'flex'
  },
  dateLabel: {
    gridColumn: '6'
  },
  search: {
    width: 140,
    paddingTop: '5px'
  },
  columnTitle: {
    fontSize: theme.typography.pxToRem(13)
  },
  columnTitleGrid: {
    fontSize: theme.typography.pxToRem(13),
    position: 'center'
  },
  tagModeSwitch: {
    width: 32, // Should be adjusted if a label for the switch changes
    // justify: 'flex-end',
    marginRight: '90px',
    marginLeft: '-10px'
  },
  headerContainer: {
    marginRight: '0px',
    paddingLeft: '0px',
    paddingRight: '0px',
    justifyContent: 'flex-end',
    minHeight: '100%',
    alignItems: 'center',
    flexWrap: 'nowrap'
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

const TagDetails = memo(
  ({
    expandHandler = null,
    preTagList,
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
    const elementRef = useRef(null);
    const dispatch = useDispatch();
    const [sortSwitch, setSortSwitch] = useState(0);

    const { moleculesAndTagsAreLoading } = useContext(LoadingContext);

    // Tag filtering state is now injected via props for side-specificity
    const tagCategories = useSelector(state => state.apiReducers.categoryList);
    const selectedTagList = useSelector(state => state.selectionReducers.selectedTagList);

    const [tagList, setTagList] = useState([]);
    const [selectAll, setSelectAll] = useState(true);
    const [showEditTagsModal, setShowEditTagsModal] = useState(false);
    const [tagSearch, setTagSearch] = useState({ key: searchResetKey, value: null });
    const searchString = tagSearch.key === searchResetKey ? tagSearch.value : null;
    const setSearchString = useCallback(value => setTagSearch({ key: searchResetKey, value }), [searchResetKey]);

    const [allTagsAreSelected, setAllTagsAreSelected] = useState(false);

    useEffect(() => {
      if (tagList.length === selectedTagList.length) {
        setAllTagsAreSelected(true);
      } else {
        setAllTagsAreSelected(false);
      }
    }, [tagList, selectedTagList]);

    const filteredTagList = useMemo(() => {
      if (searchString) {
        return tagList.filter(tag => tag.tag.toLowerCase().includes(searchString.toLowerCase()));
      }
      return tagList;
    }, [searchString, tagList]);

    useEffect(() => {
      const categoriesToRemove = getCategoriesToBeRemovedFromTagDetails(tagCategories);
      const newTagList = preTagList.filter(t => {
        if (t.hidden === true || t.additional_info?.downloadName || categoriesToRemove.some(c => c.id === t.category)) {
          return false;
        } else {
          return true;
        }
      });
      setTagList([...newTagList].sort(compareTagsAsc));
      return () => {
        setTagList([]);
      };
    }, [panelLayoutItemName, preTagList, tagCategories]);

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

    /*const moleculesToEditIds = useSelector(state => state.selectionReducers.moleculesToEdit);
  const [moleculesToEdit, setMoleculesToEdit] = useState([]);
  useEffect(() => {
    if (moleculesToEditIds && moleculesToEditIds.length > 0 && !(moleculesToEditIds.length === 1 && moleculesToEditIds[0] === null)) {
      setMoleculesToEdit(moleculesToEditIds.map(id => dispatch(getMoleculeForId(id))));
    } else {
      setMoleculesToEdit([]);
    }
    return () => { setMoleculesToEdit([]) };
  }, [moleculesToEditIds, dispatch]);*/

    const offsetName = 10;
    const offsetCategory = 20;
    const offsetCreator = 30;
    const offsetDate = 40;
    const handleHeaderSort = useCallback(
      type => {
        switch (type) {
          case 'name':
            if (sortSwitch === offsetName + 1) {
              // change direction
              setTagList([...tagList].sort(compareTagsAsc));
              setSortSwitch(sortSwitch + 1);
            } else if (sortSwitch === offsetName + 2) {
              // reset sort
              setTagList([...tagList].sort(compareTagsAsc));
              setSortSwitch(0);
            } else {
              // start sorting
              setTagList([...tagList].sort(compareTagsDesc));
              setSortSwitch(offsetName + 1);
            }
            break;
          case 'category':
            if (sortSwitch === offsetCategory + 1) {
              // change direction
              setTagList([...tagList].sort(compareTagsByCategoryAsc));
              setSortSwitch(sortSwitch + 1);
            } else if (sortSwitch === offsetCategory + 2) {
              // reset sort
              setTagList([...tagList].sort(compareTagsAsc));
              setSortSwitch(0);
            } else {
              // start sorting
              setTagList([...tagList].sort(compareTagsByCategoryDesc));
              setSortSwitch(offsetCategory + 1);
            }
            break;
          case 'creator':
            if (sortSwitch === offsetCreator + 1) {
              // change direction
              setTagList([...tagList].sort(compareTagsByCreatorAsc));
              setSortSwitch(sortSwitch + 1);
            } else if (sortSwitch === offsetCreator + 2) {
              // reset sort
              setTagList([...tagList].sort(compareTagsAsc));
              setSortSwitch(0);
            } else {
              // start sorting
              setTagList([...tagList].sort(compareTagsByCreatorDesc));
              setSortSwitch(offsetCreator + 1);
            }
            break;
          case 'date':
            if (sortSwitch === offsetDate + 1) {
              // change direction
              setTagList([...tagList].sort(compareTagsByDateAsc));
              setSortSwitch(sortSwitch + 1);
            } else if (sortSwitch === offsetDate + 2) {
              // reset sort
              setTagList([...tagList].sort(compareTagsAsc));
              setSortSwitch(0);
            } else {
              // start sorting
              setTagList([...tagList].sort(compareTagsByDateDesc));
              setSortSwitch(offsetDate + 1);
            }
            break;
          default:
            // tagList = tagList.sort(compareTagsAsc);
            break;
        }
      },
      [sortSwitch, tagList]
    );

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
      setSelectAll(true);
      onClearAllTags();
      onDisplayUntaggedMoleculesChange(!displayUntaggedMolecules);
    };

    const handleSelectionButton = tagsToSelect => {
      onDisplayUntaggedMoleculesChange(false);
      if (selectAll) {
        onSelectAllTags(tagsToSelect);
      } else {
        onClearAllTags();
      }
      setSelectAll(!selectAll);
    };

    const handleEditTagsButton = () => {
      setShowEditTagsModal(!showEditTagsModal);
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
            dispatch(setPanelsExpanded(panelLayoutItemName, expanded));
            expandHandler && expandHandler(expanded);
          },
          [dispatch, expandHandler, panelLayoutItemName]
        )}
        headerActions={[
          <Grid container className={classes.headerContainer}>
            <Grid item xs={4}>
              <RichTooltip path={tagFilteringMode ? 'mode.intersection' : 'mode.union'}>
                <FormControlLabel
                  className={classes.tagModeSwitch}
                  classes={{ label: classes.tagLabel }}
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
            </Grid>
            <Grid item xs={4}>
              <RichTooltip path={tagDetailView ? 'view.list' : 'view.grid'}>
                <FormControlLabel
                  className={classes.tagModeSwitch}
                  classes={{ label: classes.tagLabel }}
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
            </Grid>
            <Grid item xs={4}>
              <SearchField
                className={classes.search}
                id="search-tag-details"
                onChange={setSearchString}
                resetKey={searchResetKey}
              />
            </Grid>
            <Grid item xs={4}></Grid>
          </Grid>
        ]}
      >
        <div>
          <Grid container justifyContent="center" alignItems="center" className={classes.tagActions}>
            <Grid item>
              <Button
                onClick={() => handleShowUntaggedMoleculesButton()}
                disabled={false}
                color="inherit"
                variant="text"
                size="small"
                data-id="showUntaggedHitsButton"
                aria-pressed={Boolean(displayUntaggedMolecules)}
                className={displayUntaggedMolecules ? classes.contColButtonSelected : classes.contColButton}
              >
                Show untagged {itemLabelPlural}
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
                aria-pressed={Boolean(displayAllMolecules)}
                className={displayAllMolecules ? classes.contColButtonSelected : classes.contColButton}
              >
                Show all {itemLabelPlural}
              </Button>
            </Grid>
            <Grid item>
              <Button
                onClick={() => handleSelectionButton(tagList)}
                disabled={false}
                color="inherit"
                variant="text"
                size="small"
                data-id="tagSelectionButton"
                className={!allTagsAreSelected ? classes.contColButton : classes.contColButtonSelected}
              >
                Select all tags
              </Button>
            </Grid>
            {DJANGO_CONTEXT.pk && [
              <Grid key={createUuid()} item>
                <Button
                  onClick={() => handleEditTagsButton()}
                  disabled={false}
                  color="inherit"
                  variant="text"
                  size="small"
                  data-id="editTagsButton"
                  className={classes.contColButton}
                >
                  Edit tags
                </Button>
              </Grid>,
              <TooltipPathProvider path="editModal">
                <EditTagsModal
                  key={createUuid()}
                  open={showEditTagsModal}
                  setOpenDialog={setShowEditTagsModal}
                  anchorEl={ref?.current}
                  metaCategory={metaCategory}
                />
              </TooltipPathProvider>
            ]}
          </Grid>
        </div>
        <div ref={elementRef} className={classes.containerExpanded} style={{ height: tagDetailView ? '89%' : '93%' }}>
          {tagDetailView ? (
            <>
              <div className={classes.container} id="tagName">
                {/* START grid view */}
                {/* tag name */}
                <div className={classes.columnLabel}>
                  <Typography className={classes.columnTitleGrid} variant="inherit">
                    Tag name
                  </Typography>
                  <IconButton size="small" onClick={() => handleHeaderSort('name')}>
                    <RichTooltip path="sort" className={classes.sortButton}>
                      {[1, 2].includes(sortSwitch - offsetName) ? (
                        sortSwitch % offsetName < 2 ? (
                          <KeyboardArrowDown />
                        ) : (
                          <KeyboardArrowUp />
                        )
                      ) : (
                        <UnfoldMore />
                      )}
                    </RichTooltip>
                  </IconButton>
                </div>
              </div>

              <Grid container spacing={0} style={{ marginBottom: 'auto' }}>
                {filteredTagList &&
                  filteredTagList.map((tag, idx) => {
                    return (
                      <Grid
                        item
                        key={idx}
                        style={{
                          verticalAlign: 'bottom',
                          display: 'contents',
                          justifyContent: 'center',
                          height: '100%',
                          alignItems: 'center'
                        }}
                      >
                        <TagGridRowsComponent
                          tag={tag}
                          moleculesToEditIds={moleculesToEditIds}
                          moleculesToEdit={moleculesToEdit}
                          key={tag.id}
                        />
                      </Grid>
                    );
                  })}
                {moleculesAndTagsAreLoading && (
                  <Grid container direction="row" justifyContent="center">
                    <Grid item>
                      <CircularProgress />
                    </Grid>
                  </Grid>
                )}
              </Grid>
            </>
          ) : (
            <div className={classes.container} id="tagName">
              {/* tag name */}
              <div className={classes.columnLabel}>
                <Typography className={classes.columnTitle} variant="subtitle1">
                  Tag name
                </Typography>
                <IconButton size="small" onClick={() => handleHeaderSort('name')}>
                  <RichTooltip path="sort" className={classes.sortButton}>
                    {[1, 2].includes(sortSwitch - offsetName) ? (
                      sortSwitch % offsetName < 2 ? (
                        <KeyboardArrowDown />
                      ) : (
                        <KeyboardArrowUp />
                      )
                    ) : (
                      <UnfoldMore />
                    )}
                  </RichTooltip>
                </IconButton>
              </div>

              {/* category */}
              <div className={classNames(classes.columnLabel, classes.categoryLabel)}>
                <Typography className={classes.columnTitle} variant="subtitle1">
                  Category
                </Typography>
                <IconButton size="small" onClick={() => handleHeaderSort('category')}>
                  <RichTooltip path="sort" className={classes.sortButton}>
                    {[1, 2].includes(sortSwitch - offsetCategory) ? (
                      sortSwitch % offsetCategory < 2 ? (
                        <KeyboardArrowDown />
                      ) : (
                        <KeyboardArrowUp />
                      )
                    ) : (
                      <UnfoldMore />
                    )}
                  </RichTooltip>
                </IconButton>
              </div>

              {/* creator */}
              <div className={classNames(classes.columnLabel, classes.creatorLabel)}>
                <Typography className={classes.columnTitle} variant="subtitle1">
                  Creator
                </Typography>
                <IconButton size="small" onClick={() => handleHeaderSort('creator')}>
                  <RichTooltip path="sort" className={classes.sortButton}>
                    {[1, 2].includes(sortSwitch - offsetCreator) ? (
                      sortSwitch % offsetCreator < 2 ? (
                        <KeyboardArrowDown />
                      ) : (
                        <KeyboardArrowUp />
                      )
                    ) : (
                      <UnfoldMore />
                    )}
                  </RichTooltip>
                </IconButton>
              </div>

              {/* date */}
              <div className={classNames(classes.columnLabel, classes.dateLabel)}>
                <Typography className={classes.columnTitle} variant="subtitle1">
                  Date
                </Typography>
                <IconButton size="small" onClick={() => handleHeaderSort('date')}>
                  <RichTooltip path="sort" className={classes.sortButton}>
                    {[1, 2].includes(sortSwitch - offsetDate) ? (
                      sortSwitch % offsetDate < 2 ? (
                        <KeyboardArrowDown />
                      ) : (
                        <KeyboardArrowUp />
                      )
                    ) : (
                      <UnfoldMore />
                    )}
                  </RichTooltip>
                </IconButton>
              </div>
              <div></div>

              {filteredTagList &&
                filteredTagList.map((tag, idx) => {
                  return (
                    <TagDetailRowComponent
                      itemLabelPlural={itemLabelPlural}
                      tag={tag}
                      moleculesToEditIds={moleculesToEditIds}
                      moleculesToEdit={moleculesToEdit}
                      key={tag.id}
                    />
                  );
                })}
              {moleculesAndTagsAreLoading && (
                <Grid container direction="row" justifyContent="center" style={{ gridColumn: '1 / -1' }}>
                  <Grid item>
                    <CircularProgress />
                  </Grid>
                </Grid>
              )}
            </div>
          )}
        </div>
        {/* <div style={{ paddingBottom: resizableLayout === true ? '17px' : '0px' }}>
        <NewTagDetailRow moleculesToEditIds={moleculesToEditIds} moleculesToEdit={moleculesToEdit} />
      </div> */}
      </Panel>
    );
  }
);

export default TagDetails;
