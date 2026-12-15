import { MoorhenViewerAdapter } from './MoorhenViewerAdapter';
import { MOORHEN_LIGAND_BATCH_SIZE as batchSize } from '../config/viewer';
import { NGL_VIEW_DEFAULT_VALUES } from '../components/nglView/constants';
import { asViewerAdapter } from './viewerAdapterFactory';
import { getMoorhenLigandFocus } from './moorhenAdapterUtils';
import { copyRepresentationSettingsList } from './representationState';
import { createCcp4Map } from './fixtures/ccp4Map';
import fs from 'fs';
import { runInNewContext } from 'vm';
import ts from 'typescript';
jest.mock('./contacts/createContactWorker', () => ({ __esModule: true, default: jest.fn() }));
import { loadNglObject, updateComponentRepresentation, deleteNglObject } from '../reducers/ngl/actions';
import nglReducers from '../reducers/ngl/nglReducers';
import { loadObject as loadViewerObject, deleteObject as deleteViewerObject } from '../reducers/ngl/dispatchActions';
import {
  MoorhenMap,
  MoorhenMolecule,
  MoleculeRepresentation as MoorhenMoleculeRepresentation,
  addMap,
  addMolecule,
  addVector,
  hideMap,
  removeMap,
  removeMolecule,
  removeVector,
  setClipStart,
  setClipEnd,
  setDoClip,
  setFogStart,
  setFogEnd,
  setHeight,
  setActiveMap,
  setAmbient,
  setDiffuse,
  setSpecular,
  setSpecularPower,
  setContourLevel,
  setMapAlpha,
  setMapColours,
  setMapRadius,
  setMapStyle,
  setNegativeMapColours,
  setOrigin,
  setPositiveMapColours,
  setQuat,
  setAutoClip,
  setAutoFog,
  setWidth,
  setZoom,
  setZoomWheelSensitivityFactor,
  showMap,
  showMolecule
} from 'moorhen/react-lib';

jest.mock('moorhen/react-lib', () => {
  const action = type => payload => ({ type, payload });
  const MockMoorhenMap = jest.fn();
  MockMoorhenMap.autoReadMtz = jest.fn();
  MockMoorhenMap.prototype.initialise = function() {
    return this.initialiseNative();
  };
  MockMoorhenMap.loadToCootFromMapData = jest.fn(async (data, name, isDifference, instance, id) => {
    const map = new MockMoorhenMap(instance);
    await map.readCootData(data, name, isDifference);
    map.uniqueId = id;
    await MockMoorhenMap.prototype.initialise.call(map);
    return map;
  });
  MockMoorhenMap.loadToCootFromMtzData = jest.fn();
  MockMoorhenMap.loadToCootFromMtzFile = jest.fn();

  return {
    MoorhenReduxStore: {},
    MoorhenMolecule: jest.fn(),
    MoleculeRepresentation: jest.fn(function(style, cid) {
      this.setParentMolecule = molecule => {
        Object.assign(this, molecule.testRepresentation, {
          style, cid, parentMolecule: molecule, visible: false, bondOptions: molecule.defaultBondOptions
        });
      };
    }),
    MoorhenMap: MockMoorhenMap,
    addMap: action('moorhen/addMap'),
    addMolecule: action('moorhen/addMolecule'),
    addVector: action('moorhen/addVector'),
    hideMap: action('moorhen/hideMap'),
    hideMolecule: action('moorhen/hideMolecule'),
    removeMap: action('moorhen/removeMap'),
    removeMolecule: action('moorhen/removeMolecule'),
    removeVector: action('moorhen/removeVector'),
    setActiveMap: action('moorhen/setActiveMap'),
    setAmbient: action('moorhen/setAmbient'),
    setDefaultBondSmoothness: action('moorhen/setDefaultBondSmoothness'),
    setDiffuse: action('moorhen/setDiffuse'),
    setSpecular: action('moorhen/setSpecular'),
    setSpecularPower: action('moorhen/setSpecularPower'),
    setClipEnd: action('moorhen/setClipEnd'),
    setClipStart: action('moorhen/setClipStart'),
    setDoClip: action('moorhen/setDoClip'),
    setContourLevel: action('moorhen/setContourLevel'),
    setFogEnd: action('moorhen/setFogEnd'),
    setFogStart: action('moorhen/setFogStart'),
    setHeight: action('moorhen/setHeight'),
    setMapAlpha: action('moorhen/setMapAlpha'),
    setMapColours: action('moorhen/setMapColours'),
    setMapRadius: action('moorhen/setMapRadius'),
    setMapStyle: action('moorhen/setMapStyle'),
    setNegativeMapColours: action('moorhen/setNegativeMapColours'),
    setOrigin: action('moorhen/setOrigin'),
    setPositiveMapColours: action('moorhen/setPositiveMapColours'),
    setQuat: action('moorhen/setQuat'),
    setAutoClip: action('moorhen/setAutoClip'),
    setAutoFog: action('moorhen/setAutoFog'),
    setWidth: action('moorhen/setWidth'),
    setZoom: action('moorhen/setZoom'),
    setUseWebGPU: action('moorhen/setUseWebGPU'),
    setZoomWheelSensitivityFactor: action('moorhen/setZoomWheelSensitivityFactor'),
    showMap: action('moorhen/showMap'),
    showMolecule: action('moorhen/showMolecule')
  };
});

const originalFetch = global.fetch;

// Exercise cleanup from the installed package. A mock delete that clears a Set
// cannot catch the difference between removing buffers and repainting the canvas.
const installedMapCleanup = () => {
  const sourceMap = JSON.parse(fs.readFileSync(require.resolve('moorhen/react-lib') + '.map', 'utf8'));
  const source =
    sourceMap.sourcesContent[sourceMap.sources.findIndex(name => name.endsWith('/src/utils/MoorhenMap.ts'))];
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }
  });
  const exports = {};
  const dependencies = name =>
    name.endsWith('/store')
      ? { setDisplayBuffers: payload => ({ type: 'glRef/setDisplayBuffers', payload }) }
      : {};
  // The installed class is trusted application code; its unrelated dependencies
  // are unused by these three cleanup methods.
  runInNewContext(compiled.outputText, { require: dependencies, exports });
  return exports.MoorhenMap.prototype;
};

// Execute the pinned controller, camera reconciler and slab math with a deterministic frame clock.
let installedSources;
const loadNativeModule = (suffix, dependencies = () => ({}), globals = {}) => {
  if (!installedSources) installedSources = JSON.parse(fs.readFileSync(require.resolve('moorhen/react-lib') + '.map', 'utf8'));
  const index = installedSources.sources.findIndex(name => name.endsWith(suffix));
  if (index < 0) throw Error(suffix);
  const compiled = ts.transpileModule(installedSources.sourcesContent[index], {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }
  });
  const exports = {};
  runInNewContext(compiled.outputText, { exports, require: dependencies, document, CustomEvent, ...globals });
  return exports;
};

const installedCameraAnimation = requestFrame => {
  const { quat } = require('gl-matrix');
  const path = loadNativeModule('/utils/cameraPath.ts', () => quat);
  const { CameraController } = loadNativeModule('/cameraController.ts', name =>
    name.endsWith('cameraPath') ? path : quat
  );
  const controller = new CameraController({
    origin: [1, 2, 3],
    quat: [0, 0, 0, -1],
    zoom: 0.5,
    eyeDistance: 250,
    clipFront: 8,
    clipBack: 21,
    fogFront: 8,
    fogBack: 21
  });
  let time = 0;
  const renderer = { cameraController: controller, cameraPumpHandle: null, applySlabToRenderer() {} };
  const native = loadNativeModule('/mgWebGLParts/cameraAnimations.ts', () => quat, {
    performance: { now: () => time },
    requestAnimationFrame: callback =>
      requestFrame(timestamp => {
        time = timestamp ?? time + 20;
        controller.tick(time / 1000);
        callback();
      })
  });
  for (const [field, key] of [
    ['origin', 'origin'],
    ['myQuat', 'quat'],
    ['zoom', 'zoom']
  ]) {
    Object.defineProperty(renderer, field, {
      get: () => controller.liveState[key],
      set: value => controller.writeLive({ [key]: value })
    });
  }
  renderer.setOriginOrientationAndZoomAnimated = (...args) =>
    native.setOriginOrientationAndZoomAnimated(renderer, ...args);
  return renderer;
};

const installedSceneRenderer = () => {
  const slab = loadNativeModule('/WebGLgComponents/slab.ts');
  const state = { eyeDistance: 250 };
  return {
    gl: {},
    fogClipOffset: 250,
    zoom: 1,
    drawScene() {},
    gl_clipPlane0: new Float32Array([0, 0, -1, 0]),
    gl_clipPlane1: new Float32Array([0, 0, 1, 0]),
    setCameraSlab(changes) {
      const result = slab.slabFromCamera(Object.assign(state, changes));
      this.gl_clipPlane0[3] = result.clipPlane0W;
      this.gl_clipPlane1[3] = result.clipPlane1W;
      this.gl_fog_start = result.fogStart;
      this.gl_fog_end = result.fogEnd;
    },
    set_clip_range(near, far) {
      this.setCameraSlab(slab.clipOffsets(near, far));
    },
    set_fog_range(near, far) {
      this.setCameraSlab(slab.fogOffsets(this.fogClipOffset, near, far));
    }
  };
};

const createStore = () => {
  const state = {
    sceneSettings: { origin: [1, 2, 3], zoom: 0.5, backgroundColor: [0, 0, 0, 1], defaultBondSmoothness: 2 },
    molecules: { visibleMolecules: [] },
    maps: [],
    mapContourSettings: { visibleMaps: [] },
    glRef: { origin: [1, 2, 3], quat: [0, 0, 0, -1], zoom: 0.5 }
  };

  const dispatch = jest.fn(action => {
    if (action.type === 'moorhen/setDefaultBondSmoothness') state.sceneSettings.defaultBondSmoothness = action.payload;
  });
  return { dispatch, getState: jest.fn(() => state), state };
};

const createNativeRepresentation = (id = 'rep-1') => ({
  uniqueId: id,
  style: 'CRs',
  visible: true,
  bondOptions: { smoothness: 2, width: 0.1 },
  m2tParams: { ballsStyleRadiusMultiplier: 1 },
  addColourRule: jest.fn(),
  applyColourRules: jest.fn(() => Promise.resolve()),
  buildBuffers: jest.fn(function() { this.buffers.push({ visible: true }); }),
  deleteBuffers: jest.fn(),
  draw: jest.fn(async function() { this.visible = true; this.buildBuffers(); }),
  hide: jest.fn(function() { this.visible = false; this.buffers?.forEach(buffer => { buffer.visible = false; }); }),
  redraw: jest.fn(() => Promise.resolve()),
  setBondOptions: jest.fn(),
  setColourRules: jest.fn(),
  setM2tParams: jest.fn(),
  setNonCustomOpacity: jest.fn(),
  setUseDefaultColourRules: jest.fn(),
  show: jest.fn(async function() { this.visible = true; this.buffers?.forEach(buffer => { buffer.visible = true; }); })
});

const createMolecule = (molNo = 1) => {
  const representation = createNativeRepresentation(`rep-${molNo}`);
  const molecule = {
    type: 'molecule',
    uniqueId: `molecule-${molNo}`,
    molNo: null,
    name: 'unnamed',
    representations: [],
    moleculeDiameter: 20,
    defaultBondOptions: { width: 0.1, atomRadiusBondRatio: 2, smoothness: 2 },
    defaultColourRules: [],
    testRepresentation: representation,
    drawSymmetry: jest.fn(async () => {}),
    drawBiomolecule: jest.fn(),
    buffersInclude: jest.fn(() => true),
    centreOn: jest.fn(() => Promise.resolve()),
    addDict: jest.fn(),
    delete: jest.fn(() => Promise.resolve()),
    forget: jest.fn(),
    isVisible: jest.fn(() => true),
    loadToCootFromFile: jest.fn(function() {
      this.molNo = molNo;
      return Promise.resolve(this);
    }),
    loadToCootFromString: jest.fn(function() {
      this.molNo = molNo;
      return Promise.resolve(this);
    }),
    loadToCootFromURL: jest.fn(function() {
      this.molNo = molNo;
      return Promise.resolve(this);
    }),
    mergeMolecules: jest.fn(() => Promise.resolve()),
    getAtoms: jest.fn(async () => 'ATOM\n'),
    setBackgroundColour: jest.fn()
  };
  return { molecule, representation };
};

const createMap = (molNo = 2) => ({
  type: 'map',
  uniqueId: `map-${molNo}`,
  molNo: null,
  name: 'unnamed',
  isDifference: false,
  showOnLoad: true,
  isOriginLocked: true,
  doCootContour: jest.fn(() => Promise.resolve()),
  setupContourBuffers: jest.fn(),
  hideMapContour: jest.fn(),
  centreOnMap: jest.fn(() => Promise.resolve()),
  delete: jest.fn(() => Promise.resolve()),
  initialiseNative: jest.fn(async () => {}),
  readCootData: jest.fn(function(data, name, isDifference) {
    this.molNo = molNo;
    this.isDifference = isDifference;
    return Promise.resolve(this);
  }),
  loadToCootFromMtzURL: jest.fn(function() {
    this.molNo = molNo;
    return Promise.resolve(this);
  })
});

