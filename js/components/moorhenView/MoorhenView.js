import React, {
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { Alert, Box, CircularProgress, Typography } from '@mui/material';
import { Provider, useDispatch, useSelector } from 'react-redux';
import {
  MoorhenContainer,
  createMoorhenStore,
  MoorhenMenuSystem,
  MoorhenInstanceProvider,
  useMoorhenInstance
} from 'moorhen/react-lib';
import { NglContext } from '../nglView/nglProvider';
import MoorhenViewerAdapter from '../../viewer/MoorhenViewerAdapter';
import { moorhenProofConfig } from '../../config/moorhenProof';
import { initializeMoorhenCcp4Module } from '../moorhenProof/moorhenCcp4';
import { handleNglViewPick } from '../nglView/redux/dispatchActions';
import { setOrientationByInteraction } from '../../reducers/ngl/dispatchActions';
import { viewerConfig } from '../../config/viewer';
import { createViewerInitializationTelemetry } from '../../viewer/viewerTelemetry';
import { installMoorhenWorkerBridge } from './moorhenWorkerBridge';
import { createMemoryStorage } from './moorhenStorage';
import { useInitialViewerPresentation } from './useInitialViewerPresentation';
import { useMoorhenInteractionPreferences } from './useMoorhenInteractionPreferences';
import { MOORHEN_INITIALIZATION_TIMEOUT_MS, useMoorhenStartupFailure } from './useMoorhenStartupFailure';
import { NGL_VIEW_DEFAULT_VALUES } from '../nglView/constants';
import { applyViewerParameters } from '../../reducers/ngl/viewParameters';
import { normaliseMoorhenColour } from '../../viewer/moorhenAdapterUtils';

const assetRoot = `${moorhenProofConfig.assetUrl}/MoorhenAssets`;

const getMoorhenInitializationState = store => {
  const { cootInitialized, userPreferencesMounted } = store.getState().generalStates;
  return cootInitialized === true && userPreferencesMounted === true;
};

function MainMoorhenContainer({ onStartupFailure, ...props }) {
  const instance = useMoorhenInstance();
  useMoorhenStartupFailure(instance, onStartupFailure);
  return <MoorhenContainer {...props} />;
}

const MoorhenMainView = memo(({ div_id, dispatchAppAction, onInitializationFailure, sceneVisible, viewParams }) => {
  const { getViewerAdapter, registerNglView, unregisterNglView } = useContext(NglContext);
  const [store] = useState(createMoorhenStore);
  const [menuSystem] = useState(() => new MoorhenMenuSystem());
  const containerRef = useRef(null);
  const glRef = useRef(null);
  const instanceRef = useRef(null);
  const timeCapsuleRef = useRef(null);
  const commandCentre = useRef(null);
  const moleculesRef = useRef(null);
  const mapsRef = useRef(null);
  const activeMapRef = useRef(null);
  const lastHoveredAtomRef = useRef(null);
  const videoRecorderRef = useRef(null);
  const backupStorageRef = useRef(createMemoryStorage());
  const initializationTimeoutRef = useRef(null);
  const initializationFinishedRef = useRef(false);
  const initializationTelemetryRef = useRef(null);
  const [ccp4ModuleReady, setCcp4ModuleReady] = useState(false);
  const [workerBridgeReady, setWorkerBridgeReady] = useState(false);
  const [status, setStatus] = useState('Starting Moorhen runtimes...');
  const [cootRuntimeBits, setCootRuntimeBits] = useState(null);
  const [error, setError] = useState('');
  const viewParamsRef = useRef(viewParams);
  viewParamsRef.current = viewParams;
  useMoorhenInteractionPreferences(menuSystem, getViewerAdapter, div_id, status === 'Moorhen ready');
  const readReady = useCallback(() => getMoorhenInitializationState(store), [store]);
  const isMoorhenInitialized = useSyncExternalStore(store.subscribe, readReady, readReady);
  const monomerLibraryPath = `${assetRoot}/monomers`;
  const backgroundColor = normaliseMoorhenColour(viewParams?.backgroundColor ?? NGL_VIEW_DEFAULT_VALUES.backgroundColor)
    .hex;

  if (!initializationTelemetryRef.current) {
    initializationTelemetryRef.current = createViewerInitializationTelemetry({
      engine: 'moorhen',
      viewId: div_id,
      role: 'main',
      viewerConfig
    });
  }

  const clearInitializationTimeout = useCallback(() => {
    if (initializationTimeoutRef.current !== null) {
      clearTimeout(initializationTimeoutRef.current);
      initializationTimeoutRef.current = null;
    }
  }, []);

  const reportInitializationFailure = useCallback(
    (initializationError, phase) => {
      if (initializationFinishedRef.current) return;
      initializationFinishedRef.current = true;
      clearInitializationTimeout();
      const normalizedError =
        initializationError instanceof Error ? initializationError : new Error(String(initializationError));
      initializationTelemetryRef.current.failed(normalizedError, { phase });
      setError(normalizedError.message);
      onInitializationFailure?.(normalizedError, phase);
    },
    [clearInitializationTimeout, onInitializationFailure]
  );

  useEffect(() => {
    let isMounted = true;
    initializationTelemetryRef.current.started();

    if (window.crossOriginIsolated !== true) {
      reportInitializationFailure(
        new Error('Moorhen requires Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy response headers'),
        'cross-origin-isolation'
      );
      return () => {
        isMounted = false;
      };
    }

    initializationTimeoutRef.current = setTimeout(() => {
      reportInitializationFailure(
        new Error(`Moorhen initialization timed out after ${MOORHEN_INITIALIZATION_TIMEOUT_MS} ms`),
        'timeout'
      );
    }, MOORHEN_INITIALIZATION_TIMEOUT_MS);

    initializeMoorhenCcp4Module({ assetUrl: `${assetRoot}/wasm` })
      .then(() => {
        if (isMounted && !initializationFinishedRef.current) setCcp4ModuleReady(true);
      })
      .catch(moduleError => {
        if (isMounted) reportInitializationFailure(moduleError, 'ccp4-runtime');
      });

    return () => {
      isMounted = false;
      clearInitializationTimeout();
    };
  }, [clearInitializationTimeout, reportInitializationFailure]);

  useEffect(() => {
    if (window.crossOriginIsolated !== true) return undefined;

    let isMounted = true;
    let removeWorkerBridge = () => {};

    installMoorhenWorkerBridge({ assetUrl: `${assetRoot}/wasm` })
      .then(cleanup => {
        if (!isMounted) {
          cleanup();
          return;
        }
        removeWorkerBridge = cleanup;
        setWorkerBridgeReady(true);
      })
      .catch(workerError => {
        if (isMounted) reportInitializationFailure(workerError, 'worker-bridge');
      });

    return () => {
      isMounted = false;
      removeWorkerBridge();
    };
  }, [reportInitializationFailure]);

  useEffect(() => {
    if (!ccp4ModuleReady || !isMoorhenInitialized || error) return undefined;

    let adapter;
    let handlePick;
    let handleOrientationChanged;
    let resizeObserver;
    let resizeFrame = null;
    let observingSize = true;
    const stopObservingSize = () => {
      observingSize = false;
      resizeObserver?.disconnect();
      if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
    };

    try {
      adapter = new MoorhenViewerAdapter({
        instance: instanceRef.current,
        commandCentre,
        glRef,
        store,
        monomerLibraryPath,
        containerElement: containerRef
      });
      applyViewerParameters(adapter, viewParamsRef.current, NGL_VIEW_DEFAULT_VALUES);
      registerNglView(div_id, adapter);
      handlePick = (viewerAdapter, pick) => dispatchAppAction(handleNglViewPick(viewerAdapter, pick, getViewerAdapter));
      handleOrientationChanged = () => dispatchAppAction(setOrientationByInteraction(div_id, adapter.getOrientation()));
      adapter.addPickHandler(handlePick);
      adapter.addOrientationChangeHandler(handleOrientationChanged);
      const resize = () => {
        if (!observingSize || resizeFrame !== null) return;
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = null;
          adapter.resize();
        });
      };
      // Panel toggles, divider drags and portal moves do not resize the window.
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(containerRef.current);
      resize();
      initializationFinishedRef.current = true;
      clearInitializationTimeout();
      initializationTelemetryRef.current.ready({ phase: 'adapter-registration' });
      setStatus('Moorhen ready');
    } catch (initializationError) {
      stopObservingSize();
      if (adapter) {
        if (handlePick) adapter.removePickHandler(handlePick);
        if (handleOrientationChanged) adapter.removeOrientationChangeHandler(handleOrientationChanged);
        unregisterNglView(div_id);
        adapter.destroy().catch(cleanupError => console.error('Unable to clean up Moorhen adapter', cleanupError));
      }
      reportInitializationFailure(initializationError, 'adapter-registration');
      return undefined;
    }

    return () => {
      stopObservingSize();
      adapter.removePickHandler(handlePick);
      adapter.removeOrientationChangeHandler(handleOrientationChanged);
      unregisterNglView(div_id);
      adapter.destroy().catch(cleanupError => console.error('Unable to clean up Moorhen adapter', cleanupError));
    };
  }, [
    ccp4ModuleReady,
    clearInitializationTimeout,
    dispatchAppAction,
    div_id,
    error,
    getViewerAdapter,
    isMoorhenInitialized,
    monomerLibraryPath,
    reportInitializationFailure,
    registerNglView,
    store,
    unregisterNglView
  ]);

  useEffect(() => {
    applyViewerParameters(getViewerAdapter(div_id), viewParams, NGL_VIEW_DEFAULT_VALUES);
  }, [div_id, getViewerAdapter, viewParams]);

  useEffect(() => {
    if (status !== 'Moorhen ready') return undefined;
    let active = true;
    const readRuntime = async () => {
      try {
        const reply = await commandCentre.current.cootCommand(
          { command: 'is64bit', commandArgs: [], returnType: 'boolean' },
          false
        );
        const { status: commandStatus, result: is64bit } = reply.data.result;
        if (active && commandStatus === 'Completed' && typeof is64bit === 'boolean') {
          setCootRuntimeBits(is64bit ? 64 : 32);
        }
      } catch (readError) {
        if (active) console.warn('Unable to determine the active Coot runtime', readError);
      }
    };
    readRuntime();
    return () => {
      active = false;
    };
  }, [status]);

  return (
    <Provider store={store}>
      <Box
        ref={containerRef}
        id={div_id}
        data-viewer-engine="moorhen"
        data-coot-runtime-bits={cootRuntimeBits}
        data-initial-view-status={sceneVisible ? 'ready' : 'preparing'}
        sx={{
          position: 'relative',
          // Keep native menus, labels and the status badge in the viewer's stacking context.
          isolation: 'isolate',
          width: '100%',
          height: '100%',
          minHeight: 1,
          overflow: 'hidden',
          bgcolor: backgroundColor,
          '& > .fragalysis-moorhen-host': {
            width: '100%',
            maxWidth: 'none',
            margin: 0,
            padding: 0,
            opacity: sceneVisible ? 1 : 0,
            pointerEvents: sceneVisible ? 'auto' : 'none'
          },
          '& .fragalysis-moorhen-host > div': { height: '100%', width: '100%' },
            '& .fragalysis-moorhen-host figure > canvas': { display: 'block' }
        }}
      >
        {workerBridgeReady && ccp4ModuleReady && (
          <div className="fragalysis-moorhen-host" style={{ height: '100%' }}>
            <MoorhenInstanceProvider menuSystem={menuSystem}>
              <MainMoorhenContainer
                onStartupFailure={reportInitializationFailure}
                moorhenInstanceRef={instanceRef}
                parentElementRef={containerRef}
                glRef={glRef}
                timeCapsuleRef={timeCapsuleRef}
                commandCentre={commandCentre}
                moleculesRef={moleculesRef}
                mapsRef={mapsRef}
                activeMapRef={activeMapRef}
                lastHoveredAtomRef={lastHoveredAtomRef}
                videoRecorderRef={videoRecorderRef}
                urlPrefix={assetRoot}
                monomerLibraryPath={monomerLibraryPath}
                disableFileUploads
                viewOnly={false}
                allowScripting={false}
                backupStorageInstance={backupStorageRef.current}
              />
            </MoorhenInstanceProvider>
          </div>
        )}
        <Box
          sx={{
            position: 'absolute',
            left: 8,
            bottom: 8,
            zIndex: theme => theme.zIndex.tooltip,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 0.5,
            maxWidth: 'calc(100% - 16px)',
            pointerEvents: 'none'
          }}
        >
          {cootRuntimeBits === 32 && !error && (
            <Alert severity="warning" variant="filled" role="status" sx={{ maxWidth: 360, py: 0 }}>
              32-bit Moorhen is in use. Coot has a 2 GiB memory limit. Large ligand selections may run out of memory.
            </Alert>
          )}
          <Box
            role="status"
            data-moorhen-adapter-status={error ? 'error' : status === 'Moorhen ready' ? 'ready' : 'initializing'}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 1,
              py: 0.5,
              color: '#fff',
              bgcolor: error ? 'rgba(160, 28, 28, 0.92)' : 'rgba(20, 25, 32, 0.88)'
            }}
          >
            {!error && (status !== 'Moorhen ready' || !sceneVisible) && <CircularProgress size={16} color="inherit" />}
            <Typography variant="caption" sx={{ color: 'inherit' }}>
              {error || (status === 'Moorhen ready' && !sceneVisible ? 'Preparing view...' : status)}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Provider>
  );
});

MoorhenMainView.displayName = 'MoorhenMainView';

const MoorhenView = memo(({ div_id, onInitializationFailure, deferInitialPresentation = false }) => {
  const dispatchAppAction = useDispatch();
  const viewParams = useSelector(state => state.nglReducers.viewParams);
  const sceneVisible = useInitialViewerPresentation(div_id, deferInitialPresentation);

  return (
    <MoorhenMainView
      div_id={div_id}
      dispatchAppAction={dispatchAppAction}
      onInitializationFailure={onInitializationFailure}
      sceneVisible={sceneVisible}
      viewParams={viewParams}
    />
  );
});

MoorhenView.displayName = 'MoorhenView';

export default MoorhenView;
