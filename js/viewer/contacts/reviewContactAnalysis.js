import { createLigandDepiction } from './ligandDepiction';

const createReviewWorker = async () => {
  const { default: Client } = await import('./ContactWorkerClient');
  return new Client();
};

// Same loaded model and category defaults as the normal NGL complex representation.
const parameters = { sele: '/0 or /1' };
const profileKey = 'ngl/2.0.0-dev.37/review-complex-v1';
const digest = async value =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');

export const loadReviewCoordinates = async (url, signal) => {
  const res = await fetch(url, { signal });
  if ([404, 410].includes(res.status)) return null;
  if (!res.ok) throw new Error(`Coordinate request failed (HTTP ${res.status}).`);
  return res.text();
};

// One active download pair/calculation per panel. A card can detach independently from a shared job.
export class ReviewContactAnalysis {
  constructor({
    worker = createReviewWorker,
    read = loadReviewCoordinates,
    depict = createLigandDepiction,
    hash = digest
  } = {}) {
    this.worker = worker;
    this.read = read;
    this.depict = depict;
    this.hash = hash;
    this.jobs = new Map();
    this.results = new Map();
    this.running = null;
  }
  acquire(input, kit) {
    const key = JSON.stringify([input.receptor, input.ligand, input.sdf, input.altloc]);
    let job = this.jobs.get(key);
    if (!job) {
      job = { key, input, kit, owners: 0, controller: new AbortController() };
      job.promise = new Promise((resolve, reject) => Object.assign(job, { resolve, reject }));
      this.jobs.set(key, job);
    }
    job.owners++;
    this.startNext();
    let attached = true;
    return {
      promise: job.promise,
      release: () => {
        if (!attached) return;
        attached = false;
        if (--job.owners === 0 && this.jobs.get(key) === job) this.cancel(job);
      }
    };
  }
  cancel(job) {
    this.jobs.delete(job.key);
    job.controller.abort();
    job.client?.dispose();
    job.reject(new Error('Interaction request cancelled.'));
  }
  dispose() {
    this.jobs.forEach(job => this.cancel(job));
    this.results.clear();
  }
  startNext() {
    if (this.running) return;
    const job = this.jobs.values().next().value;
    if (!job) return;
    this.running = job;
    this.calculate(job)
      .then(job.resolve, job.reject)
      .finally(() => {
        job.controller.abort();
        job.client?.dispose();
        if (this.jobs.get(job.key) === job) this.jobs.delete(job.key);
        this.running = null;
        this.startNext();
      });
  }
  async calculate(job) {
    const {
      input,
      kit,
      controller: { signal }
    } = job;
    const [pdb, sdf] = await Promise.all([
      this.read(input.receptor, signal),
      input.sdf || this.read(input.ligand, signal)
    ]);
    signal.throwIfAborted();
    if (!pdb || !sdf) return { status: 'missing' };
    if (!/^M {2}END\s*$/m.test(sdf) || !/^(ATOM {2}|HETATM)/m.test(pdb))
      return { status: 'unsupported', reason: 'Expected a PDB receptor and a ligand MOL/SDF.' };
    if (/2D\s*$/.test(sdf.split(/\r?\n/, 2)[1])) {
      return { status: 'unsupported', reason: 'The ligand is marked as a 2D depiction.' };
    }
    const [receptorHash, ligandHash] = await Promise.all([this.hash(pdb), this.hash(sdf)]);
    signal.throwIfAborted();
    const key = JSON.stringify([profileKey, kit.version(), input.altloc, receptorHash, ligandHash]);
    if (this.results.has(key)) {
      const result = this.results.get(key);
      this.results.delete(key);
      this.results.set(key, result);
      return result;
    }
    job.client = await this.worker();
    signal.throwIfAborted();
    let graph;
    try {
      ({ graph } = await job.client.calculate({ pdb, sdf, diagram: true, parameters, altloc: input.altloc }));
    } catch (error) {
      if (/^(Unsupported|Invalid V3000|Invalid or unsupported|Incomplete V3000|Contact ligand)/.test(error.message))
        return { status: 'unsupported', reason: error.message };
      throw error;
    }
    signal.throwIfAborted();
    graph.inputs = { receptorHash, ligandHash };
    let depiction;
    try {
      depiction = this.depict(kit, sdf, graph);
    } catch (error) {
      return { status: 'unsupported', reason: error.message || 'Ligand mapping unavailable.' };
    }
    const result = { status: graph.contacts.length ? 'ready' : 'empty', graph, depiction };
    this.results.set(key, result);
    if (this.results.size > 32) this.results.delete(this.results.keys().next().value);
    return result;
  }
}