const createAdapter = ({ molecule = createMolecule().molecule, map = createMap() } = {}) => {
  const store = createStore();
  const commandCentre = { current: { activeMessages: [], cootCommand: jest.fn() } };
  const canvas = document.createElement('canvas');
  canvas.toDataURL = jest.fn(() => 'data:image/png');
  const glRef = { current: { canvasRef: { current: canvas }, resize: jest.fn() } };
  MoorhenMolecule.mockImplementation(() => molecule);
  MoorhenMap.mockImplementation(() => map);

  return {
    adapter: new MoorhenViewerAdapter({
      instance: { store, commandCentre: commandCentre.current },
      commandCentre,
      glRef,
      store
    }),
    canvas,
    commandCentre,
    glRef,
    map,
    molecule,
    store
  };
};

describe('native bulk ligand loading', () => {
  const request = (adapter, name, representations) =>
    adapter.loadObject({
      target: { OBJECT_TYPE: 'LIGAND', name, sdf_info: name, colour: '#123456' },
      object_name: name,
      bulkLigand: true,
      representations
    });

  const batch = ({ failAfterPublish = false } = {}) => {
    const { adapter } = createAdapter();
    const instance = adapter.instance;
    const native = new Map();
    const original = jest.fn(async () => 'external representation');
    MoorhenMoleculeRepresentation.create = original;
    instance.getMolecule = id => native.get(id);
    const cootCommandList = jest.fn(async commands => ({
      data: {
        resultList: commands.map(({ commandArgs: [name] }) => ({
          result:
            name === 'invalid'
              ? { status: 'Exception' }
              : {
                  status: 'Completed',
                  result: { first: 'HETATM ' + name, second: 'dictionary ' + name }
                }
        }))
      }
    }));
    Object.assign(instance.commandCentre, { cootCommandList });
    instance.files = {
      batchLoadLigands: jest.fn(async sources => {
        const loaded = [],
          failed = [];
        await MoorhenMoleculeRepresentation.create({ molecule: { name: 'external', moorhenInstance: instance } });
        for (const { file, metadata } of sources) {
          if (metadata.observation === 'undrawn') {
            failed.push({ fileName: file.name, error: 'native drawing failed' });
            continue;
          }
          const { molecule } = createMolecule(native.size + 1);
          Object.assign(molecule, {
            name: file.name.slice(0, -4),
            moorhenInstance: instance,
            addDict: jest.fn(async () => {})
          });
          await MoorhenMoleculeRepresentation.create({ molecule });
          native.set(molecule.uniqueId, molecule);
          loaded.push({ fileName: file.name, uniqueID: molecule.uniqueId });
        }
        if (failAfterPublish) throw Error('file-loaded callback failed');
        return { loaded, failed };
      })
    };
    return { adapter, instance, native, original };
  };

  it('coalesces ready files, acknowledges partial failure, and orders removal after publication', async () => {
    expect.hasAssertions();
    const { adapter, instance, original, native } = batch();
    const rhsStyle = [{ type: 'licorice', params: { radiusSize: 0.11 }, lastKnownID: 'custom' }];
    const loading = ['one', 'invalid', 'two', 'undrawn'].map(name =>
      request(adapter, name, name === 'two' ? rhsStyle : undefined)
    );
    const removal = adapter.removeObjects('one');
    const results = await Promise.allSettled(loading);
    await removal;
    expect(results.map(result => result.status)).toStrictEqual(['fulfilled', 'rejected', 'fulfilled', 'rejected']);
    expect(results[3].reason.message).toBe('native drawing failed');
    expect(instance.files.batchLoadLigands).toHaveBeenCalledTimes(1);
    const [sources, options] = instance.files.batchLoadLigands.mock.calls[0];
    expect(sources.map(source => source.metadata.observation)).toStrictEqual(['one', 'two', 'undrawn']);
    expect(options.centre).toBe(false);
    expect(original).toHaveBeenCalledTimes(1);
    expect(MoorhenMoleculeRepresentation.create).toBe(original);
    expect(adapter.getObject('one')).toBeUndefined();
    const [one, two] = native.values();
    expect(one.delete).toHaveBeenCalledTimes(1);
    expect(one.addDict).toHaveBeenCalledWith('dictionary one');
    expect(two.addDict).toHaveBeenCalledWith('dictionary two');
    expect(adapter.getObject('two')).toBe(two);
    expect(results[0].value[0].params.radiusSize).toBe(0.2);
    expect(results[2].value[0]).toMatchObject({
      lastKnownID: 'custom',
      params: { color: '#123456', radiusSize: 0.11 }
    });
    await adapter.destroy();
    expect(two.delete).toHaveBeenCalledTimes(1);
  });

  it('matches each bulk ligand PDB to its own bromine dictionary before publication', async () => {
    expect.hasAssertions();
    const { adapter, instance } = batch();
    const pdb = 'HETATM   11 Br1  UNL     1      -7.178 -71.862 -18.030  1.00  0.00          BR  ';
    const dictionaries = ['UNL BR1 Br BR', 'UNL Br1 Br BR'];
    instance.commandCentre.cootCommandList.mockResolvedValueOnce({
      data: {
        resultList: dictionaries.map(second => ({ result: { status: 'Completed', result: { first: pdb, second } } }))
      }
    });
    const sdf =
      'ligand\n  Fragalysis\n\n  1  0  0  0  0  0            999 V2000\n   -7.1783  -71.8622  -18.0296  Br\nM  END';
    const names = ['hit', 'inspiration'];
    await Promise.all(
      names.map(name =>
        adapter.loadObject({ target: { name, OBJECT_TYPE: 'LIGAND', sdf_info: sdf }, bulkLigand: true })
      )
    );
    const [sources] = instance.files.batchLoadLigands.mock.calls[0];
    const coordinates = await Promise.all(
      sources.map(
        ({ file }) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
          })
      )
    );
    expect(coordinates).toStrictEqual([pdb.replace('Br1', 'BR1'), pdb]);
    names.forEach((name, i) => {
      expect(adapter.getObject(name).addDict).toHaveBeenCalledWith(dictionaries[i]);
      expect(adapter.contactInputs.get(adapter.getObject(name))).toStrictEqual({ sdf });
    });
    await adapter.destroy();
  });

  it('sends full groups immediately, collects downloads during an active batch, and flushes a partial tail', async () => {
    expect.hasAssertions();
    jest.useFakeTimers();
    const { adapter, instance } = batch();
    const load = instance.files.batchLoadLigands.getMockImplementation();
    let releaseFirst;
    const firstBatch = new Promise(resolve => {
      releaseFirst = resolve;
    });
    instance.files.batchLoadLigands.mockImplementationOnce(async (...args) => {
      await firstBatch;
      return load(...args);
    });
    try {
      const twoFullBatches = 2 * batchSize;
      const pending = Array.from({ length: twoFullBatches + 3 }, (_, i) => request(adapter, `ligand-${i}`));
      const sizes = () => instance.files.batchLoadLigands.mock.calls.map(([sources]) => sources.length);
      await jest.advanceTimersByTimeAsync(0);
      expect(sizes()).toStrictEqual([batchSize]);
      await jest.advanceTimersByTimeAsync(200);
      expect(sizes()).toStrictEqual([batchSize]);
      releaseFirst();
      await pending[0];
      expect(adapter.objectsByName.size).toBe(Math.min(batchSize, 20));
      await jest.advanceTimersByTimeAsync(30);
      await Promise.all(pending.slice(0, twoFullBatches));
      expect(sizes()).toStrictEqual([batchSize, batchSize]);
      await jest.runAllTimersAsync();
      await Promise.all(pending);
      expect(sizes()).toStrictEqual([batchSize, batchSize, 3]);
      expect(adapter.objectsByName.size).toBe(pending.length);
    } finally {
      releaseFirst();
      jest.useRealTimers();
    }
  });

  it('rejects waiting coordinates on teardown without starting their native batch', async () => {
    expect.hasAssertions();
    const { adapter, instance } = batch();
    const pending = request(adapter, 'waiting');
    expect(adapter.batchQueue).toHaveLength(1);
    await Promise.all([expect(pending).rejects.toThrow('destroyed'), adapter.destroy()]);
    expect(instance.files.batchLoadLigands).not.toHaveBeenCalled();
  });

  it('disposes published molecules when the native API throws after drawing', async () => {
    expect.hasAssertions();
    const { adapter, original, native } = batch({ failAfterPublish: true });
    await expect(request(adapter, 'one')).rejects.toThrow('file-loaded callback failed');
    expect([...native.values()][0].delete).toHaveBeenCalledTimes(1);
    expect(adapter.getObject('one')).toBeUndefined();
    expect(MoorhenMoleculeRepresentation.create).toBe(original);
  });
});

describe('moorhen scene settings', () => {
  it('enables native clipping for the initial planes and for edits to either plane', async () => {
    expect.hasAssertions();
    const { adapter, store } = createAdapter();
    // The beta's General scene starts with the renderer's clipping switch off.
    store.state.sceneSettings.doClip = false;
    try {
      adapter.setParameters(NGL_VIEW_DEFAULT_VALUES);
      expect(store.dispatch).toHaveBeenCalledWith(setDoClip(true));
      for (const edit of [{ clipNear: 65 }, { clipFar: 70 }]) {
        store.dispatch.mockClear();
        adapter.setParameters(edit);
        expect(store.dispatch).toHaveBeenCalledWith(setDoClip(true));
      }
      store.dispatch.mockClear();
      adapter.setParameters({ clipNear: 65, clipFar: 70, fogFar: 90 });
      expect(store.dispatch).not.toHaveBeenCalledWith(setDoClip(true));
    } finally {
      await adapter.destroy();
    }
  });

  it('drains a native background redraw before deleting its molecule and skips callbacks queued after disposal starts', async () => {
    expect.hasAssertions();
    const molecule = createMolecule().molecule;
    const buffer = { visible: true, parentObject: molecule };
    molecule.buffers = [buffer];
    let finishRedraw;
    const redrawFinished = new Promise(resolve => {
      finishRedraw = resolve;
    });
    let redrawStarted;
    const started = new Promise(resolve => {
      redrawStarted = resolve;
    });
    const redraw = jest.fn(async () => {
      redrawStarted();
      await redrawFinished;
      molecule.buffers.push({ visible: true, parentObject: molecule });
    });
    molecule.redrawRepresentation = redraw;
    molecule.delete.mockImplementation(async () => {
      molecule.buffers.length = 0;
    });
    const { adapter, store } = createAdapter({ molecule });
    await adapter.createNativeMolecule('ATOM\n', 'ligand', { fromString: true });
    adapter.registerObject(molecule, 'ligand');
    try {
      const activeRedraw = molecule.redrawRepresentation('rep-1');
      await started;
      const removal = adapter.removeObjects('ligand');
      await Promise.resolve();
      await Promise.resolve();
      const lateRedraw = molecule.redrawRepresentation('rep-1');
      expect(molecule.delete).not.toHaveBeenCalled();
      expect(adapter.getObjects('ligand')).toStrictEqual([molecule]);
      expect(store.dispatch).not.toHaveBeenCalledWith(removeMolecule(molecule));
      finishRedraw();
      await Promise.all([activeRedraw, lateRedraw, removal]);
      await molecule.redrawRepresentation('rep-1');
      await adapter.removeObjects('ligand');
      expect(redraw).toHaveBeenCalledTimes(1);
      expect(molecule.delete).toHaveBeenCalledTimes(1);
      expect(molecule.buffers).toStrictEqual([]);
      expect(adapter.getObjects('ligand')).toStrictEqual([]);
      expect(store.dispatch).toHaveBeenCalledWith(removeMolecule(molecule));
      expect(buffer.parentObject).toBe(molecule);
    } finally {
      finishRedraw();
      await adapter.destroy();
    }
  });

  it('merges individual drawer changes and applies legacy percentages through the installed native range setters', async () => {
    expect.hasAssertions();
    const { adapter, glRef, store } = createAdapter();
    const renderer = installedSceneRenderer(() => {});
    const drawScene = jest.spyOn(renderer, 'drawScene');
    glRef.current = renderer;
    store.state.glRef.displayBuffers = [{ triangleVertices: [[-20, 0, 0, 20, 0, 0]] }];
    try {
      adapter.setParameters({
        backgroundColor: 'white',
        clipNear: 0,
        clipFar: 100,
        clipDist: '5',
        fogNear: 0,
        fogFar: 100
      });
      expect(renderer.background_colour).toStrictEqual([1, 1, 1, 1]);
      expect(store.dispatch).toHaveBeenCalledWith(setAutoClip(false));
      expect(store.dispatch).toHaveBeenCalledWith(setClipStart(20));
      expect(store.dispatch).toHaveBeenCalledWith(setClipEnd(20));
      expect(store.dispatch).toHaveBeenCalledWith(setFogStart(230));
      expect(store.dispatch).toHaveBeenCalledWith(setFogEnd(270));
      expect(renderer.gl_clipPlane0[3]).toBe(-230);
      expect(renderer.gl_clipPlane1[3]).toBe(270);
      expect(renderer.gl_fog_start).toBe(230);
      adapter.setParameters({ clipNear: 75, fogNear: 40 });
      expect(renderer.gl_clipPlane0[3]).toBe(-260);
      expect(renderer.gl_clipPlane1[3]).toBe(270);
      expect(renderer.gl_fog_start).toBe(246);
      adapter.setParameters({ clipDist: '', clipFar: 'invalid' });
      expect(adapter.sceneParameters.clipDist).toBe(5);
      expect(adapter.sceneParameters.clipFar).toBe(100);
      expect(renderer.gl_clipPlane1[3]).toBe(270);
      store.dispatch.mockClear();
      drawScene.mockClear();
      adapter.setParameters({ backgroundColor: 'white', clipNear: 75, fogNear: 40 });
      expect(store.dispatch).not.toHaveBeenCalled();
      expect(drawScene).not.toHaveBeenCalled();
    } finally {
      await adapter.destroy();
    }
  });

  it('keeps drawer planes during native zoom frames, updates geometry bounds, and restores the original draw on teardown', async () => {
    expect.hasAssertions();
    const { adapter, glRef, store } = createAdapter();
    const renderer = installedSceneRenderer();
    const painted = [];
    jest
      .spyOn(renderer, 'drawScene')
      .mockImplementation(() => painted.push([renderer.gl_clipPlane0[3], renderer.gl_fog_start, renderer.gl_fog_end]));
    const originalDraw = renderer.drawScene;
    glRef.current = renderer;
    store.state.glRef.displayBuffers = [{ triangleVertices: [[-20, 0, 0, 20, 0, 0]] }];
    try {
      adapter.setParameters({ clipNear: 0, clipFar: 100, clipDist: 5, fogNear: 0, fogFar: 100 });
      painted.length = 0;
      for (const zoom of [1, 0.75, 0.5]) {
        renderer.zoom = zoom;
        renderer.drawScene();
      }
      expect(painted).toStrictEqual([
        [-230, 230, 270],
        [-230, 230, 270],
        [-230, 230, 270]
      ]);
      store.state.glRef.displayBuffers = [{ triangleVertices: [[-10, 0, 0, 10, 0, 0]] }];
      renderer.drawScene();
      expect(renderer.gl_clipPlane0[3]).toBe(-240);
      expect(renderer.gl_fog_start).toBe(240);
      // A native manual edit is still effective until the view/drawer changes.
      renderer.set_clip_range(-3, 8);
      renderer.set_fog_range(230, 255);
      store.dispatch.mockClear();
      for (const [backgroundColor, channel] of [['#ededed', 237 / 255], ['black', 0]]) {
        adapter.setParameters({ backgroundColor });
        expect(renderer.background_colour).toStrictEqual([channel, channel, channel, 1]);
        expect(renderer.gl_clipPlane0[3]).toBe(-247);
        expect(renderer.gl_clipPlane1[3]).toBe(258);
        expect(renderer.gl_fog_start).toBe(230);
        expect(renderer.gl_fog_end).toBe(255);
      }
      expect(store.dispatch).not.toHaveBeenCalled();
      renderer.drawScene();
      expect(renderer.gl_clipPlane0[3]).toBe(-247);
    } finally {
      await adapter.destroy();
    }
    expect(renderer.drawScene).toBe(originalDraw);
    store.dispatch.mockClear();
    document.dispatchEvent(new CustomEvent('zoomChanged'));
    expect(store.dispatch).not.toHaveBeenCalled();
  });
});

