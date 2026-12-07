import { truncate } from 'lodash';
import { createSelector } from 'reselect';
import { CATEGORY_TYPE } from '../../../../constants/constants';
import { TAG_META_CATEGORIES, isTagVisibleOnSide } from '../../tags/utils/tagUtils';
import { selectRhsObservations } from '../utils/rhsObservations';

const getAllMolecules = state => state.apiReducers.all_mol_lists;
export const getAllSelectedTags = state => state.selectionReducers.selectedTagList;
export const getLHSSelectedTags = state => state.selectionReducers.lhs_selectedTagList;
export const getRHSSelectedTags = state => state.selectionReducers.rhs_selectedTagList;
const getTagFilteringMode = state => state.selectionReducers.tagFilteringMode;
const getNoTagsReceived = state => state.apiReducers.noTagsReceived;
const getTagList = state => state.apiReducers.tagList;
const getTagCategoryList = state => state.apiReducers.categoryList;
const getDisplayAllMolecules = state => state.selectionReducers.displayAllMolecules;
const getDisplayUntaggedMolecules = state => state.selectionReducers.displayUntaggedMolecules;
export const getLHSCompoundsList = state => state.apiReducers.lhs_compounds_list;
export const getRHSCompoundsList = state => state.apiReducers.rhs_compounds_list;

const getProteinList = state => state.selectionReducers.proteinList;
const getComplexList = state => state.selectionReducers.complexList;
const getFragmentDisplayList = state => state.selectionReducers.fragmentDisplayList;
const getSurfaceList = state => state.selectionReducers.surfaceList;
const getDensityList = state => state.selectionReducers.densityList;
const getVectorOnList = state => state.selectionReducers.vectorOnList;

const getIsCoordinateFilterApplied = state => state.selectionReducers.isCoordinateFilterApplied;
const getCoordinateFilterResults = state => state.selectionReducers.coordinateFilterResults;
const getLHSIsCoordinateFilterApplied = state =>
  state.selectionReducers.isCoordinateFilterAppliedLHS ?? state.selectionReducers.isCoordinateFilterApplied;
const getRHSIsCoordinateFilterApplied = state =>
  state.selectionReducers.isCoordinateFilterAppliedRHS ?? state.selectionReducers.isCoordinateFilterApplied;
const getLHSCoordinateFilterResults = state =>
  state.selectionReducers.coordinateFilterResultsLHS ?? state.selectionReducers.coordinateFilterResults;
const getRHSCoordinateFilterResults = state =>
  state.selectionReducers.coordinateFilterResultsRHS ?? state.selectionReducers.coordinateFilterResults;

export const selectJoinedMoleculeList = createSelector(
  getAllMolecules,
  getAllSelectedTags,
  getTagFilteringMode,
  getNoTagsReceived,
  getTagList,
  getTagCategoryList,
  getDisplayAllMolecules,
  getDisplayUntaggedMolecules,
  getIsCoordinateFilterApplied,
  getCoordinateFilterResults,
  (
    all_mol_lists,
    selectedTagList,
    filteringMode,
    noTagsReceived,
    tagList,
    categoryList,
    displayAllMolecules,
    displayUntaggedMolecules,
    isCoordinateFilterApplied,
    coordinateFilterResults
  ) => {
    let allMoleculesList = [];

    if (!displayUntaggedMolecules) {
      let inputMols = [];
      if (isCoordinateFilterApplied) {
        inputMols = all_mol_lists.filter(mol => coordinateFilterResults.includes(mol.id));
      } else {
        inputMols = [...all_mol_lists];
      }
      if (!noTagsReceived && !displayAllMolecules) {
        let tagListToUse = [];
        tagListToUse = selectedTagList;

        if (!filteringMode) {
          //inclusive mode - i.e. if molecule has at least one of the selected tags then molecule is displayed
          tagListToUse.forEach(tag => {
            let filteredMols = inputMols.filter(mol => {
              let foundTag = mol.tags_set.filter(t => t === tag.id);
              if (foundTag && foundTag.length > 0) {
                return true;
              } else {
                return false;
              }
            });
            filteredMols.forEach(mol => {
              let found = allMoleculesList.filter(addedMol => addedMol.id === mol.id);
              if (!found || found.length === 0) {
                allMoleculesList.push(mol);
              }
            });
          });
        } else {
          //exclusive mode - i.e. molecule has to have all selected tags attached to it
          inputMols.forEach(mol => {
            let foundAllTags = false;
            for (let i = 0; i < selectedTagList.length; i++) {
              let tag = selectedTagList[i];
              let foundTagId = mol.tags_set.find(tid => tid === tag.id);
              if (!foundTagId) {
                break;
              }
              if (i === selectedTagList.length - 1 && foundTagId) {
                foundAllTags = true;
              }
            }
            if (foundAllTags) {
              allMoleculesList.push(mol);
            }
          });
        }
      } else {
        if (all_mol_lists) {
          allMoleculesList = [...all_mol_lists];
        }
      }
    } else {
      if (all_mol_lists) {
        allMoleculesList = all_mol_lists.filter(mol => {
          const categories = [];
          Object.entries(CATEGORY_TYPE).forEach(([key, categName]) => {
            const categ = categoryList.find(c => c.category === categName);
            if (categ) {
              categories.push({ ...categ });
            }
          });

          let hasCuratorTags = false;
          categories.some(categ => {
            mol.tags_set.some(tagId => {
              const tag = tagList.find(t => t.id === tagId);
              if (!tag.hidden && tag?.category === categ.id) {
                hasCuratorTags = true;
                return true;
              }
            });
            return hasCuratorTags;
          });

          return !mol.tags_set || mol.tags_set.length === 0 || !hasCuratorTags;
        });
      }
    }

    allMoleculesList.sort((a, b) => {
      if (a.code < b.code) {
        return -1;
      }
      if (a.code > b.code) {
        return 1;
      }
      return 0;
    });
    return allMoleculesList;
  }
);

