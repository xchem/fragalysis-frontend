import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useSelector, useStore } from 'react-redux';
import { UPDATE_REVIEW_CARD } from '../../../constants/reviewSettings';
import { ReviewCard } from './ReviewCard';
import { bindCardCamera } from './reviewCardCameras';

const CardView = createContext(null);
export const useCardView = () => useContext(CardView);

export function ReviewCardViewProvider({ id, children }) {
  const store = useStore();
  const revision = useSelector(state => state.selectionReducers.reviewRevision || 0);
  const target = useSelector(state => state.apiReducers?.target_on);
  const mode = useSelector(
    state =>
      state.selectionReducers.review?.cardViews?.[id]?.mode ??
      (state.selectionReducers.review?.diagramMembers?.[id] != null ? 'Interactions' : '2D')
  );
  const camera = useMemo(() => bindCardCamera(store, id, revision, target), [store, id, revision, target]);
  const [ligandScene, setLigandScene] = useState(null);
  const savedHiddenIds = useCallback(
    () => store.getState().selectionReducers.review?.cardViews?.[id]?.hiddenInspirationIds || [],
    [store, id]
  );
  const hiddenInspirationIds = useSelector(
    state => state.selectionReducers.review?.cardViews?.[id]?.hiddenInspirationIds
  );
  const savedMaps = () => store.getState().selectionReducers.review?.cardViews?.[id]?.enabledMapIds || [];
  const [mapRequests, setMapRequests] = useState(() =>
    Object.fromEntries(savedMaps().map(mapId => [mapId, { enabled: true }]))
  );
  const [mapStatus, setMapStatus] = useState({});
  const update = settings => store.dispatch({ type: UPDATE_REVIEW_CARD, id, revision, settings });
  const selectMode = mode => update({ mode });
  const setInspirationVisible = async (memberId, visible) => {
    if (!ligandScene || ligandScene.signal.aborted) return;
    await ligandScene.viewer.setNamedObjectVisibility('inspiration-' + memberId, visible);
    if (ligandScene.signal.aborted) return;
    const hidden = savedHiddenIds();
    update({ hiddenInspirationIds: visible ? hidden.filter(id => id !== memberId) : [...hidden, memberId] });
  };
  const requestMap = (mapId, enabled) => {
    const ids = savedMaps();
    update({ enabledMapIds: enabled ? [...ids, mapId] : ids.filter(previous => previous !== mapId) });
    setMapRequests(previous => ({ ...previous, [mapId]: { enabled } }));
  };
  const reportMap = useCallback((mapId, status) => {
    setMapStatus(previous => {
      if (!status && !previous[mapId]) return previous;
      const next = { ...previous };
      if (status) next[mapId] = status;
      else delete next[mapId];
      return next;
    });
  }, []);
  return (
    <CardView.Provider
      value={{
        camera,
        mode,
        in3D: mode === '3D',
        selectMode,
        mapRequests,
        requestMap,
        mapStatus,
        reportMap,
        ligandScene,
        setLigandScene,
        hiddenInspirationIds,
        savedHiddenIds,
        setInspirationVisible
      }}
    >
      {children}
    </CardView.Provider>
  );
}

export function RhsReviewCard({ id, ...props }) {
  return (
    <ReviewCardViewProvider id={id}>
      <CardView.Consumer>{({ in3D }) => <ReviewCard {...props} expandedImage={in3D} />}</CardView.Consumer>
    </ReviewCardViewProvider>
  );
}