describe('snapshot camera animation', () => {
  let frames;
  let nextFrame;
  const advance = timestamp => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(callback => callback(timestamp));
  };
  const camera = () => {
    const fixture = createAdapter();
    const { adapter, glRef, store, canvas } = fixture;
    const renderer = installedCameraAnimation(callback => requestAnimationFrame(callback));
    Object.assign(renderer, {
      origin: [1, 2, 3],
      myQuat: new Float32Array([0, 0, 0, -1]),
      zoom: 0.5,
      canvasRef: { current: canvas },
      drawScene: jest.fn(),
      handleOriginUpdated: jest.fn(() => document.dispatchEvent(new CustomEvent('originUpdate')))
    });
    glRef.current = renderer;
    store.dispatch.mockImplementation(action => {
      const key = { 'moorhen/setOrigin': 'origin', 'moorhen/setQuat': 'quat', 'moorhen/setZoom': 'zoom' }[action.type];
      if (key) store.state[key === 'quat' ? 'glRef' : 'sceneSettings'][key] = action.payload;
    });
    store.dispatch.mockClear();
    return { ...fixture, renderer };
  };

  // Isolate RAF scheduling and restore globals after each test.
  // eslint-disable-next-line jest/no-hooks
  beforeEach(() => {
    frames = new Map();
    nextFrame = 0;
    jest.spyOn(global, 'requestAnimationFrame').mockImplementation(callback => {
      frames.set(++nextFrame, callback);
      return nextFrame;
    });
    jest.spyOn(global, 'cancelAnimationFrame').mockImplementation(id => frames.delete(id));
  });

  // Restore the globals installed for each test.
  // eslint-disable-next-line jest/no-hooks
  afterEach(() => jest.restoreAllMocks());

  it('keeps the ligand fit as the camera destination while native clip and fog updates draw intermediate frames', async () => {
    expect.hasAssertions();
    const { adapter, renderer, store, molecule } = camera();
    const { clipOffsets, fogOffsets } = loadNativeModule('/WebGLgComponents/slab.ts');
    const controller = renderer.cameraController;
    renderer.set_clip_range = (near, far) => controller.writeLive(clipOffsets(near, far));
    renderer.set_fog_range = (near, far) => controller.writeLive(fogOffsets(250, near, far));
    const echoViewToStore = jest.fn(() => {
      store.dispatch(setOrigin([...renderer.origin]));
      store.dispatch(setZoom(renderer.zoom));
    });
    renderer.echoViewToStore = echoViewToStore;
    const unsubscribe = controller.subscribe(() => renderer.echoViewToStore());
    try {
      adapter.setParameters({ clipNear: 0, clipFar: 100, clipDist: 5, fogNear: 0, fogFar: 100 });
      const origin = [-5, -14, -4];
      molecule.centreOn.mockImplementation(async () => store.dispatch(setOrigin(origin)));
      molecule.moleculeDiameter = 10;
      adapter.centerZoomScaleByObject.set(molecule, 1.8);
      await adapter.centerOn(molecule);
      const zoom = 0.45;
      const scene = store.state.sceneSettings;
      renderer.setOriginOrientationAndZoomAnimated(scene.origin, renderer.myQuat, scene.zoom);
      advance(0);
      advance(125);
      expect(renderer.origin).not.toEqual(origin);
      expect(store.state.sceneSettings).toMatchObject({ origin, zoom });
      advance(300);
      await Promise.resolve();
      expect(renderer.origin).toEqual(origin);
      expect(renderer.zoom).toBeCloseTo(zoom);
      // A real camera edit must still reach the store after centering.
      controller.writeLive({ origin: [9, 8, 7] });
      expect(store.state.sceneSettings.origin).toEqual([9, 8, 7]);
    } finally {
      unsubscribe();
      await adapter.destroy();
    }
    expect(renderer.echoViewToStore).toBe(echoViewToStore);
  });

  it('uses elapsed time across irregular frames and publishes the final camera only after drawing', async () => {
    expect.hasAssertions();
    const { adapter, renderer, store } = camera();
    const changed = jest.fn();
    adapter.addOrientationChangeHandler(changed);
    const pending = adapter.animateOrientation([0, 0, -1, 0, 11, 12, 13, 1.5], 400);
    advance(1000);
    advance(1100);
    expect(renderer.origin[0]).toBeCloseTo(2.5625);
    advance(1200);
    expect(renderer.origin).toStrictEqual([6, 7, 8]);
    expect(renderer.zoom).toBe(1);
    expect(renderer.myQuat[2]).toBeCloseTo(-Math.SQRT1_2);
    expect(renderer.myQuat[3]).toBeCloseTo(-Math.SQRT1_2);
    expect(adapter.getOrientation().origin).toStrictEqual([6, 7, 8]);
    expect(store.dispatch).not.toHaveBeenCalled();
    advance(1390);
    expect(renderer.animating).toBe(true);
    advance(1437);
    expect(await pending).toStrictEqual({ status: 'completed' });
    expect(renderer.origin).toStrictEqual([11, 12, 13]);
    expect({ ...store.state.glRef, ...store.state.sceneSettings }).toMatchObject({ origin: [11, 12, 13], quat: [0, 0, -1, 0], zoom: 1.5 });
    expect(store.state.sceneSettings.origin).not.toBe(renderer.origin);
    expect(renderer.animating).toBe(false);
    expect(frames.size).toBe(0);
    expect(changed).toHaveBeenCalledTimes(2);
    adapter.removeOrientationChangeHandler(changed);
  });

  it('takes the shortest quaternion arc and preserves fitted zoom for a legacy NGL matrix', async () => {
    expect.hasAssertions();
    const { adapter, renderer } = camera();
    const pending = adapter.animateOrientation({ quat4: [0, 0, 0, 1], origin: [2, 3, 4] });
    advance(0);
    advance(200);
    expect(Array.from(renderer.myQuat)).toStrictEqual([0, 0, 0, -1]);
    advance(400);
    await pending;
    const legacy = adapter.animateOrientation([50, 0, 0, 0, 0, 50, 0, 0, 0, 0, 50, 0, -4, -5, -6, 1]);
    advance(500);
    advance(900);
    await legacy;
    expect(renderer.origin).toStrictEqual([-4, -5, -6]);
    expect(renderer.zoom).toBe(0.5);
  });

  it('does not wait for the duration when the camera is already at the destination', async () => {
    expect.hasAssertions();
    const { adapter, renderer } = camera();
    const pending = adapter.animateOrientation({ origin: [1, 2, 3], quat4: [0, 0, 0, 1], zoom: 0.5 });
    advance(0);
    expect(await pending).toStrictEqual({ status: 'completed' });
    expect(renderer.drawScene).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });

  it('blocks native store subscribers until the complete displayed camera has been published', async () => {
    expect.hasAssertions();
    const { adapter, renderer, store } = camera();
    const dispatch = store.dispatch.getMockImplementation();
    store.dispatch.mockImplementation(action => {
      dispatch(action);
      const state = { ...store.state.glRef, ...store.state.sceneSettings };
      renderer.setOriginOrientationAndZoomAnimated(state.origin, state.quat, state.zoom);
    });
    const pending = adapter.animateOrientation({ origin: [11, 12, 13], zoom: 1.5 });
    advance(0);
    advance(400);
    await pending;
    expect(frames.size).toBe(0);
    expect(renderer.animating).toBe(false);
    expect(store.state.sceneSettings.origin).toStrictEqual(renderer.origin);
  });

  it('invalidates already queued native frames and ignores native store animation requests during the transition', async () => {
    expect.hasAssertions();
    const { adapter, renderer } = camera();
    renderer.setOriginOrientationAndZoomAnimated([100, 100, 100], [0, 0, 0, -1], 10);
    advance(0);
    const actual = [...renderer.origin];
    const pending = adapter.animateOrientation({ origin: [11, 12, 13], zoom: 1.5 });
    renderer.setOriginOrientationAndZoomAnimated([-100, -100, -100], [0, 0, 0, -1], 20);
    advance(10);
    expect(renderer.origin).toStrictEqual(actual);
    advance(410);
    await pending;
    advance(500);
    expect(renderer.origin).toStrictEqual([11, 12, 13]);
    expect(frames.size).toBe(0);
    // Ordinary native camera requests still work after releasing ownership.
    renderer.setOriginOrientationAndZoomAnimated([20, 21, 22], [0, 0, 0, -1], 2);
    for (let i = 0; i < 20; i++) advance(600 + i * 16);
    expect(renderer.origin).toStrictEqual([20, 21, 22]);
  });

  it('starts a replacement from the displayed camera and settles the superseded promise', async () => {
    expect.hasAssertions();
    const { adapter, renderer } = camera();
    const first = adapter.animateOrientation({ origin: [11, 12, 13] });
    advance(0);
    advance(200);
    const second = adapter.animateOrientation({ origin: [-4, -3, -2] });
    expect(await first).toStrictEqual({ status: 'cancelled' });
    advance(220);
    expect(renderer.origin).toStrictEqual([6, 7, 8]);
    advance(620);
    expect(await second).toStrictEqual({ status: 'completed' });
    expect(renderer.origin).toStrictEqual([-4, -3, -2]);
  });

  it.each(['pointerdown', 'wheel', 'keydown'])('lets %s stop motion without forcing the destination', async event => {
    expect.hasAssertions();
    const { adapter, renderer, canvas, store } = camera();
    const pending = adapter.animateOrientation({ origin: [11, 12, 13] });
    advance(0);
    advance(200);
    canvas.dispatchEvent(new Event(event));
    expect(await pending).toStrictEqual({ status: 'interrupted' });
    expect(store.state.sceneSettings.origin).toStrictEqual([6, 7, 8]);
    renderer.origin = [2, 4, 6];
    advance(500);
    expect(renderer.origin).toStrictEqual([2, 4, 6]);
    expect(frames.size).toBe(0);
  });

  it('settles aborted and destroyed transitions and cancels their remaining frames', async () => {
    expect.hasAssertions();
    const { adapter, renderer } = camera();
    const controller = new AbortController();
    const pending = adapter.animateOrientation({ origin: [11, 12, 13] }, 400, { signal: controller.signal });
    advance(0);
    controller.abort();
    expect(await pending).toStrictEqual({ status: 'cancelled' });
    const next = adapter.animateOrientation({ origin: [30, 30, 30] });
    await adapter.destroy();
    expect(await next).toStrictEqual({ status: 'destroyed' });
    advance(500);
    expect(renderer.origin).toStrictEqual([1, 2, 3]);
    expect(frames.size).toBe(0);
  });

  it('propagates drawing errors and releases camera ownership', async () => {
    expect.hasAssertions();
    const { adapter, renderer } = camera();
    renderer.drawScene.mockImplementationOnce(() => {
      throw new Error('Draw failed');
    });
    const pending = adapter.animateOrientation({ origin: [11, 12, 13] });
    advance(0);
    await expect(pending).rejects.toThrow('Draw failed');
    expect(renderer.animating).toBe(false);
    expect(adapter.orientationAnimation).toBeNull();
    expect(frames.size).toBe(0);
  });
});

