import { constants } from './constants';

export const setOldUrl = url => ({ type: constants.SET_OLD_URL, payload: url });

export const setIsTargetLoading = isLoading => ({ type: constants.SET_TARGET_IS_LOADING, payload: isLoading });

export const setProjects = projects => ({ type: constants.SET_PROJECTS, payload: projects });

export const setCurrentProject = project => {
  return { type: constants.SET_CURRENT_PROJECT, payload: project };
};

export const setOpenPickProjectModal = isOpen => ({ type: constants.SET_OPEN_PICK_PROJECT_MODAL, payload: isOpen });

export const setProjectsLoaded = isLoaded => ({ type: constants.SET_PROJECTS_LOADED, payload: isLoaded });

export const setEditTargetDialogOpen = isOpen => ({
  type: constants.SET_EDIT_TARGET_DIALOG_OPEN,
  isOpen: isOpen
});
