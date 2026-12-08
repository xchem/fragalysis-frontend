/* global __webpack_hash__ */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { moorhenProofConfig } from '../../../config/moorhenProof';
import { makeStyles } from '../../../ui/styles';
import { createReviewCardFrame } from '../../moorhenView/card/createReviewCardFrame';
import { MOORHEN_INITIALIZATION_TIMEOUT_MS } from '../../moorhenView/useMoorhenStartupFailure';
import { describeCardScene, prepareCardLigands, loadCardLigands, scheduleCardStartup } from './reviewCardScene';
import { CardEventMaps } from './ReviewEventMap';
import { useCardView } from './ReviewCardView';

const useStyles = makeStyles({
  root: { position: 'relative', flex: '1 1 0', minHeight: 0, background: '#000' },
  slot: { position: 'absolute', inset: 0 },
  status: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: '2px 6px',
    maxHeight: '50%',
    overflow: 'auto',
    background: 'rgba(255,255,255,0.94)',
    color: '#222',
    fontSize: 12
  }
});

function CardScene({ description, camera, inspirations, retry }) {
  const classes = useStyles();
  const { setLigandScene, savedHiddenIds } = useCardView();
  const slot = useRef(null);
  const [status, setStatus] = useState({ loading: true, text: 'Waiting for a 3D viewer slot…' });
  useLayoutEffect(() => {
    const scene = JSON.parse(description);
    const request = new AbortController();
    const { signal } = request;
    let close, release, timer, detachCamera;
    const dispose = () => {
      request.abort();
      setLigandScene(previous => (previous?.signal === signal ? null : previous));
      clearTimeout(timer);
      detachCamera?.();
      Promise.resolve(close?.())
        .catch(error => console.error('Unable to dispose 3D card', error))
        .finally(release);
    };
    const fail = error => {
      if (signal.aborted) return;
      setStatus({ text: error?.message || String(error), failed: true });
      dispose();
    };
    const cancelWaiting = scheduleCardStartup(done => {
      release = done;
      let viewerStage = 'Downloading 3D viewer';
      let downloading = scene.ligands.some(ligand => ligand.url);
      const showStage = () => {
        if (signal.aborted) return;
        const stages = [viewerStage, downloading && 'Downloading ligand coordinates'].filter(Boolean);
        if (stages.length) setStatus({ loading: true, text: stages.join(' · ') + '…' });
      };
      showStage();
      timer = setTimeout(
        () => fail(new Error('3D card initialization timed out after 50 minutes.')),
        MOORHEN_INITIALIZATION_TIMEOUT_MS
      );
      try {
        const coordinates = prepareCardLigands(scene, signal);
        coordinates.then(() => {
          downloading = false;
          showStage();
        }, fail);
        close = createReviewCardFrame(slot.current, {
          title: '3D ligands for ' + scene.ligands[0].label,
          scriptUrl: new URL('review-card-' + __webpack_hash__ + '.js', window.__FRAGALYSIS_BUNDLE_BASE_URL__).href,
          assetRoot: new URL(moorhenProofConfig.assetUrl + '/MoorhenAssets', document.baseURI).href,
          onError: fail,
          onStarting: () => {
            viewerStage = 'Starting Moorhen';
            showStage();
          },
          onReady: async viewer => {
            viewerStage = '';
            showStage();
            const prepared = await coordinates;
            signal.throwIfAborted();
            setStatus({ loading: true, text: 'Rendering 3D ligands…' });
            const { displayed, missing } = await loadCardLigands(viewer, prepared, scene, signal);
            const names = new Set(displayed.map(ligand => ligand.name));
            await Promise.all(
              savedHiddenIds()
                .map(id => 'inspiration-' + id)
                .filter(name => names.has(name))
                .map(name => viewer.setNamedObjectVisibility(name, false))
            );
            if (signal.aborted) return;
            setStatus({ loading: true, text: 'Fitting the 3D view…' });
            while (!signal.aborted) {
              const canvas = viewer.getRendererElement();
              if (canvas?.clientWidth && canvas.clientHeight && canvas.width && canvas.height) break;
              await new Promise(resolve => requestAnimationFrame(resolve));
            }
            if (signal.aborted) return;
            const saved = camera.saved();
            if (saved) viewer.setOrientation(saved);
            else viewer.centerReviewLigands(displayed);
            // Moorhen applies the store camera asynchronously. Never capture an intermediate
            // position if the user scrolls away or switches modes during the initial fit.
            while (!signal.aborted && !viewer.prepareInitialView()) {
              await new Promise(resolve => requestAnimationFrame(resolve));
            }
            if (signal.aborted) return;
            detachCamera = camera.attach(viewer, slot.current);
            setLigandScene({ viewer, signal, names });
            clearTimeout(timer);
            setStatus({ viewer, text: missing.length ? 'Unavailable inspirations: ' + missing.join(', ') : '' });
            done();
          }
        });
      } catch (error) {
        fail(error);
      }
    });
    return () => {
      cancelWaiting();
      if (!signal.aborted) dispose();
    };
  }, [description, camera, savedHiddenIds, setLigandScene]);
  return (
    <>
      <div ref={slot} className={classes.slot} style={{ pointerEvents: status.loading ? 'none' : undefined }} />
      {status.viewer && <CardEventMaps viewer={status.viewer} inspirations={inspirations} />}
      {status.text && (
        <div className={classes.status} role="status">
          {status.text}{' '}
          {status.failed && (
            <button type="button" onClick={retry}>
              Retry
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function Review3DImage({ item, camera }) {
  const classes = useStyles();
  const root = useRef(null);
  const [visible, setVisible] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  // Only coordinate-bearing inputs restart a visible scene after a data-model refresh.
  const description = visible && JSON.stringify(describeCardScene(item));
  return (
    <div ref={root} className={classes.root}>
      {visible && (
        <CardScene
          key={description + attempt}
          description={description}
          camera={camera}
          inspirations={item.inspirations}
          retry={() => setAttempt(n => n + 1)}
        />
      )}
    </div>
  );
}
