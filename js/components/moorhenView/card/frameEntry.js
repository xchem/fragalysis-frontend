export const mount = async options => {
  const { mountCardViewer } = await import('./mountCardViewer');
  if (!options.signal.aborted) return mountCardViewer(options);
};
