import { useLayoutEffect } from 'react';

export const MOORHEN_INITIALIZATION_TIMEOUT_MS = 50 * 60 * 1000;

export const useMoorhenStartupFailure = (instance, onFailure) => {
  useLayoutEffect(() => {
    // The beta container discards this promise in a passive effect. Its final
    // rejection includes any retry with the alternate Coot runtime.
    const startInstance = instance.startInstance;
    let mounted = true;
    instance.startInstance = (...args) => {
      const startup = startInstance.apply(instance, args);
      startup.catch(error => {
        if (mounted) onFailure(error, 'native-startup');
      });
      return startup;
    };
    return () => {
      mounted = false;
      instance.startInstance = startInstance;
    };
  }, [instance, onFailure]);
};