const getLHSTagFilteringMode = state => state.selectionReducers.lhs_tagFilteringMode;
const getRHSTagFilteringMode = state => state.selectionReducers.rhs_tagFilteringMode;
const getLHSDisplayAllMolecules = state => state.selectionReducers.lhs_displayAllMolecules;
const getRHSDisplayAllMolecules = state => state.selectionReducers.rhs_displayAllMolecules;
const getLHSDisplayUntaggedMolecules = state => state.selectionReducers.lhs_displayUntaggedMolecules;
const getRHSDisplayUntaggedMolecules = state => state.selectionReducers.rhs_displayUntaggedMolecules;

const hasVisibleCuratorTag = (mol, tagList, categoryList, metaCategory = null) => {
  const categories = [];
  Object.entries(CATEGORY_TYPE).forEach(([key, categName]) => {
    const categ = categoryList.find(c => c.category === categName);
    if (categ) {
      categories.push({ ...categ });
    }
  });

  let hasCuratorTags = false;
  categories.some(categ => {
    mol.tags_set.some(tagId => {
      const tag = tagList.find(t => t.id === tagId);
      if (!tag.hidden && tag?.category === categ.id && isTagVisibleOnSide(tag, metaCategory)) {
        hasCuratorTags = true;
        return true;
      }
    });
    return hasCuratorTags;
  });

  return hasCuratorTags;
};

export const selectJoinedMoleculeListLHS = createSelector(
  getAllMolecules,
  getLHSSelectedTags,
  getLHSTagFilteringMode,
  getNoTagsReceived,
  getTagList,
  getTagCategoryList,
  getLHSDisplayAllMolecules,
  getLHSDisplayUntaggedMolecules,
  getLHSIsCoordinateFilterApplied,
  getLHSCoordinateFilterResults,
  (
    all_mol_lists,
    selectedTagList,
    filteringMode,
    noTagsReceived,
    tagList,
    categoryList,
    displayAllMolecules,
    displayUntaggedMolecules,
    isCoordinateFilterApplied,
    coordinateFilterResults
  ) => {
    let allMoleculesList = [];

    if (!displayUntaggedMolecules) {
      let inputMols = [];
      if (isCoordinateFilterApplied) {
        inputMols = all_mol_lists.filter(mol => coordinateFilterResults.includes(mol.id));
      } else {
        inputMols = [...all_mol_lists];
      }
      if (!noTagsReceived && !displayAllMolecules) {
        let tagListToUse = selectedTagList;

        if (!filteringMode) {
          tagListToUse.forEach(tag => {
            let filteredMols = inputMols.filter(mol => {
              let foundTag = mol.tags_set.filter(t => t === tag.id);
              return foundTag && foundTag.length > 0;
            });
            filteredMols.forEach(mol => {
              let found = allMoleculesList.filter(addedMol => addedMol.id === mol.id);
              if (!found || found.length === 0) {
                allMoleculesList.push(mol);
              }
            });
          });
        } else {
          inputMols.forEach(mol => {
            let foundAllTags = false;
            for (let i = 0; i < selectedTagList.length; i++) {
              let tag = selectedTagList[i];
              let foundTagId = mol.tags_set.find(tid => tid === tag.id);
              if (!foundTagId) {
                break;
              }
              if (i === selectedTagList.length - 1 && foundTagId) {
                foundAllTags = true;
              }
            }
            if (foundAllTags) {
              allMoleculesList.push(mol);
            }
          });
        }
      } else {
        if (all_mol_lists) {
          allMoleculesList = [...all_mol_lists];
        }
      }
    } else {
      if (all_mol_lists) {
        allMoleculesList = all_mol_lists.filter(mol => {
          const hasCuratorTags = hasVisibleCuratorTag(mol, tagList, categoryList, TAG_META_CATEGORIES.LHS);

          return !mol.tags_set || mol.tags_set.length === 0 || !hasCuratorTags;
        });
      }
    }

    allMoleculesList.sort((a, b) => {
      if (a.code < b.code) return -1;
      if (a.code > b.code) return 1;
      return 0;
    });
    return allMoleculesList;
  }
);