describe('MoorhenViewerAdapter Stage 18 parity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('prepares the first view only after native animation and pending loads finish, using the latest camera', async () => {
    expect.hasAssertions();
    const { adapter, glRef, store, commandCentre } = createAdapter();
    const frames = [];
    const renderer = installedCameraAnimation(callback => frames.push(callback));
    const drawScene = jest.fn();
    Object.assign(renderer, {
      origin: [1, 2, 3], myQuat: [0, 0, 0, -1], zoom: 0.5,
      drawScene, handleOriginUpdated: jest.fn(),
      setOrigin: jest.fn(function(origin) { this.origin = origin; }),
      setZoom: jest.fn(function(zoom) { this.zoom = zoom; }),
      setQuat: jest.fn(function(quat) { this.myQuat = quat; this.drawScene(); })
    });
    glRef.current = renderer;
    store.state.sceneSettings.origin = [10, 20, 30];
    renderer.setOriginOrientationAndZoomAnimated([10, 20, 30], [0, 0, 0, -1], 0.5);
    expect(adapter.prepareInitialView()).toBe(false);
    expect(renderer.setOrigin).not.toHaveBeenCalled();

    // The ligand's fitted camera supersedes the protein while its tween runs.
    store.state.sceneSettings.origin = [40, 50, 60];
    store.state.sceneSettings.zoom = 0.2;
    renderer.setOriginOrientationAndZoomAnimated([40, 50, 60], [0, 0, 0, -1], 0.2);
    frames.shift()();
    expect(adapter.prepareInitialView()).toBe(false);
    while (frames.length) frames.shift()();
    await Promise.resolve();
    await Promise.resolve();
    expect(renderer.animating).toBe(false);
    expect(renderer.origin).toStrictEqual([40, 50, 60]);

    let finishLoad;
    const pending = adapter.runObjectOperation('late-map', () => new Promise(resolve => { finishLoad = resolve; }));
    expect(adapter.prepareInitialView()).toBe(false);
    finishLoad();
    await pending;
    commandCentre.current.activeMessages.push({ id: 'contour' });
    expect(adapter.prepareInitialView()).toBe(false);
    commandCentre.current.activeMessages = [];
    // A store change between native animation and first reveal still needs reconciling.
    renderer.origin = [39, 50, 60];
    expect(adapter.prepareInitialView()).toBe(false);
    expect(renderer.setOrigin).toHaveBeenCalledWith([40, 50, 60], false, false);
    expect(renderer.zoom).toBe(0.2);
    expect(drawScene).toHaveBeenCalled();
    expect(adapter.prepareInitialView()).toBe(true);
    expect(frames).toHaveLength(0);
    expect(renderer.setOrigin).toHaveBeenCalledTimes(1);
    adapter.destroyed = true;
    expect(adapter.prepareInitialView()).toBe(false);
  });

  it('uses WebGL and paints the selected background when native settings or a late canvas arrive', async () => {
    const store = createStore();
    store.state.sceneSettings.useWebGPU = true;
    const glRef = { current: null };
    const adapter = new MoorhenViewerAdapter({
      commandCentre: { current: {} },
      glRef,
      store,
      containerElement: { clientWidth: 400, clientHeight: 300 }
    });
    expect(store.dispatch).toHaveBeenCalledWith({ type: 'moorhen/setUseWebGPU', payload: false });
    const draw = jest.fn(function() { return this.background_colour; });
    const renderer = { resize: jest.fn(), drawScene: draw, background_colour: [1, 1, 1, 1] };
    glRef.current = renderer;
    adapter.resize();
    expect(draw.mock.results[0].value).toEqual([0, 0, 0, 1]);
    adapter.setParameters({ backgroundColor: '#804020' });
    renderer.background_colour = [1, 1, 1, 1];
    expect(renderer.drawScene()).toEqual([128 / 255, 64 / 255, 32 / 255, 1]);
    await adapter.destroy();
    expect(renderer.drawScene).toBe(draw);
  });

  it('honours smoothness chosen after startup and per-representation radius overrides', async () => {
    const { adapter, store, molecule } = createAdapter();
    expect(store.state.sceneSettings.defaultBondSmoothness).toBe(1);
    store.state.sceneSettings.defaultBondSmoothness = 2;
    const [handle] = await adapter.loadObject({
      target: { OBJECT_TYPE: 'HIT_PROTEIN', name: 'saved-sidechains', prot_url: 'ATOM\n' },
      representations: [{ type: 'line', params: { atomRadiusBondRatio: 1.6, linewidth: 2.4 } }]
    });
    expect(molecule.defaultBondOptions).toMatchObject({ atomRadiusBondRatio: 1, smoothness: 2 });
    expect(handle.nativeRepresentation.setBondOptions).toHaveBeenCalledWith(
      expect.objectContaining({ atomRadiusBondRatio: 1.6, smoothness: 2, width: 0.12 })
    );
    await adapter.destroy();
  });

  it('requires a runtime and is recovered by the generic adapter factory', () => {
    expect(() => new MoorhenViewerAdapter()).toThrow('requires commandCentre, glRef and store');
    const { adapter, store, glRef } = createAdapter();

    expect(asViewerAdapter(adapter.getNativeViewer())).toBe(adapter);
    expect(asViewerAdapter(adapter)).toBe(adapter);
    expect(glRef.current.background_colour).toStrictEqual([0, 0, 0, 1]);
    expect(store.dispatch).toHaveBeenCalledWith(setDiffuse([1, 1, 1, 1]));
    expect(store.dispatch).toHaveBeenCalledWith(setSpecular([0, 0, 0, 1]));
    expect(store.dispatch).toHaveBeenCalledWith(setAmbient([0.2, 0.2, 0.2, 1]));
    expect(store.dispatch).toHaveBeenCalledWith(setSpecularPower(1));
    expect(store.dispatch).toHaveBeenCalledWith(setZoomWheelSensitivityFactor(8));
  });

  it('keeps native scene and canvas dimensions in sync as Designs opens and closes without changing the camera', () => {
    expect.hasAssertions();
    const { adapter, store, glRef } = createAdapter();
    const dimensions = { clientWidth: 1400, clientHeight: 900 };
    adapter.containerElement = { current: dimensions };
    const camera = adapter.getOrientation();
    const drawScene = jest.fn();
    Object.assign(glRef.current, { drawScene });
    store.dispatch.mockImplementation(action => {
      if (action.type === setWidth().type) store.state.sceneSettings.width = action.payload;
      if (action.type === setHeight().type) store.state.sceneSettings.height = action.payload;
    });

    [
      [1400, 900],
      [950, 900],
      [1400, 900],
      [1200, 760]
    ].forEach(([width, height]) => {
      Object.assign(dimensions, { clientWidth: width, clientHeight: height });
      adapter.resize();
      expect(store.state.sceneSettings).toMatchObject({ width, height });
      expect(glRef.current.resize).toHaveBeenLastCalledWith(width, height);
      expect(adapter.getOrientation()).toStrictEqual(camera);
    });
    expect(drawScene).toHaveBeenCalledTimes(4);

    store.dispatch.mockClear();
    adapter.resize();
    expect(store.dispatch).not.toHaveBeenCalled();
    // A portal move can briefly detach the panel; do not overwrite the usable
    // dimensions with a 1x1 canvas or change the projection during that interval.
    Object.assign(dimensions, { clientWidth: 0, clientHeight: 0 });
    adapter.resize();
    expect(store.dispatch).not.toHaveBeenCalled();
    expect(glRef.current.resize).toHaveBeenCalledTimes(5);
    expect(drawScene).toHaveBeenCalledTimes(5);
    expect(store.state.sceneSettings).toMatchObject({ width: 1200, height: 760 });
  });

  it('frees the Gemmi model after the individual reader rejects a ligand', async () => {
    expect.hasAssertions();
    const { adapter, molecule } = createAdapter();
    Object.assign(molecule, { forget: jest.fn() });
    molecule.loadToCootFromString.mockRejectedValueOnce(Error('invalid coordinates'));
    await expect(adapter.loadMolecule('invalid', { fromString: true })).rejects.toThrow('invalid coordinates');
    expect(molecule.forget).toHaveBeenCalledTimes(1);
    expect(molecule.delete).not.toHaveBeenCalled();
  });

  it('drains owned work before the beta provider closes its worker, including repeated cleanup', async () => {
    expect.hasAssertions();
    const { store, glRef, commandCentre } = createAdapter();
    const cleanup = jest.fn();
    const instance = { store, cleanup };
    const adapter = new MoorhenViewerAdapter({ instance, commandCentre, glRef });
    let complete;
    adapter.runObjectOperation('in flight', () => new Promise(resolve => { complete = resolve; }));
    const first = instance.cleanup();
    expect(instance.cleanup()).toBe(first);
    expect(cleanup).not.toHaveBeenCalled();
    complete();
    await first;
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('loads a versionless MDL counts line through the coordinate-preserving MOL reader', async () => {
    expect.hasAssertions();
    const { adapter, molecule } = createAdapter();
    const sdf = '2AN\n  ModelServer 0.9.13\n\n  1  0  0  0  0  0  0  0  0  0  0\n    1.0000    2.0000    3.0000 C\nM  END\n';
    await adapter.loadMolecule(sdf, { name: 'reference', fromString: true });
    expect(molecule.loadToCootFromFile).toHaveBeenCalledWith(expect.objectContaining({ name: 'reference.mol' }));
    expect(molecule.loadToCootFromString).not.toHaveBeenCalled();
  });

  it('matches mixed two-letter atom names to each design or hit dictionary before drawing', async () => {
    expect.hasAssertions();
    const { adapter, commandCentre } = createAdapter();
    const sdf = [
      'ligand',
      '  Fragalysis',
      '',
      '  3  2  0  0  0  0            999 V2000',
      '   -7.1783  -71.8622  -18.0296 Cl',
      '   -8.7393  -71.2607  -18.4085 C',
      '   -9.2250  -69.6650  -17.7600 Se',
      '  1  2  1  0',
      '  2  3  1  0',
      'M  END'
    ].join('\n');
    const chlorine = 'HETATM   11 Cl1  UNL     1      -7.178 -71.862 -18.030  1.00  0.00          CL  ';
    const selenium = 'HETATM   12 Se12 UNL     1      -9.225 -69.665 -17.760  1.00  0.00          SE  ';
    const carbon = 'HETATM    7 Ca1  UNL     1      -8.739 -71.261 -18.409  1.00  0.00           C  ';
    const pdb = [chlorine, selenium, carbon].join('\r\n');
    const dictionaries = [
      'UNL CL1 Cl CL\nUNL SE12 Se SE\nUNL CA1 Ca CA',
      '# CL1\nUNL Cl1 Cl CL\nUNL SE12 Se SE\nUNL CA1 Ca CA'
    ];
    const convert = commandCentre.current.cootCommand;
    for (const [index, name] of ['design-445', 'inspiration-3'].entries()) {
      const { molecule, representation } = createMolecule(index);
      MoorhenMolecule.mockImplementationOnce(() => molecule);
      convert.mockResolvedValueOnce({
        data: { result: { status: 'Completed', result: { first: pdb, second: dictionaries[index] } } }
      });
      await adapter.loadObject({
        target: { name, OBJECT_TYPE: 'LIGAND', sdf_info: sdf },
        markAsRightSideLigand: index === 0
      });
      expect(convert).toHaveBeenLastCalledWith(
        { command: 'mol_text_to_pdb', commandArgs: [sdf, 'UNL', 10, 100, true, false], returnType: 'str_str_pair' },
        true
      );
      const expected = [
        index === 0 ? chlorine.replace('Cl1', 'CL1') : chlorine,
        selenium.replace('Se12', 'SE12'),
        carbon
      ];
      expect(molecule.loadToCootFromString).toHaveBeenCalledWith(expected.join('\r\n'), name + '.mol');
      expect(molecule.addDict).toHaveBeenCalledWith(dictionaries[index]);
      expect(molecule.addDict.mock.invocationCallOrder[0]).toBeLessThan(
        representation.draw.mock.invocationCallOrder[0]
      );
      expect(adapter.contactInputs.get(molecule)).toStrictEqual({ sdf });
    }

    const withoutDictionary = createMolecule().molecule;
    MoorhenMolecule.mockImplementationOnce(() => withoutDictionary);
    convert.mockResolvedValueOnce({ data: { result: { status: 'Completed', result: { first: pdb, second: '' } } } });
    await adapter.loadMolecule(sdf, { name: 'no-dictionary', fromString: true });
    expect(withoutDictionary.loadToCootFromString).toHaveBeenCalledWith(pdb, 'no-dictionary.mol');
    expect(withoutDictionary.addDict).not.toHaveBeenCalled();

    const control = createAdapter();
    const oneLetterElements = sdf.replace(' Cl\n', ' F\n').replace(' Se\n', ' I\n');
    const onlyInMetadata = oneLetterElements + '\n>  <comment>\nM  V30 1 Br 0 0 0 0\n\n$$$$';
    await control.adapter.loadMolecule(onlyInMetadata, { name: 'control', fromString: true });
    expect(control.molecule.loadToCootFromFile).toHaveBeenCalledWith(expect.objectContaining({ name: 'control.mol' }));
  });

  it.each(['conversion', 'dictionary'])('cleans up after a V3000 bromine %s failure', async failure => {
    expect.hasAssertions();
    const { adapter, commandCentre, molecule } = createAdapter();
    const sdf =
      'ligand\n  Fragalysis\n\n  0  0  0  0  0  0            999 V3000\nM  V30 BEGIN CTAB\n' +
      'M  V30 COUNTS 1 0 0 0 0\nM  V30 BEGIN ATOM\nM  V30 1 -\nM  V30 Br 0 0 0 0 CHG=-1\nM  V30 END ATOM\nM  V30 END CTAB\nM  END';
    const result =
      failure === 'conversion'
        ? { status: 'Exception' }
        : { status: 'Completed', result: { first: 'HETATM', second: 'UNL BR1 Br BR' } };
    commandCentre.current.cootCommand.mockResolvedValue({ data: { result } });
    molecule.addDict.mockRejectedValue(new Error('Invalid dictionary'));
    await expect(adapter.loadMolecule(sdf, { name: 'ligand', fromString: true })).rejects.toThrow(
      failure === 'conversion' ? 'Unable to convert ligand.mol' : 'Invalid dictionary'
    );
    expect(molecule.forget).toHaveBeenCalledTimes(failure === 'conversion' ? 1 : 0);
    expect(molecule.delete).toHaveBeenCalledTimes(failure === 'dictionary' ? 1 : 0);
    expect(adapter.getObject('ligand')).toBeUndefined();
  });

  it('loads protein and ligand molecules with mapped styles and selections', async () => {
    const first = createMolecule();
    const { adapter, store } = createAdapter({ molecule: first.molecule });

    await adapter.loadMolecule('/models/tutorial.pdb', {
      name: 'tutorial',
      representation: 'cartoon',
      color: '#224466'
    });

    expect(MoorhenMolecule).toHaveBeenCalledWith(adapter.instance);
    expect(first.molecule.loadToCootFromURL).toHaveBeenCalledWith('/models/tutorial.pdb', 'tutorial', undefined);
    expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('CRs', '/*/*/*/*', expect.anything());
    expect(first.representation.addColourRule).toHaveBeenCalledWith(
      'chain',
      '/*/*/*/*',
      '#224466',
      false,
      true
    );
    expect(first.molecule.centreOn).not.toHaveBeenCalled();
    expect(store.dispatch).toHaveBeenCalledWith(addMolecule(first.molecule));
    expect(store.dispatch).toHaveBeenCalledWith(showMolecule(first.molecule));

    const ligand = createMolecule(3);
    MoorhenMolecule.mockImplementation(() => ligand.molecule);
    await adapter.loadObject({
      target: { OBJECT_TYPE: 'LIGAND', name: 'ligand', sdf_info: 'ligand sdf', colour: '#abcdef' },
      object_name: 'ligand',
      center: true
    });
    expect(ligand.molecule.loadToCootFromString).toHaveBeenCalledWith('ligand sdf', 'ligand');
    expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('CBs', '/*/*/*/*', expect.anything());
    expect(ligand.representation.setBondOptions).toHaveBeenCalledWith(
      expect.objectContaining({ width: 0.2, atomRadiusBondRatio: 2, smoothness: 3 })
    );
    expect(ligand.representation.setM2tParams).not.toHaveBeenCalled();
    expect(ligand.representation.addColourRule).toHaveBeenCalledWith(
      'chain',
      '/*/*/*/*',
      '#abcdef',
      false,
      false
    );
    expect(ligand.molecule.centreOn).toHaveBeenCalledWith('/*/*/*/*', false, false);
    expect(store.dispatch).toHaveBeenCalledWith(setZoom(0.9));

    store.dispatch.mockClear();
    await adapter.centerOn(ligand.molecule);
    expect(ligand.molecule.centreOn).toHaveBeenCalledTimes(2);
    expect(store.dispatch).toHaveBeenCalledWith(setZoom(0.9));

    const rightSideLigand = createMolecule(10);
    MoorhenMolecule.mockImplementation(() => rightSideLigand.molecule);
    const rightSideRepresentations = await adapter.loadObject({
      target: { OBJECT_TYPE: 'LIGAND', name: 'right-side-ligand', sdf_info: 'ligand sdf' },
      object_name: 'right-side-ligand',
      markAsRightSideLigand: true
    });
    expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('CBs', '/*/*/*/*', expect.anything());
    expect(rightSideRepresentations[0].params).toEqual(
      expect.objectContaining({ multipleBond: true, radiusSize: 0.11 })
    );
    expect(rightSideLigand.representation.setBondOptions).toHaveBeenCalledWith(
      expect.objectContaining({ width: 0.11, atomRadiusBondRatio: 1, smoothness: 1 })
    );
  });

  it('keeps the latest explicit focus when molecule loads finish out of order', async () => {
    expect.assertions(2);
    const first = createMolecule(19);
    const second = createMolecule(20);
    const { adapter } = createAdapter();
    let resolveFirst;
    let resolveSecond;
    first.molecule.loadToCootFromURL.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveFirst = () => {
            first.molecule.molNo = 19;
            resolve(first.molecule);
          };
        })
    );
    second.molecule.loadToCootFromURL.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveSecond = () => {
            second.molecule.molNo = 20;
            resolve(second.molecule);
          };
        })
    );
    MoorhenMolecule.mockImplementationOnce(() => first.molecule).mockImplementationOnce(() => second.molecule);

    const firstLoad = adapter.loadMolecule('/models/first.pdb', { name: 'first', center: true });
    const secondLoad = adapter.loadMolecule('/models/second.pdb', { name: 'second', center: true });
    resolveSecond();
    await secondLoad;
    resolveFirst();
    await firstLoad;

    expect(second.molecule.centreOn).toHaveBeenCalledTimes(1);
    expect(first.molecule.centreOn).not.toHaveBeenCalled();
  });

  it("loads MOL text through Moorhen's coordinate-preserving MOL converter", async () => {
    expect.assertions(3);
    const ligand = createMolecule(21);
    const { adapter } = createAdapter({ molecule: ligand.molecule });
    const molfile = [
      'ligand',
      '  Fragalysis',
      '',
      '  1  0  0  0  0  0  0  0  0  0999 V2000',
      '    5.0000   14.0000    4.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
      'M  END',
      ''
    ].join('\n');

    await adapter.loadObject({
      target: { OBJECT_TYPE: 'LIGAND', name: 'ligand', sdf_info: molfile },
      object_name: 'ligand',
      center: true
    });

    const [loadedFile] = ligand.molecule.loadToCootFromFile.mock.calls[0];
    expect(loadedFile).toBeInstanceOf(File);
    expect(loadedFile.name).toBe('ligand.mol');
    expect(ligand.molecule.loadToCootFromString).not.toHaveBeenCalled();
  });

  it.each([
    ['HIT_PROTEIN', '/hit-protein.pdb', 1.3, 0.065],
    ['ARTEFACTS', '/artefacts.pdb', 1.2, 0.06]
  ])(
    'removes bound ligand records from %s and uses a restrained sidechain width',
    async (objectType, source, linewidth, width) => {
      expect.assertions(10);
      const protein = createMolecule(11);
      const { adapter } = createAdapter({ molecule: protein.molecule });
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              [
                'ATOM      1  CA  ALA A   1      10.000  10.000  10.000  1.00 20.00           C',
                'HETATM    2  C1  LIG A 147      11.000  10.000  10.000  1.00 20.00           C',
                'ANISOU    2  C1  LIG A 147     1000   1000   1000      0      0      0       C',
                'HETATM    3  O   HOH A 201      12.000  10.000  10.000  1.00 20.00           O',
                'CONECT    2    1',
                'END'
              ].join('\n')
            )
        })
      );

      const target = {
        OBJECT_TYPE: objectType,
        name: objectType.toLowerCase(),
        prot_url: source,
        artefacts_url: source,
        sdf_info: 'ligand sdf',
        colour: '#123456'
      };
      const representations = await adapter.loadObject({ target, object_name: target.name });

      expect(global.fetch).toHaveBeenCalledWith(source, { credentials: 'same-origin' });
      expect(MoorhenMolecule).toHaveBeenCalledTimes(1);
      expect(protein.molecule.loadToCootFromURL).not.toHaveBeenCalled();
      const [loadedPdb] = protein.molecule.loadToCootFromString.mock.calls[0];
      expect(loadedPdb).not.toContain('LIG');
      expect(loadedPdb).toContain('HOH');
      expect(loadedPdb).not.toContain('CONECT');
      expect(protein.molecule.mergeMolecules).not.toHaveBeenCalled();
      expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('CBs', '/*/*/*/*', expect.anything());
      expect(representations[0].params).toEqual(expect.objectContaining({ linewidth, sele: '/0' }));
      expect(protein.representation.setBondOptions).toHaveBeenCalledWith(
        expect.objectContaining({ width, atomRadiusBondRatio: 1, smoothness: 1 })
      );
    }
  );

  it('builds a complex by merging the ligand into the protein', async () => {
    const protein = createMolecule(4);
    const ligand = createMolecule(5);
    const { adapter } = createAdapter();
    MoorhenMolecule.mockImplementationOnce(() => protein.molecule).mockImplementationOnce(() => ligand.molecule);

    const representations = await adapter.loadObject({
      target: { OBJECT_TYPE: 'COMPLEX', name: 'complex', prot_url: '/protein.pdb', sdf_info: 'ligand sdf' },
      object_name: 'complex'
    });

    expect(protein.molecule.mergeMolecules).toHaveBeenCalledWith([ligand.molecule], false, false);
    expect(ligand.molecule.delete).toHaveBeenCalledTimes(1);
    expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('allHBonds', '/*/*/*/*', expect.anything());
    expect(protein.molecule.centreOn).not.toHaveBeenCalled();
    expect(representations).toHaveLength(1);
  });

  it('cleans both native molecules when a composite merge fails', async () => {
    const protein = createMolecule(17);
    const ligand = createMolecule(18);
    const { adapter } = createAdapter();
    const error = new Error('merge failed');
    protein.molecule.mergeMolecules.mockRejectedValueOnce(error);
    MoorhenMolecule.mockImplementationOnce(() => protein.molecule).mockImplementationOnce(() => ligand.molecule);

    await expect(
      adapter.loadObject({
        target: { OBJECT_TYPE: 'COMPLEX', name: 'broken-complex', prot_url: '/protein.pdb', sdf_info: 'ligand sdf' }
      })
    ).rejects.toBe(error);

    expect(protein.molecule.delete).toHaveBeenCalledTimes(1);
    expect(ligand.molecule.delete).toHaveBeenCalledTimes(1);
    expect(adapter.getObject('broken-complex')).toBeUndefined();
  });

  it('loads molecular surfaces with the Fragalysis appearance defaults', async () => {
    const surface = createMolecule(9);
    const { adapter } = createAdapter({ molecule: surface.molecule });

    const representations = await adapter.loadObject({
      target: { OBJECT_TYPE: 'SURFACE', name: 'surface', prot_url: '/surface.pdb', colour: 'cyan' },
      object_name: 'surface'
    });

    expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('MolecularSurface', '/*/*/*/*', expect.anything());
    expect(surface.representation.setNonCustomOpacity).toHaveBeenCalledWith(0.74);
    expect(representations[0].params.sele).toBe('polymer');
  });

  it('rejects a truncated CCP4 header before allocating a native map', async () => {
    const { adapter } = createAdapter();
    await expect(adapter.loadMap(new Uint8Array(100), { name: 'truncated' })).rejects.toThrow('Incomplete CCP4 header');
    expect(MoorhenMap.loadToCootFromMapData).not.toHaveBeenCalled();
  });

  it('uses the beta static MTZ readers for columns supplied with a file or bytes', async () => {
    const map = createMap();
    map.molNo = 7;
    const { adapter } = createAdapter();
    const columns = { F: 'FWT', PHI: 'PHWT' };
    const data = new Uint8Array(16);
    const file = new File([data], 'columns.mtz');
    MoorhenMap.loadToCootFromMtzFile.mockResolvedValueOnce(map);
    await adapter.loadMap(file, { name: 'columns', selectedColumns: columns });
    expect(MoorhenMap.loadToCootFromMtzFile).toHaveBeenCalledWith(file, columns, adapter.instance);
    MoorhenMap.loadToCootFromMtzData.mockResolvedValueOnce(map);
    await adapter.loadMap(data, { name: 'bytes', selectedColumns: columns });
    expect(MoorhenMap.loadToCootFromMtzData).toHaveBeenCalledWith(data, 'bytes', columns, adapter.instance);
  });

  it('loads maps and translates density appearance controls', async () => {
    const map = createMap();
    const { adapter, store } = createAdapter({ map });

    await adapter.loadMap(new Uint8Array(1024), {
      name: 'difference-map',
      isDifference: true,
      parameters: {
        isolevel: -3,
        boxSize: 12,
        opacity: 0.6,
        contour: false,
        color: 'lightgreen',
        negativeColor: 'tomato'
      }
    });

    expect(store.dispatch).toHaveBeenCalledWith(addMap(map));
    expect(store.dispatch).toHaveBeenCalledWith(setActiveMap(map));
    expect(store.dispatch).toHaveBeenCalledWith(setContourLevel({ molNo: 2, contourLevel: 3 }));
    expect(store.dispatch).toHaveBeenCalledWith(setMapRadius({ molNo: 2, radius: 12 }));
    expect(store.dispatch).toHaveBeenCalledWith(setMapAlpha({ molNo: 2, alpha: 0.6 }));
    expect(store.dispatch).toHaveBeenCalledWith(setMapStyle({ molNo: 2, style: 'solid' }));
    expect(store.dispatch).toHaveBeenCalledWith(setPositiveMapColours({ molNo: 2, rgb: { r: 144, g: 238, b: 144 } }));
    expect(store.dispatch).toHaveBeenCalledWith(setNegativeMapColours({ molNo: 2, rgb: { r: 255, g: 99, b: 71 } }));
    expect(adapter.getRepresentationCount(map)).toBe(1);

    adapter.setRepresentationParameters(adapter.getRepresentations(map)[0], { color: 'cyan' });
    expect(store.dispatch).toHaveBeenCalledWith(setPositiveMapColours({ molNo: 2, rgb: { r: 0, g: 255, b: 255 } }));
  });

  it('retains CCP4 origins and full-map settings when the native map manager mounts', async () => {
    expect.hasAssertions();
    const map = createMap();
    map.suggestedRadius = 3.74;
    map.suggestedContourLevel = 1.208;
    const nativeDraw = map.doCootContour;
    const nativeSetup = map.setupContourBuffers;
    const { adapter, store } = createAdapter({ map });
    const bytes = createCcp4Map();
    const original = bytes.slice();
    global.fetch = jest.fn(async () => ({ ok: true, arrayBuffer: async () => bytes.buffer }));
    nativeDraw.mockImplementation(function() {
      this.setupContourBuffers([{
        prim_types: [['LINES']],
        vert_tri: [[new Float32Array([13, 8.5, 10, 13, 9, 10])]],
        idx_tri: [[new Uint32Array([0, 1])]]
      }]);
      return Promise.resolve();
    });

    await adapter.loadMap('/sigmaa.ccp4', { name: 'sigmaa', parameters: { isolevel: 1.2, boxSize: 0, contour: true } });

    expect(global.fetch).toHaveBeenCalledWith('/sigmaa.ccp4', { credentials: 'same-origin' });
    expect(bytes).toStrictEqual(original);
    const nativeBytes = map.readCootData.mock.calls[0][0];
    expect(new DataView(nativeBytes.buffer).getFloat32(49 * 4, true)).toBe(0);
    expect(map.showOnLoad).toBe(false);
    expect(map.isOriginLocked).toBe(false);
    expect(nativeDraw.mock.calls[0][0]).toBeCloseTo(9.5);
    expect(nativeDraw.mock.calls[0][1]).toBeCloseTo(8);
    expect(nativeDraw.mock.calls[0][2]).toBeCloseTo(8.25);
    expect(nativeDraw.mock.calls[0][3]).toBeCloseTo(Math.hypot(9.5, 8, 8.25) + 0.001);
    expect(nativeDraw.mock.calls[0][4]).toBeCloseTo(0.411044554);
    const positions = nativeSetup.mock.calls[0][0][0].vert_tri[0][0];
    expect(positions[0]).toBeCloseTo(7.137);
    expect(positions[1]).toBeCloseTo(12.977);
    expect(positions[2]).toBeCloseTo(4.649);
    expect(adapter.getRepresentations(map)[0].params).toMatchObject({ isolevel: 1.2, boxSize: 0 });
    expect(map.mapCentre[0]).toBeCloseTo(-3.637);

    // A delayed native manager draw must retain the selected level and full map.
    await map.doCootContour(100, 200, 300, 3.74, 1.208, 'lines');
    expect(nativeDraw.mock.calls[1]).toStrictEqual(nativeDraw.mock.calls[0]);
    const handle = adapter.getRepresentations(map)[0];
    adapter.setRepresentationParameters(handle, { boxSize: 5, isolevel: 2 });
    await handle.ready;
    const draw = nativeDraw.mock.calls[2];
    expect(draw[0]).toBeCloseTo(-store.state.sceneSettings.origin[0] + 5.863);
    expect(draw[1]).toBeCloseTo(-store.state.sceneSettings.origin[1] - 4.477);
    expect(draw[2]).toBeCloseTo(-store.state.sceneSettings.origin[2] + 5.351);
    expect(draw[3]).toBe(5);
    expect(draw[4]).toBeCloseTo(-0.0257808287 + 2 * 0.3640211523);
  });

  it('reuses a transferred full-map mesh only while its buffers and appearance are unchanged', async () => {
    expect.hasAssertions();
    const { adapter, map } = createAdapter();
    const draw = map.doCootContour;
    let id = 0;
    draw.mockImplementation(async () => {
      map.displayObjects = { Coot: [{ id: ++id }] };
    });
    const [{ repr: [handle] }] = await adapter.loadObject({
      target: {
        OBJECT_TYPE: 'DENSITY', name: 'event', event_url: createCcp4Map(), render_event: true,
        boxSize_DENSITY: 0, isolevel_DENSITY: 1, contour_DENSITY: false
      }
    });
    const redraw = () => map.doCootContour(100, 200, 300, 10, 1, 'lines');
    await redraw();
    expect(draw).toHaveBeenCalledTimes(1);
    await adapter.setRepresentationParameters(handle, { opacity: 0.37 }).ready;
    expect(draw).toHaveBeenCalledTimes(2);
    map.hideMapContour();
    await redraw();
    expect(draw).toHaveBeenCalledTimes(3);
    map.displayObjects.Coot = []; // A cleared mesh must be rebuilt even without a hide notification.
    await redraw();
    expect(draw).toHaveBeenCalledTimes(4);
  });

  it('cancels an event-only density download and drains its queued removal before the next load', async () => {
    expect.hasAssertions();
    const { adapter, map } = createAdapter();
    const controller = new AbortController();
    const target = { OBJECT_TYPE: 'DENSITY', name: 'inspiration-event-2', render_event: true, event_url: '/2.ccp4' };
    const fetchMap = jest.fn((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('Cancelled event map')), { once: true });
    }));
    global.fetch = fetchMap;
    const loading = adapter.loadObject({ target, fetchOptions: { signal: controller.signal } });
    expect(fetchMap).toHaveBeenCalledWith('/2.ccp4', { credentials: 'same-origin', signal: controller.signal });
    const removing = adapter.removeObjects(target.name);
    controller.abort();
    fetchMap.mockResolvedValueOnce({ ok: true, arrayBuffer: async () => createCcp4Map().buffer });
    const next = adapter.loadObject({ target });
    await expect(loading).rejects.toThrow('Cancelled event map');
    await removing;
    await next;
    expect(adapter.getObject(target.name)).toBe(map);
    await adapter.removeObjects(target.name);
    expect(map.delete).toHaveBeenCalledTimes(1);
    expect(adapter.getObject(target.name)).toBeUndefined();
  });

  it('drains native map redraws and prevents delayed callbacks recreating deleted buffers', async () => {
    expect.hasAssertions();
    const map = createMap();
    const nativeDraw = map.doCootContour;
    const buffers = new Set();
    map.setupContourBuffers.mockImplementation(() => buffers.add('density'));
    map.delete.mockImplementation(async () => buffers.clear());
    nativeDraw.mockImplementation(function() { this.setupContourBuffers([]); return Promise.resolve(); });
    const { adapter } = createAdapter({ map });
    await adapter.loadMap(new Uint8Array(1024), { name: 'density' });
    expect(buffers.size).toBe(1);
    let finish;
    nativeDraw.mockImplementationOnce(async function() {
      await new Promise(resolve => { finish = resolve; });
      this.setupContourBuffers([]);
    });
    const redraw = map.doCootContour(0, 0, 0, 10, 1, 'lines');
    await Promise.resolve();
    await Promise.resolve();
    const removal = adapter.removeObject(map);
    await Promise.resolve();
    expect(map.delete).not.toHaveBeenCalled();
    finish();
    await Promise.all([redraw, removal]);
    const drawCount = nativeDraw.mock.calls.length;
    await map.doCootContour(0, 0, 0, 10, 1, 'lines');
    expect(nativeDraw).toHaveBeenCalledTimes(drawCount);
    expect(buffers.size).toBe(0);
    expect(adapter.getObject('density')).toBeUndefined();
    expect(map.delete).toHaveBeenCalledTimes(1);
  });

  it.each(['observation_DENSITY', 'observation_DENSITY_MAP_sigmaa', 'observation_DENSITY_MAP_diff'])(
    'repaints the canvas after native deletion of %s, retaining unrelated buffers',
    async name => {
      expect.hasAssertions();
      const { adapter, map, store, commandCentre, glRef } = createAdapter();
      const native = installedMapCleanup();
      map.delete = native.delete;
      map.hideMapContour = native.hideMapContour;
      map.clearBuffersOfStyle = native.clearBuffersOfStyle;
      map.store = store;
      map.commandCentre = commandCentre.current;
      map.displayObjects = { Coot: [] };
      Object.assign(commandCentre.current, { cootCommand: jest.fn(() => Promise.resolve()) });
      const proteinBuffer = { id: 'protein' };
      const densityBuffer = { id: name, clearBuffers: jest.fn(), parentMap: map };
      store.state.glRef.displayBuffers = [proteinBuffer];
      store.dispatch.mockImplementation(action => {
        if (action.type === 'glRef/setDisplayBuffers') store.state.glRef.displayBuffers = action.payload;
      });
      map.setupContourBuffers.mockImplementation(() => {
        map.displayObjects.Coot = [densityBuffer];
        store.state.glRef.displayBuffers = [proteinBuffer, densityBuffer];
      });
      map.doCootContour.mockImplementation(async () => map.setupContourBuffers([]));
      let frame;
      Object.assign(glRef.current, {
        drawScene: jest.fn(() => {
          frame = store.state.glRef.displayBuffers.map(buffer => buffer.id);
        })
      });
      await adapter.loadMap(new Uint8Array(1024), { name });
      expect(frame).toStrictEqual(['protein', name]);

      // The native map manager uses this same method for visibility/opacity edits.
      map.hideMapContour();
      expect(frame).toStrictEqual(['protein']);
      expect(store.state.glRef.displayBuffers).toStrictEqual([proteinBuffer]);
      await map.doCootContour(0, 0, 0, 15, 1, 'lines');
      expect(frame).toStrictEqual(['protein', name]);

      await adapter.removeObjects(name);

      expect(densityBuffer.clearBuffers).toHaveBeenCalledTimes(2);
      expect(map.displayObjects.Coot).toStrictEqual([]);
      expect(store.state.glRef.displayBuffers).toStrictEqual([proteinBuffer]);
      expect(adapter.getObject(name)).toBeUndefined();
      expect(frame).toStrictEqual(['protein']);
      await adapter.removeObjects(name);
      expect(commandCentre.current.cootCommand).toHaveBeenCalledTimes(1);
    }
  );

  it('propagates contour failures and disposes the partially loaded native map', async () => {
    expect.hasAssertions();
    const map = createMap();
    const error = new Error('Native contour failed');
    map.doCootContour.mockRejectedValueOnce(error);
    const { adapter } = createAdapter({ map });
    await expect(adapter.loadMap(new Uint8Array(1024), { name: 'failed-map' })).rejects.toBe(error);
    expect(map.delete).toHaveBeenCalledTimes(1);
    expect(adapter.getObject('failed-map')).toBeUndefined();
  });

  it('counts a map registration and its first completed contour, never unrelated work or later redraws', async () => {
    expect.hasAssertions();
    const { adapter, map } = createAdapter();
    let finish;
    let started;
    const contourStarted = new Promise(resolve => { started = resolve; });
    map.doCootContour.mockImplementationOnce(() => new Promise(resolve => {
      finish = resolve;
      started();
    }));
    const loading = adapter.loadMap(new Uint8Array(1024), { name: 'event' });
    await contourStarted;
    expect(adapter.getMapLoadProgress('event')).toBe(1);
    expect(adapter.getMapLoadProgress('sigmaa')).toBe(0);
    finish();
    await loading;
    expect(adapter.getMapLoadProgress('event')).toBe(2);
    await map.doCootContour(0, 0, 0, 10, 1, 'lines');
    expect(adapter.getMapLoadProgress('event')).toBe(2);
    await adapter.removeObjects('event');
    expect(adapter.getMapLoadProgress('event')).toBe(0);
  });

  it.each([
    [
      'per-map edits',
      [
        { densityMap: '', params: { opacity: 0.37 } },
        { densityMap: '_MAP_sigmaa', params: { opacity: 0.64 } }
      ],
      0.37,
      0.64
    ],
    ['an unedited sibling and a transparent Event map', [{ densityMap: '', params: { opacity: 0 } }], 0, 0.9],
    ['legacy untagged edits', [{ params: { opacity: 0.45 } }], 0.45, 0.45]
  ])('renders Event and 2FoFc together with %s', async (_description, representations, eventAlpha, sigmaaAlpha) => {
    expect.hasAssertions();
    const { adapter, store } = createAdapter();
    const sigmaa = createMap(19);
    const event = createMap(20);
    const mapsToLoad = [
      { map: sigmaa, molNo: 19, alpha: sigmaaAlpha, contour: sigmaa.doCootContour },
      { map: event, molNo: 20, alpha: eventAlpha, contour: event.doCootContour }
    ];
    for (const { map } of mapsToLoad) {
      // At 12 prior maps the native automatic palette fails during suggested settings,
      // after Coot allocated the map but before the adapter can register it.
      map.setDefaultColour = async () => {
        throw new TypeError('invalid automatic map hue');
      };
      map.initialiseNative.mockImplementation(async () => map.setDefaultColour());
      MoorhenMap.mockImplementationOnce(() => map);
    }
    const data = new Uint8Array(1024);
    const maps = await adapter.loadObject({
      target: {
        OBJECT_TYPE: 'DENSITY',
        name: 'hit',
        render_event: true,
        event_url: data,
        render_sigmaa: true,
        sigmaa_url: data,
        color_DENSITY: '#ff8000',
        opacity_DENSITY: 1,
        opacity_DENSITY_MAP_sigmaa: 0.9
      },
      representations
    });

    expect(maps.map(({ name }) => name)).toStrictEqual(['hit_MAP_sigmaa', 'hit']);
    expect(event.defaultMapColour).toStrictEqual({ r: 1, g: 128 / 255, b: 0 });
    for (const { map, alpha, contour } of mapsToLoad) {
      expect(adapter.getRepresentations(map)[0].params.opacity).toBe(alpha);
      expect(store.dispatch).toHaveBeenCalledWith(setMapAlpha({ molNo: map.molNo, alpha }));
      if (alpha === 0) expect(store.dispatch).toHaveBeenCalledWith(hideMap(map));
      else expect(contour).toHaveBeenCalledTimes(1);
    }
  });

  it.each([null, 20])('removes only allocated maps when a density batch fails with native ID %s', async nativeId => {
    expect.hasAssertions();
    const sigmaaMap = createMap(19);
    const differenceMap = createMap(20);
    const { adapter, store } = createAdapter();
    const error = new Error('difference map failed');
    if (nativeId === null) differenceMap.readCootData.mockRejectedValueOnce(error);
    else differenceMap.initialiseNative.mockRejectedValueOnce(error);
    MoorhenMap.mockImplementationOnce(() => sigmaaMap).mockImplementationOnce(() => differenceMap);

    await expect(
      adapter.loadObject({
        target: {
          OBJECT_TYPE: 'DENSITY',
          name: 'density',
          render_sigmaa: true,
          sigmaa_url: new Uint8Array(1024),
          render_diff: true,
          diff_url: new Uint8Array(1024)
        }
      })
    ).rejects.toBe(error);

    expect(sigmaaMap.delete).toHaveBeenCalledTimes(1);
    expect(differenceMap.delete).toHaveBeenCalledTimes(nativeId == null ? 0 : 1);
    expect(store.dispatch).toHaveBeenCalledWith(removeMap(sigmaaMap));
    expect(adapter.getObject('density_MAP_sigmaa')).toBeUndefined();
  });

  it('loads the event molecule with ligand/contact layers and a linked difference map', async () => {
    const molecule = createMolecule(13);
    const map = createMap(14);
    const { adapter, store } = createAdapter({ molecule: molecule.molecule, map });

    const representations = await adapter.loadObject({
      target: {
        OBJECT_TYPE: 'EVENTMAP',
        name: 'event',
        pdb_info: 'ATOM\n',
        map_info: new Uint8Array(1024)
      },
      object_name: 'event'
    });

    expect(MoorhenMoleculeRepresentation.mock.calls.map(([style, cid]) => [style, cid])).toEqual([
      ['CRs', '/*/*/*/*'],
      ['allHBonds', '/*/*/*/*'],
      ['ligands', '/*/*/(LIG)/*']
    ]);
    expect(map.readCootData).toHaveBeenCalledWith(expect.any(Uint8Array), 'event_EVENT_MAP', true);
    expect(representations).toHaveLength(4);

    const mapRepresentation = representations.find(representation => representation.parentObject === map);
    adapter.removeRepresentation(molecule.molecule, mapRepresentation);
    expect(store.dispatch).toHaveBeenCalledWith(hideMap(map));
    expect(adapter.getRepresentations(molecule.molecule)).not.toContain(mapRepresentation);
    expect(adapter.getRepresentations(map)).not.toContain(mapRepresentation);
  });

  it('removes the event molecule when its map fails to load', async () => {
    const molecule = createMolecule(21);
    const map = createMap(22);
    const { adapter, store } = createAdapter({ molecule: molecule.molecule, map });
    const error = new Error('event map failed');
    map.readCootData.mockRejectedValueOnce(error);

    await expect(
      adapter.loadObject({
        target: { OBJECT_TYPE: 'EVENTMAP', name: 'broken-event', pdb_info: 'ATOM\n', map_info: new Uint8Array(1024) }
      })
    ).rejects.toBe(error);

    expect(molecule.molecule.delete).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(removeMolecule(molecule.molecule));
    expect(adapter.getObject('broken-event')).toBeUndefined();
  });

  it('auto-reads MTZ maps and gives each map a surface handle', async () => {
    const firstMap = createMap(6);
    firstMap.molNo = 6;
    firstMap.name = 'tutorial-map-0';
    const secondMap = createMap(7);
    secondMap.molNo = 7;
    secondMap.name = 'tutorial-map-1';
    const { adapter } = createAdapter();
    const source = { name: 'tutorial.mtz' };
    MoorhenMap.autoReadMtz.mockResolvedValue([firstMap, secondMap]);

    await expect(adapter.loadMap(source, { ext: 'mtz', autoRead: true })).resolves.toBe(firstMap);

    expect(MoorhenMap.autoReadMtz).toHaveBeenCalledWith(source, adapter.instance);
    expect(adapter.getRepresentationCount(firstMap)).toBe(1);
    expect(adapter.getRepresentationCount(secondMap)).toBe(1);
  });

  it('renders vectors and radius spheres', async () => {
    const sphere = createMolecule(8);
    const { adapter, store } = createAdapter({ molecule: sphere.molecule });
    const vector = {
      coordsMode: 'points',
      labelText: 'interaction',
      uniqueId: 'interaction',
      vectorColour: { r: 255, g: 0, b: 0 }
    };

    const vectorObject = adapter.loadVector(vector);
    expect(store.dispatch).toHaveBeenCalledWith(addVector(vector));
    await adapter.setVisibility(vectorObject, false);
    expect(store.dispatch).toHaveBeenCalledWith(removeVector(vector));

    const sphereObject = await adapter.addSphere({
      name: 'radius-sphere',
      center: { x: 1, y: 2, z: 3 },
      color: [0, 1, 0],
      radius: 3.4,
      representationParameters: { opacity: 0.5 }
    });
    const handle = adapter.getRepresentations(sphereObject)[0];
    await handle.ready;
    expect(sphere.molecule.loadToCootFromString).toHaveBeenCalledWith(
      expect.stringContaining('HETATM'),
      'radius-sphere'
    );
    expect(MoorhenMoleculeRepresentation).toHaveBeenCalledWith('VdwSpheres', '/*/*/*/*', expect.anything());
    expect(sphere.representation.setM2tParams).toHaveBeenCalledWith(
      expect.objectContaining({ ballsStyleRadiusMultiplier: 2 })
    );
  });

  it('creates, edits, hides and removes stable representation handles', async () => {
    const first = createMolecule();
    const { adapter } = createAdapter({ molecule: first.molecule });
    await adapter.loadMolecule('ATOM\n', { name: 'molecule', fromString: true });

    const surface = adapter.createRepresentation(first.molecule, 'surface', { opacity: 0.5 }, 'legacy-id');
    await surface.ready;
    expect(surface.lastKnownID).toBe('legacy-id');
    expect(MoorhenMoleculeRepresentation).toHaveBeenLastCalledWith('MolecularSurface', '/*/*/*/*', expect.anything());

    adapter.setRepresentationParameters(surface, { sele: 'LIG', opacity: 0.25 });
    await surface.ready;
    expect(MoorhenMoleculeRepresentation).toHaveBeenLastCalledWith('MolecularSurface', '/*/*/(LIG)/*', expect.anything());
    await adapter.setVisibility(surface, false);
    expect(surface.nativeRepresentation.hide).toHaveBeenCalled();

    adapter.removeRepresentation(first.molecule, surface);
    expect(adapter.getRepresentations(first.molecule)).not.toContain(surface);
  });

  it('rejects failed representation work and removes a representation that never initialized', async () => {
    const first = createMolecule();
    const { adapter } = createAdapter({ molecule: first.molecule });
    await adapter.loadMolecule('ATOM\n', { name: 'molecule', fromString: true });
    const error = new Error('representation failed');
    first.representation.draw.mockRejectedValueOnce(error);

    const failed = adapter.createRepresentation(first.molecule, 'surface');

    await expect(failed.ready).rejects.toBe(error);
    expect(failed.error).toBe(error);
    expect(adapter.getRepresentations(first.molecule)).not.toContain(failed);

    first.representation.redraw.mockRejectedValueOnce(error);
    const edited = adapter.setRepresentationParameters(adapter.getRepresentations(first.molecule)[0], {
      opacity: 0.5
    });
    await expect(edited.ready).rejects.toBe(error);
    expect(edited.error).toBe(error);
  });

  it('removes a newly loaded molecule when its initial representation fails', async () => {
    const first = createMolecule(23);
    const { adapter, store } = createAdapter({ molecule: first.molecule });
    const error = new Error('initial representation failed');
    first.representation.draw.mockRejectedValueOnce(error);

    await expect(adapter.loadMolecule('ATOM\n', { name: 'broken-molecule', fromString: true })).rejects.toBe(error);

    expect(first.molecule.delete).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(removeMolecule(first.molecule));
    expect(adapter.getObject('broken-molecule')).toBeUndefined();
  });

  it('persists orientation, normalizes atom events and captures screenshots', async () => {
    const first = createMolecule();
    const { adapter, store } = createAdapter({ molecule: first.molecule });
    await adapter.loadMolecule('ATOM\n', { name: 'molecule', fromString: true });
    const orientation = new Float32Array([0, 0, 0, -1, 4, 5, 6, 0.75]);

    adapter.setOrientation(orientation);
    expect(store.dispatch).toHaveBeenCalledWith(setQuat([0, 0, 0, -1]));
    expect(store.dispatch).toHaveBeenCalledWith(setOrigin([4, 5, 6]));
    expect(store.dispatch).toHaveBeenCalledWith(setZoom(0.75));
    expect(adapter.getOrientation().elements).toEqual([0, 0, 0, -1, 1, 2, 3, 0.5]);

    const clickHandler = jest.fn();
    const pickHandler = jest.fn();
    adapter.addClickHandler(clickHandler);
    adapter.addPickHandler(pickHandler);
    document.dispatchEvent(
      new CustomEvent('atomClicked', { detail: { atom: { x: 7, y: 8, z: 9 }, buffer: { id: 1 } } })
    );
    expect(clickHandler).toHaveBeenCalledWith({
      kind: 'atom',
      position: { x: 7, y: 8, z: 9 },
      componentName: 'molecule'
    });
    expect(pickHandler).toHaveBeenCalledWith(adapter, expect.objectContaining({ kind: 'atom' }));
    await expect(adapter.captureImage()).resolves.toBe('data:image/png');
  });

  it.each([false, true])('freezes the redrawn canvas before asynchronous capture (DOM capture: %s)', async useDomCapture => {
    expect.hasAssertions();
    const { adapter, canvas, glRef } = createAdapter();
    let pixels = 'cleared';
    Object.assign(glRef.current, {
      drawScene: jest.fn(() => {
        pixels = 'molecule-and-map';
        // Model a non-preserved WebGL drawing buffer becoming unavailable after drawing.
        Promise.resolve().then(() => {
          pixels = 'cleared';
        });
      })
    });
    canvas.toDataURL.mockImplementation(() => `data:image/png;base64,${pixels}`);
    const capture = jest.fn(async image => {
      await Promise.resolve();
      expect(pixels).toBe('cleared');
      return image;
    });

    expect(await adapter.captureImage(useDomCapture ? { capture } : undefined)).toBe(
      'data:image/png;base64,molecule-and-map'
    );
    expect(glRef.current.drawScene).toHaveBeenCalledTimes(1);
    expect(canvas.toDataURL).toHaveBeenCalledTimes(1);
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png');
    if (useDomCapture) expect(capture).toHaveBeenCalledWith('data:image/png;base64,molecule-and-map');
  });

  it('centres a deduplicated group with equal ligand weights and fits its full extent', async () => {
    const { adapter, store } = createAdapter();
    store.dispatch.mockClear();
    const first = createMolecule().molecule;
    const second = createMolecule(2).molecule;
    first.gemmiAtomsForCid = jest.fn(async () => [{ x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }]);
    second.gemmiAtomsForCid = jest.fn(async () => [{ x: 10, y: 0, z: 0 }]);

    expect(await adapter.centerOnObjects([first, second, first])).toBe(true);
    expect(first.gemmiAtomsForCid).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(setOrigin([-5, -0, -0]));
    expect(store.dispatch).toHaveBeenCalledWith(setZoom(12 * 1.1 / 40));
    expect(first.centreOn).not.toHaveBeenCalled();
  });

  it('fits the mass center of the supplied Review conformer in the native displayed frame', () => {
    expect.hasAssertions();
    const { adapter, store } = createAdapter();
    const molecule = createMolecule().molecule;
    molecule.displayObjectsTransformation = { origin: [3, 0, 0], centre: [1, 2, 3], quat: [0, 0, 1, 0] };
    adapter.objectsByName.set('ligand', molecule);
    const sdf =
      'ligand\n\n\n  2  0  0  0  0  0            999 V2000\n' +
      '    0.0000    0.0000    0.0000 H   0\n    8.0000    0.0000    0.0000 O   0\nM  END';
    adapter.centerReviewLigands([{ name: 'ligand', sdf }]);
    const action = store.dispatch.mock.calls.map(([value]) => value).find(value => value.type === setOrigin([]).type);
    expect(action.payload[0]).toBeCloseTo((8 * 15.999) / (1.008 + 15.999) - 3, 8);
    expect(molecule.centreOn).not.toHaveBeenCalled();
  });

  it('removes every native buffer when concurrent loads use the same object name', async () => {
    const { adapter } = createAdapter();
    const visibleBuffers = new Set();
    const molecules = [createMolecule(101), createMolecule(102)];
    for (const { molecule, representation } of molecules) {
      representation.draw.mockImplementation(async function() {
        visibleBuffers.add(representation);
        this.buildBuffers();
      });
      molecule.delete.mockImplementation(async () => { visibleBuffers.delete(representation); });
      MoorhenMolecule.mockImplementationOnce(() => molecule);
    }
    await Promise.all([
      adapter.loadMolecule('ATOM first', { name: 'same-ligand', fromString: true }),
      adapter.loadMolecule('ATOM second', { name: 'same-ligand', fromString: true })
    ]);
    await adapter.removeObject(adapter.getObject('same-ligand'));

    expect(adapter.getObjects('same-ligand')).toEqual([]);
    expect(visibleBuffers.size).toBe(0);
    for (const { molecule } of molecules) expect(molecule.delete).toHaveBeenCalledTimes(1);
  });

  it.each(['LIGAND', 'HIT_PROTEIN', 'DENSITY'])('honors %s deletion requested before native registration', async objectType => {
    const { adapter, molecule, map } = createAdapter();
    let release;
    const coordinates = new Promise(resolve => { release = resolve; });
    const target = { name: 'pending', OBJECT_TYPE: objectType };
    if (objectType === 'LIGAND') {
      target.sdf_info = { text: () => coordinates };
    } else if (objectType === 'HIT_PROTEIN') {
      target.prot_url = '/protein.pdb';
      global.fetch = jest.fn(() => coordinates.then(() => ({ ok: true, text: async () => 'ATOM\n' })));
    } else {
      target.render_event = true;
      target.event_url = '/event.map';
      global.fetch = jest.fn(() => coordinates.then(() => ({ ok: true, arrayBuffer: async () => new Uint8Array(1024).buffer })));
    }
    const loading = adapter.loadObject({ target });
    expect(adapter.getObject(target.name)).toBeUndefined();
    const removal = adapter.removeObjects(target.name);
    release('ATOM\n');
    await Promise.all([loading, removal]);

    expect(adapter.getObjects(target.name)).toEqual([]);
    expect((objectType === 'DENSITY' ? map : molecule).delete).toHaveBeenCalledTimes(1);
    expect(adapter.objectOperations.size).toBe(0);
  });

  it('keeps Redux empty when deletion arrives before the native load completes', async () => {
    const { adapter, molecule } = createAdapter();
    let state = { nglReducers: nglReducers(undefined, {}) };
    const dispatch = action => {
      if (typeof action === 'function') return action(dispatch, () => state);
      state = { nglReducers: nglReducers(state.nglReducers, action) };
      return action;
    };
    let release;
    molecule.loadToCootFromString.mockImplementation(() => new Promise(resolve => {
      release = () => { molecule.molNo = 1; resolve(molecule); };
    }));
    const target = { name: 'pending', OBJECT_TYPE: 'LIGAND', sdf_info: 'sdf', display_div: 'major_view' };
    const loading = dispatch(loadViewerObject({ target, stage: adapter }));
    const removal = dispatch(deleteViewerObject(target, adapter));
    release();
    await Promise.all([loading, removal]);
    expect(state.nglReducers.objectsInView).toEqual({});
    expect(state.nglReducers.countOfPendingNglObjects.major_view).toBe(0);
    expect(adapter.getObjects('pending')).toEqual([]);
    expect(molecule.delete).toHaveBeenCalledTimes(1);
  });

  it.each(['complex', 'map'])('does not orphan concurrently loaded %s objects', async kind => {
    const { adapter } = createAdapter();
    const active = new Set();
    const objects = [1, 2].map(id => kind === 'map' ? createMap(id) : createMolecule(id).molecule);
    for (const object of objects) {
      if (kind === 'map') {
        object.readCootData.mockImplementation(async () => { object.molNo = active.size + 1; active.add(object); return object; });
        MoorhenMap.mockImplementationOnce(() => object);
      } else {
        const draw = object.testRepresentation.draw.getMockImplementation();
        object.testRepresentation.draw.mockImplementation(async function(...args) { active.add(object); return draw.apply(this, args); });
      }
      object.delete.mockImplementation(async () => { active.delete(object); });
    }
    if (kind === 'complex') {
      // Composite loads have a temporary ligand which is deleted after merging.
      adapter.createNativeMolecule = jest.fn(async (source, name) =>
        name.endsWith('-ligand') ? createMolecule(10).molecule : objects.shift()
      );
    }
    const load = kind === 'map'
      ? () => adapter.loadMap(new Uint8Array(1024), { name: 'same-map' })
      : () => adapter.loadComplex({ name: 'same-complex', prot_url: 'ATOM\n', sdf_info: 'sdf' });
    await Promise.all([load(), load()]);
    expect(active.size).toBe(1);
    await adapter.removeObjects(`same-${kind}`);
    expect(active.size).toBe(0);
  });

  it('waits for pending redraws before removing buffers and closes a molecule only once', async () => {
    const { adapter, molecule } = createAdapter();
    await adapter.loadMolecule('ATOM\n', { name: 'edited', fromString: true });
    const [handle] = adapter.getRepresentations(molecule);
    const visibleBuffers = new Set([handle.nativeRepresentation]);
    let release;
    let started;
    const drawing = new Promise(resolve => { started = resolve; });
    handle.nativeRepresentation.redraw.mockImplementation(async () => {
      started();
      await new Promise(resolve => { release = resolve; });
      visibleBuffers.add(handle.nativeRepresentation);
    });
    molecule.delete.mockImplementation(async () => { visibleBuffers.delete(handle.nativeRepresentation); });
    adapter.setRepresentationParameters(handle, { opacity: 0.5 });
    await drawing;
    const firstRemoval = adapter.removeObjects('edited');
    const repeatedRemoval = adapter.removeObject(molecule);
    expect(molecule.delete).not.toHaveBeenCalled();
    release();
    await Promise.all([firstRemoval, repeatedRemoval]);
    expect(visibleBuffers.size).toBe(0);
    expect(molecule.delete).toHaveBeenCalledTimes(1);
  });

  it('waits for a card ligand to finish showing before disposing its native representation', async () => {
    expect.hasAssertions();
    const { adapter, molecule } = createAdapter();
    const name = 'inspiration-2';
    await adapter.loadMolecule('ATOM\n', { name, fromString: true });
    const representation = adapter.getRepresentations(molecule)[0].nativeRepresentation;
    await adapter.setNamedObjectVisibility(name, false);
    expect(representation.hide).toHaveBeenCalledWith();
    let finish;
    representation.show.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        })
    );
    const showing = adapter.setNamedObjectVisibility(name, true);
    const closing = adapter.destroy();
    expect(molecule.delete).not.toHaveBeenCalled();
    finish();
    await Promise.all([showing, closing]);
    expect(molecule.delete).toHaveBeenCalledTimes(1);
    expect(adapter.getObject(name)).toBeUndefined();
  });

  it('drains pending loads during teardown instead of leaving newly registered structures behind', async () => {
    const { adapter, molecule } = createAdapter();
    let release;
    const source = { text: () => new Promise(resolve => { release = resolve; }) };
    const loading = adapter.loadMolecule(source, { name: 'pending', fromString: true });
    const destroying = adapter.destroy();
    release('ATOM\n');
    await Promise.all([loading, destroying]);
    expect(molecule.delete).toHaveBeenCalledTimes(1);
    expect(adapter.getObjects('pending')).toEqual([]);
    await expect(adapter.loadMolecule('ATOM\n')).rejects.toThrow('has been destroyed');
  });

  it('keeps native buffers out of state across repeated loads, representation edits and deletion', async () => {
    const { adapter, glRef } = createAdapter();
    let state = nglReducers(undefined, {});
    let settings = [{ type: 'licorice', params: { colorValue: 0x123456, opacity: 0.4, visible: true } }];
    for (let index = 1; index <= 12; index++) {
      const { molecule, representation } = createMolecule(index);
      // Model the native graph absent from the original lightweight test doubles.
      representation.parentMolecule = molecule;
      representation.glRef = glRef;
      MoorhenMolecule.mockImplementation(() => molecule);
      const target = { name: `ligand-${index}`, OBJECT_TYPE: 'LIGAND', sdf_info: 'sdf' };
      const handles = await adapter.loadObject({ target, representations: settings });
      const nativeRepresentation = molecule.representations[0];
      nativeRepresentation.buffers.push(new Float32Array(32768));
      state = nglReducers(state, loadNglObject(target, handles));
      const descriptor = state.objectsInView[target.name].representations[0];
      const live = adapter.getRepresentation(molecule, descriptor);
      expect(live).toBe(handles[0]);
      expect(live.nativeRepresentation).toBe(nativeRepresentation);

      adapter.setRepresentationParameters(live, { opacity: 0.7 });
      await live.ready;
      state = nglReducers(state, updateComponentRepresentation(target.name, descriptor.uuid, live));
      expect(descriptor.params.opacity).toBe(0.4);
      expect(state.objectsInView[target.name].representations[0].params.opacity).toBe(0.7);
      await adapter.setVisibility(live, false);
      expect(representation.hide).toHaveBeenCalled();

      settings = copyRepresentationSettingsList([descriptor]);
      await adapter.removeObject(molecule);
      state = nglReducers(state, deleteNglObject(target));
      expect(molecule.delete).toHaveBeenCalledTimes(1);
      expect(adapter.getObject(target.name)).toBeUndefined();
      expect(adapter.getRepresentations(molecule)).toEqual([]);
      expect(adapter.getRepresentation(molecule, descriptor)).toBeUndefined();
    }
    expect(Object.keys(state.objectsInView)).toHaveLength(0);
    expect(Object.keys(state.objectsInViewStash)).toHaveLength(12);
    const saved = JSON.stringify(state.objectsInViewStash);
    expect(saved.length).toBeLessThan(12000);
    expect(saved).not.toMatch(/nativeRepresentation|parentObject|buffers|ready/);
  });

  it('awaits single-ligand focusing and leaves an empty selection unchanged', async () => {
    const { adapter, store } = createAdapter();
    store.dispatch.mockClear();
    const molecule = createMolecule().molecule;
    let complete;
    molecule.centreOn.mockReturnValue(new Promise(resolve => { complete = resolve; }));
    const focused = jest.fn();
    const pending = adapter.centerOnObjects([molecule]).then(focused);
    expect(focused).not.toHaveBeenCalled();
    complete();
    await pending;
    expect(focused).toHaveBeenCalledWith(true);
    expect(await adapter.centerOnObjects([])).toBe(false);
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('presents depth-separated ligands horizontally and expands fitting for a narrow viewport', () => {
    const atoms = [[{ x: 0, y: 0, z: 0 }], [{ x: 0, y: 0, z: 10 }]];
    const focus = getMoorhenLigandFocus(atoms, [0, 0, 0, 1]);
    expect(focus.origin).toStrictEqual([-0, -0, -5]);
    expect(focus.quat4[0]).toBeCloseTo(0);
    expect(focus.quat4[1]).toBeCloseTo(Math.SQRT1_2);
    expect(focus.quat4[2]).toBeCloseTo(0);
    expect(focus.quat4[3]).toBeCloseTo(Math.SQRT1_2);
    expect(getMoorhenLigandFocus(atoms, [0, 0, 0, 1], 0.5).zoom).toBeCloseTo(focus.zoom * 2);
    expect(getMoorhenLigandFocus([[{ x: NaN, y: 0, z: 0 }]], [0, 0, 0, 1])).toBeNull();
  });

  it('centres objects, reports completed work and cleans every owned object', async () => {
    const first = createMolecule();
    const map = createMap();
    const { adapter, store } = createAdapter({ molecule: first.molecule, map });
    await adapter.loadMolecule('ATOM\n', { name: 'molecule', fromString: true });
    await adapter.loadMap(new Uint8Array(1024), { name: 'map' });
    const vector = adapter.loadVector({ uniqueId: 'vector', labelText: 'vector' });
    const onComplete = jest.fn();

    await adapter.centerOn(first.molecule, '//A/1');
    await adapter.centerOn(map);
    adapter.onTasksComplete(onComplete);
    expect(first.molecule.centreOn).toHaveBeenCalledWith('//A/1', false, true);
    expect(map.centreOnMap).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);

    const runtime = adapter.getNativeViewer();
    await adapter.destroy();
    expect(first.molecule.delete).toHaveBeenCalledTimes(1);
    expect(map.delete).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(removeMolecule(first.molecule));
    expect(store.dispatch).toHaveBeenCalledWith(removeMap(map));
    expect(store.dispatch).toHaveBeenCalledWith(removeVector(vector.vector));
    expect(adapter.getObjects('molecule')).toEqual([]);
    expect(runtime.viewerAdapter).toBeUndefined();
    await expect(adapter.loadMolecule('ATOM\n', { fromString: true })).rejects.toThrow('has been destroyed');
  });

  it('uses regular map colours for non-difference density and supports visibility', async () => {
    const map = createMap();
    const { adapter, store } = createAdapter({ map });
    await adapter.loadMap(new Uint8Array(1024), {
      name: 'event-map',
      parameters: { color: 'blue', visible: false }
    });

    expect(store.dispatch).toHaveBeenCalledWith(setMapColours({ molNo: 2, rgb: { r: 0, g: 0, b: 255 } }));
    expect(store.dispatch).toHaveBeenCalledWith(hideMap(map));
    await adapter.setVisibility(map, true);
    expect(store.dispatch).toHaveBeenCalledWith(showMap(map));
  });
});
