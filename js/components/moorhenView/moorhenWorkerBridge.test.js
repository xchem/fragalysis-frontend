import fs from 'fs';
import path from 'path';
import { installMoorhenWorkerBridge, rewriteMoorhenWorkerSource } from './moorhenWorkerBridge';

const createBrowser = ({ pageUrl = 'http://127.0.0.1:8080/viewer/react/preview/' } = {}) => {
  const blobs = [];
  class TestBlob {
    constructor(parts, options) {
      this.source = parts.join('');
      this.type = options.type;
      blobs.push(this);
    }
  }
  class TestURL extends URL {}
  TestURL.createObjectURL = jest.fn(() => `blob:test-${blobs.length}`);
  TestURL.revokeObjectURL = jest.fn();
  const createdWorkers = [];
  function NativeWorker(scriptUrl, options) {
    this.scriptUrl = scriptUrl;
    this.options = options;
    createdWorkers.push(this);
  }
  const globalObject = {
    Blob: TestBlob,
    URL: TestURL,
    Worker: NativeWorker,
    location: { href: pageUrl }
  };
  return { blobs, createdWorkers, globalObject, NativeWorker, TestURL };
};

describe('Moorhen worker bridge', () => {
  it('uses the inherited origin of a card frame with a same-origin asset deployment', async () => {
    expect.hasAssertions();
    const browser = createBrowser({ pageUrl: 'about:blank' });
    browser.globalObject.origin = 'http://localhost:8080';
    const fetchImpl = jest.fn();
    const cleanup = await installMoorhenWorkerBridge({
      assetUrl: 'http://localhost:8080/static/bundles/moorhen', globalObject: browser.globalObject, fetchImpl
    });
    expect(browser.globalObject.Worker).toBe(browser.NativeWorker);
    expect(fetchImpl).not.toHaveBeenCalled();
    cleanup();
  });

  it('does nothing when the worker is already same-origin', async () => {
    const browser = createBrowser({ pageUrl: 'http://localhost:3030/viewer/react/moorhen-proof/' });
    const fetchImpl = jest.fn();
    const cleanup = await installMoorhenWorkerBridge({
      assetUrl: 'http://localhost:3030/bundles/moorhen',
      globalObject: browser.globalObject,
      fetchImpl
    });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(browser.globalObject.Worker).toBe(browser.NativeWorker);
    cleanup();
  });

  it('resolves the shipped worker runtime and WASM relative to the asset origin', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../../../node_modules/moorhen/public/MoorhenAssets/wasm/CootWorker.js'), 'utf8');
    const self = { fetch: jest.fn(), importScripts: jest.fn() };
    const base = 'http://localhost:3030/bundles/moorhen/MoorhenAssets/wasm/';
    const fetch = self.fetch;
    const load = self.importScripts;
    const rewritten = rewriteMoorhenWorkerSource(source, { assetBaseUrl: base });
    expect(rewritten.endsWith(source)).toBe(true);
    new Function('self', 'URL', rewritten.slice(0, -source.length))(self, URL);
    self.fetch('./moorhen64.js');
    self.fetch('moorhen64.wasm');
    self.importScripts('blob:runtime');
    expect(fetch.mock.calls.map(call => call[0])).toStrictEqual([base + 'moorhen64.js', base + 'moorhen64.wasm']);
    expect(load).toHaveBeenCalledWith('blob:runtime');
  });

  it('intercepts only the cross-origin Coot worker and restores Worker during cleanup', async () => {
    const browser = createBrowser();
    const scripts = {
      'CootWorker.js':
        'importScripts("./moorhen64.js"),a="moorhen64.js";importScripts("./moorhen.js"),a="moorhen.js";r({onRuntimeInitialized:function(){}})',
      'moorhen64.js': 'self.runtime = 64;',
      'moorhen.js': 'self.runtime = 32;'
    };
    const fetchImpl = jest.fn(async url => ({
      ok: true,
      status: 200,
      text: async () => scripts[url.split('/').pop()]
    }));

    const cleanup = await installMoorhenWorkerBridge({
      assetUrl: 'http://localhost:3030/bundles/moorhen',
      globalObject: browser.globalObject,
      fetchImpl
    });
    const worker = new browser.globalObject.Worker('http://localhost:3030/bundles/moorhen/CootWorker.js', {
      name: 'coot'
    });
    const unrelatedWorker = new browser.globalObject.Worker('/other-worker.js');

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(worker.scriptUrl).toBe('blob:test-1');
    expect(unrelatedWorker.scriptUrl).toBe('/other-worker.js');
    expect(browser.blobs[0].source).toContain('self.fetch');

    cleanup();
    cleanup();
    expect(browser.globalObject.Worker).toBe(browser.NativeWorker);
    expect(browser.TestURL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });
});
