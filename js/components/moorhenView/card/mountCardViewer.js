import React, { createRef, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import {
  createMoorhenStore,
  MoorhenContainer,
  MoorhenInstanceProvider,
  MoorhenMenuSystem,
  useMoorhenInstance
} from 'moorhen/react-lib';
import MoorhenViewerAdapter from '../../../viewer/MoorhenViewerAdapter';
import { initializeMoorhenCcp4Module } from '../../moorhenProof/moorhenCcp4';
import { installMoorhenWorkerBridge } from '../moorhenWorkerBridge';
import { createMemoryStorage } from '../moorhenStorage';
import { useMoorhenStartupFailure } from '../useMoorhenStartupFailure';
import './viewer.css';

function CardContainer({ onStartupFailure, ...props }) {
  const instance = useMoorhenInstance();
  useMoorhenStartupFailure(instance, onStartupFailure);
  useLayoutEffect(() => {
    // Same-origin frames share IndexedDB. Install card-owned preferences before
    // MoorhenContainer's passive effect restores and subscribes to them.
    instance.getPreferences().localStorageInstance = createMemoryStorage();
  }, [instance]);
  return <MoorhenContainer {...props} />;
}

export async function mountCardViewer({ assetRoot, signal, onReady, onError, onStarting }) {
  if (!window.crossOriginIsolated) throw new Error('The 3D card requires a cross-origin isolated Preview.');
  onStarting?.();
  const wasm = { assetUrl: assetRoot + '/wasm' };
  const releaseBridge = await installMoorhenWorkerBridge(wasm);
  let root;
  let adapter;
  const inputs = new AbortController();
  const glRef = createRef();
  const stop = async () => {
    inputs.abort();
    const gl = glRef.current?.gl;
    try {
      await adapter?.destroy();
    } finally {
      root?.unmount();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      releaseBridge();
    }
  };
  try {
    if (signal.aborted) return stop;
    await initializeMoorhenCcp4Module(wasm);
    if (signal.aborted) return stop;
    // Dropzone, context menus and shortcuts still mount in native viewOnly mode.
    const suppress = event => {
      event.stopImmediatePropagation();
      if (event.key !== 'Tab') event.preventDefault();
    };
    for (const type of ['rightClick', 'contextmenu', 'keydown', 'keypress', 'keyup', 'dragover', 'drop']) {
      window.addEventListener(type, suppress, { capture: true, signal: inputs.signal });
    }
    const store = createMoorhenStore();
    const host = document.createElement('div');
    host.id = 'review-card-viewer';
    document.body.appendChild(host);
    const container = { current: host };
    const instance = createRef();
    const commandCentre = createRef();
    const monomerLibraryPath = assetRoot + '/monomers';
    const initialized = () => {
      instance.current
        ?.execWhenReady(() => {
          // The GL component mounts on the first commit after native readiness.
          requestAnimationFrame(() => {
            if (signal.aborted || adapter) return;
            try {
              adapter = new MoorhenViewerAdapter({
                instance: instance.current,
                commandCentre,
                glRef,
                store,
                monomerLibraryPath,
                matchChlorineAtomNames: true,
                containerElement: container
              });
              adapter.resize();
              Promise.resolve(onReady(adapter)).catch(onError);
            } catch (error) {
              onError(error);
            }
          });
        })
        .catch(onError);
    };
    root = createRoot(host, { onUncaughtError: onError });
    root.render(
      <Provider store={store}>
        <MoorhenInstanceProvider menuSystem={new MoorhenMenuSystem()}>
          <CardContainer
            onStartupFailure={error => onError(new Error('Moorhen failed to start. ' + (error?.message || String(error))))}
            moorhenInstanceRef={instance}
            commandCentre={commandCentre}
            glRef={glRef}
            parentElementRef={container}
            onInitialisationCompleted={initialized}
            urlPrefix={assetRoot}
            monomerLibraryPath={monomerLibraryPath}
            backupStorageInstance={createMemoryStorage()}
            disableFileUploads
            allowScripting={false}
            viewOnly
          />
        </MoorhenInstanceProvider>
      </Provider>
    );
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}
