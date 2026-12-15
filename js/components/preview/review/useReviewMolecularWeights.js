import { useEffect, useMemo, useRef, useState } from 'react';
import { getReviewMolecularWeight } from './reviewDescriptors';

const EMPTY = new Map();
export const useReviewMolecularWeights = (items, target, enabled, RDKitModule) => {
  const key = useMemo(() => JSON.stringify([target, items.map(item => [item.id, item.descriptorInput])]), [
    target,
    items
  ]);
  const [result, setResult] = useState(null);
  const cache = useRef(null);
  useEffect(() => {
    if (!enabled) return undefined;
    if (cache.current?.key === key && cache.current.module === RDKitModule) {
      setResult(cache.current);
      return undefined;
    }
    const [, inputs] = JSON.parse(key);
    let cancelled = false;
    let index = 0;
    let task;
    const values = new Map();
    const molecules = new Map();
    const idle = typeof window.requestIdleCallback === 'function';
    const schedule = () => {
      task = idle ? window.requestIdleCallback(run, { timeout: 250 }) : window.setTimeout(run, 0);
    };
    const run = () => {
      if (cancelled) return;
      const end = Math.min(inputs.length, index + 16);
      for (; index < end; index++) {
        const [id, input] = inputs[index];
        const moleculeKey = JSON.stringify(input);
        if (!molecules.has(moleculeKey)) molecules.set(moleculeKey, getReviewMolecularWeight(input, RDKitModule));
        values.set(id, molecules.get(moleculeKey));
      }
      if (index < inputs.length) schedule();
      else {
        const completed = {
          key,
          module: RDKitModule,
          values,
          pending: [...values.values()].some(value => value.status === 'pending')
        };
        cache.current = completed;
        setResult(completed);
      }
    };
    schedule();
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(task);
      else window.clearTimeout(task);
    };
  }, [key, enabled, RDKitModule]);
  return {
    values: result?.key === key && result.module === RDKitModule ? result.values : EMPTY,
    pending: enabled && (result?.key !== key || result.module !== RDKitModule || result.pending)
  };
};
