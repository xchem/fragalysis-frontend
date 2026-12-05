import { act, renderHook } from '@testing-library/react';
import { useReviewMolecularWeights } from './useReviewMolecularWeights';

const withJobs = check => {
  const original = window.requestIdleCallback;
  const originalCancel = window.cancelIdleCallback;
  const jobs = new Map();
  let id = 0;
  window.requestIdleCallback = work => {
    jobs.set(++id, work);
    return id;
  };
  window.cancelIdleCallback = key => jobs.delete(key);
  const next = () =>
    act(() => {
      const [key, work] = jobs.entries().next().value;
      jobs.delete(key);
      work();
    });
  try {
    check({ jobs, next });
  } finally {
    window.requestIdleCallback = original;
    window.cancelIdleCallback = originalCancel;
  }
};
const toolkit = () => {
  const release = jest.fn();
  return {
    release,
    module: {
      get_mol: jest.fn(smiles => ({
        get_descriptors: () => JSON.stringify({ amw: smiles === 'CC' ? 30.07 : 46.069 }),
        delete: release
      }))
    }
  };
};
const items = Array.from({ length: 40 }, (_, index) => ({
  id: String(index),
  descriptorInput: { smiles: index % 2 ? 'CC' : 'CCO', molecularWeight: null }
}));

describe('lazy Review molecular weights', () => {
  it('does no work until sorting needs weights, yields between batches and computes each molecule only once', () => {
    expect.hasAssertions();
    withJobs(({ jobs, next }) => {
      const rdkit = toolkit();
      const view = renderHook(enabled => useReviewMolecularWeights(items, 1, enabled, rdkit.module), {
        initialProps: false
      });
      expect(jobs.size).toBe(0);
      view.rerender(true);
      expect(rdkit.module.get_mol).not.toHaveBeenCalled();
      next();
      expect(view.result.current.pending).toBe(true);
      expect(rdkit.module.get_mol).toHaveBeenCalledTimes(2);
      next();
      next();
      expect(view.result.current.values.size).toBe(40);
      expect(view.result.current.values.get('0').value).toBe(46.069);
      expect(view.result.current.pending).toBe(false);
      expect(rdkit.release).toHaveBeenCalledTimes(2);
      view.rerender(false);
      view.rerender(true);
      expect(jobs.size).toBe(0);
      expect(rdkit.module.get_mol).toHaveBeenCalledTimes(2);
      view.unmount();
    });
  });

  it('cancels obsolete inputs and does not publish old-target values or unfinished work after unmount', () => {
    expect.hasAssertions();
    withJobs(({ jobs, next }) => {
      const rdkit = toolkit();
      const view = renderHook(target => useReviewMolecularWeights(items, target, true, rdkit.module), {
        initialProps: 1
      });
      next();
      view.rerender(2);
      expect(jobs.size).toBe(1);
      expect(view.result.current.values.size).toBe(0);
      next();
      next();
      next();
      expect(view.result.current.values.size).toBe(40);
      view.rerender(3);
      expect(view.result.current.pending).toBe(true);
      view.unmount();
      expect(jobs.size).toBe(0);
    });
  });
});