export const selectJoinedMoleculeListRHS = createSelector(
  selectRhsObservations,
  getRHSSelectedTags,
  getRHSTagFilteringMode,
  getNoTagsReceived,
  getTagList,
  getTagCategoryList,
  getRHSDisplayAllMolecules,
  getRHSDisplayUntaggedMolecules,
  getRHSIsCoordinateFilterApplied,
  getRHSCoordinateFilterResults,
  (
    all_mol_lists,
    selectedTagList,
    filteringMode,
    noTagsReceived,
    tagList,
    categoryList,
    displayAllMolecules,
    displayUntaggedMolecules,
    isCoordinateFilterApplied,
    coordinateFilterResults
  ) => {
    let allMoleculesList = [];

    if (!displayUntaggedMolecules) {
      let inputMols = [];
      if (isCoordinateFilterApplied) {
        inputMols = all_mol_lists.filter(mol => coordinateFilterResults.includes(mol.id));
      } else {
        inputMols = [...all_mol_lists];
      }
      if (!noTagsReceived && !displayAllMolecules) {
        let tagListToUse = selectedTagList;

        if (!filteringMode) {
          tagListToUse.forEach(tag => {
            let filteredMols = inputMols.filter(mol => {
              let foundTag = mol.tags_set.filter(t => t === tag.id);
              return foundTag && foundTag.length > 0;
            });
            filteredMols.forEach(mol => {
              let found = allMoleculesList.filter(addedMol => addedMol.id === mol.id);
              if (!found || found.length === 0) {
                allMoleculesList.push(mol);
              }
            });
          });
        } else {
          inputMols.forEach(mol => {
            let foundAllTags = false;
            for (let i = 0; i < selectedTagList.length; i++) {
              let tag = selectedTagList[i];
              let foundTagId = mol.tags_set.find(tid => tid === tag.id);
              if (!foundTagId) {
                break;
              }
              if (i === selectedTagList.length - 1 && foundTagId) {
                foundAllTags = true;
              }
            }
            if (foundAllTags) {
              allMoleculesList.push(mol);
            }
          });
        }
      } else {
        if (all_mol_lists) {
          allMoleculesList = [...all_mol_lists];
        }
      }
    } else {
      if (all_mol_lists) {
        allMoleculesList = all_mol_lists.filter(mol => {
          const hasCuratorTags = hasVisibleCuratorTag(mol, tagList, categoryList, TAG_META_CATEGORIES.RHS);

          return !mol.tags_set || mol.tags_set.length === 0 || !hasCuratorTags;
        });
      }
    }

    // Coordinate restrictions also apply to the display-all and untagged RHS branches.
    if (isCoordinateFilterApplied) {
      allMoleculesList = allMoleculesList.filter(molecule => coordinateFilterResults.includes(molecule.id));
    }

    allMoleculesList.sort((a, b) => {
      if (a.code < b.code) return -1;
      if (a.code > b.code) return 1;
      return 0;
    });
    return allMoleculesList;
  }
);

export const selectAllMoleculeList = createSelector(getAllMolecules, all_mol_lists => {
  // const allMoleculesList = [];
  // selectedTagList.forEach(tag => {
  //   let filteredMols = all_mol_lists.filter(mol => {
  //     let foundTag = mol.tags_set.filter(t => t === tag.id);
  //     if (foundTag && foundTag.length > 0) {
  //       return true;
  //     } else {
  //       return false;
  //     }
  //   });
  //   filteredMols.forEach(mol => {
  //     let found = allMoleculesList.filter(addedMol => addedMol.id === mol.id);
  //     if (!found || found.length === 0) {
  //       allMoleculesList.push(mol);
  //     }
  //   });
  // });

  return all_mol_lists;
});

export const getAllDisplayedObservationIds = createSelector(
  getProteinList,
  getComplexList,
  getFragmentDisplayList,
  getSurfaceList,
  getDensityList,
  getVectorOnList,
  (proteinList, complexList, fragmentDisplayList, surfaceList, densityList, vectorOnList) => {
    let allSelectedMolecules = [];
    if (proteinList.length > 0) {
      allSelectedMolecules.push(...proteinList);
    }
    if (complexList.length > 0) {
      allSelectedMolecules.push(...complexList);
    }
    if (fragmentDisplayList.length > 0) {
      allSelectedMolecules.push(...fragmentDisplayList);
    }
    if (surfaceList.length > 0) {
      allSelectedMolecules.push(...surfaceList);
    }
    if (densityList.length > 0) {
      allSelectedMolecules.push(...densityList.map(d => d.id));
    }
    if (vectorOnList.length > 0) {
      allSelectedMolecules.push(...vectorOnList);
    }
    return [...new Set(allSelectedMolecules)];
  }
);

export const getAllDisplayedLHSCompounds = getAllDisplayedObservationIds;
