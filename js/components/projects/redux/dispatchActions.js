import { setCurrentSnapshot, resetCurrentSnapshot, setIsLoadingCurrentSnapshot, setCurrentProject } from './actions';
import { api, METHOD } from '../../../utils/api';
import { base_url } from '../../routes/constants';
import { setIsSnapshot } from '../../../reducers/api/actions';

import { setEntireState } from '../../../reducers/actions';
import { loadTargetList } from '../../target/redux/dispatchActions';
import { changeSnapshot } from '../../snapshot/redux/dispatchActions';

const downloadSnapshotState = async snapshotId => {
  const snapshotState = await api({ url: `${base_url}/api/snapshot_state/${snapshotId}/` });
  return snapshotState.data.state;
};

export const loadSnapshotByProjectID = projectID => async (dispatch, getState) => {
  const state = getState();
  const isLoadingCurrentSnapshot = state.projectReducers.isLoadingCurrentSnapshot;
  if (isLoadingCurrentSnapshot === false) {
    dispatch(setIsLoadingCurrentSnapshot(true));
    dispatch(setIsSnapshot(true));
    return api({ url: `${base_url}/api/session-projects/${projectID}/` }).then(projectResponse => {
      return api({ url: `${base_url}/api/snapshots/?session_project=${projectID}&type=INIT` })
        .then(async response => {
          if (response.data.results.length === 0) {
            dispatch(resetCurrentSnapshot());
            return Promise.resolve(null);
          } else if (response.data.results[0] !== undefined) {
            const snapshot = response.data.results[0];
            console.log(`Snapshot from server: ${JSON.stringify(response.data.results[0])}`);
            console.log(`RenderingProgressDialog - before applying state`);
            let snapshotState = null;
            if (snapshot.additional_info?.snapshotState) {
              snapshotState = snapshot.additional_info.snapshotState;
            } else {
              snapshotState = await downloadSnapshotState(snapshot.id);
            }

            snapshotState.nglReducers.isNGLQueueEmpty = false;
            dispatch(setEntireState(snapshotState));
            dispatch(
              setCurrentSnapshot({
                id: snapshot.id,
                type: snapshot.type,
                title: snapshot.title,
                author: snapshot.author,
                description: snapshot.description,
                created: snapshot.created,
                children: snapshot.children,
                parent: snapshot.parent,
                data: snapshot.data
              })
            );
            dispatch(
              setCurrentProject({
                projectID: projectResponse.data.id,
                authorID: projectResponse.data.author || null,
                title: projectResponse.data.title,
                description: projectResponse.data.description,
                targetID: projectResponse.data.target.id,
                tags: JSON.parse(projectResponse.data.tags)
              })
            );
            return Promise.resolve(snapshot.id);
          }
        })
        .catch(error => {
          dispatch(resetCurrentSnapshot());
        })
        .finally(() => {
          dispatch(setIsLoadingCurrentSnapshot(false));
        });
    });
  }
  return Promise.resolve(false);
};

export const loadCurrentSnapshotByIDOverlay = (projectId, snapshotID) => async (dispatch, getState) => {
  const state = getState();

  const isLoadingCurrentSnapshot = state.projectReducers.isLoadingCurrentSnapshot;
  if (isLoadingCurrentSnapshot) {
    return Promise.resolve(false);
  }

  try {
    dispatch(setIsLoadingCurrentSnapshot(true));
    dispatch(setIsSnapshot(true));

    const snapshotResponse = await dispatch(changeSnapshot(projectId, snapshotID, null, { initialLoad: true }));
    dispatch(
      setCurrentProject({
        projectID: snapshotResponse.data.session_project.id,
        authorID: snapshotResponse.data.session_project.author || null,
        title: snapshotResponse.data.session_project.title,
        description: snapshotResponse.data.session_project.description,
        targetID: snapshotResponse.data.session_project.target.id,
        tags: JSON.parse(snapshotResponse.data.session_project.tags)
      })
    );
    return snapshotResponse.data;
  } finally {
    dispatch(setIsLoadingCurrentSnapshot(false));
  }
};

export const createProjectWithoutStateModification = data => async () => {
  const response = await api({ url: `${base_url}/api/session-projects/`, method: METHOD.POST, data });
  return response.data.id;
};
