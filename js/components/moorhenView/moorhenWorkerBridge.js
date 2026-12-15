const MOORHEN_WORKER_SCRIPT = 'CootWorker.js';
const removeTrailingSlash = value => value.replace(/\/+$/, '');

// The beta reads the selected runtime relative to its worker and creates its own
// blob for pthreads. Resolve relative fetches inside this worker only. This also
// covers the Emscripten WASM fetch when the runtime itself has a blob URL.
export const rewriteMoorhenWorkerSource = (source, { assetBaseUrl }) =>
  `const nativeFetch = self.fetch.bind(self);
   self.fetch = (input, init) => nativeFetch(typeof input === 'string' ? new URL(input, ${JSON.stringify(assetBaseUrl)}).href : input, init);
   const nativeImport = self.importScripts.bind(self);
   self.importScripts = (...urls) => nativeImport(...urls.map(url => new URL(url, ${JSON.stringify(assetBaseUrl)}).href));
   ${source}`;

const fetchScript = async (url, fetchImpl) => {
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`Unable to load Moorhen worker dependency ${url}: HTTP ${response.status}`);
  }
  return response.text();
};

export const installMoorhenWorkerBridge = async ({
  assetUrl,
  globalObject = typeof window === 'undefined' ? undefined : window,
  fetchImpl = globalObject?.fetch?.bind(globalObject),
  BlobConstructor = globalObject?.Blob,
  URLConstructor = globalObject?.URL
} = {}) => {
  if (!globalObject?.location?.href || !globalObject.Worker || !URLConstructor) {
    throw new Error('Moorhen worker bridge requires browser Worker and URL support');
  }

  const pageUrl = new URLConstructor(globalObject.location.href);
  const assetBaseUrl = new URLConstructor(`${removeTrailingSlash(assetUrl)}/`, pageUrl).href;
  const workerScriptUrl = new URLConstructor(MOORHEN_WORKER_SCRIPT, assetBaseUrl).href;

  // An about:blank card inherits its creator's origin, while its URL has no origin.
  if (new URLConstructor(workerScriptUrl).origin === (globalObject.origin || pageUrl.origin)) {
    return () => {};
  }

  if (!fetchImpl || !BlobConstructor || typeof URLConstructor.createObjectURL !== 'function') {
    throw new Error('Moorhen cross-origin worker bridge is not supported by this browser');
  }

  const objectUrls = [];
  const createScriptUrl = source => {
    const objectUrl = URLConstructor.createObjectURL(new BlobConstructor([source], { type: 'text/javascript' }));
    objectUrls.push(objectUrl);
    return objectUrl;
  };

  try {
    const workerSource = await fetchScript(workerScriptUrl, fetchImpl);
    const bridgedWorkerUrl = createScriptUrl(rewriteMoorhenWorkerSource(workerSource, { assetBaseUrl }));
    const NativeWorker = globalObject.Worker;

    function MoorhenWorker(scriptUrl, options) {
      const requestedUrl = new URLConstructor(String(scriptUrl), globalObject.document?.baseURI || pageUrl).href;
      return new NativeWorker(requestedUrl === workerScriptUrl ? bridgedWorkerUrl : scriptUrl, options);
    }

    MoorhenWorker.prototype = NativeWorker.prototype;
    Object.setPrototypeOf(MoorhenWorker, NativeWorker);
    globalObject.Worker = MoorhenWorker;

    let cleanedUp = false;
    return () => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (globalObject.Worker === MoorhenWorker) {
        globalObject.Worker = NativeWorker;
      }
      objectUrls.forEach(objectUrl => URLConstructor.revokeObjectURL(objectUrl));
    };
  } catch (error) {
    objectUrls.forEach(objectUrl => URLConstructor.revokeObjectURL(objectUrl));
    throw error;
  }
};
