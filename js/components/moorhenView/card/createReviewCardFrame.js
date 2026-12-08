export function createReviewCardFrame(container, { title, scriptUrl, assetRoot, onReady, onError, onStarting }) {
  const controller = new AbortController();
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.style.cssText = 'display:block;border:0;width:100%;height:100%;background:#000';
  container.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write('<!doctype html><html><head><title>3D ligand</title></head><body></body></html>');
  doc.close();

  const script = doc.createElement('script');
  script.src = scriptUrl;
  script.crossOrigin = 'anonymous';
  let dispose;
  let closing;
  const report = error => {
    if (!controller.signal.aborted) onError(error);
  };
  script.onload = () => {
    if (controller.signal.aborted) return;
    const start = async () => {
      const cleanup = await frame.contentWindow.FragalysisReviewCard.mount({
        assetRoot,
        onStarting: () => !controller.signal.aborted && onStarting?.(),
        onReady: adapter => !controller.signal.aborted && onReady(adapter),
        onError: report,
        signal: controller.signal
      });
      if (controller.signal.aborted) await cleanup?.();
      else dispose = cleanup;
    };
    start().catch(report);
  };
  script.onerror = () => report(new Error('Unable to load the 3D card viewer.'));
  doc.head.appendChild(script);

  return () => {
    if (closing) return closing;
    controller.abort();
    script.onload = null;
    script.onerror = null;
    frame.style.display = 'none';
    // Keep the worker alive through native disposal when React removes the slot.
    // Ordinary appendChild would reload the document during the move.
    if (dispose && frame.isConnected && document.body.moveBefore) document.body.moveBefore(frame, null);
    closing = Promise.resolve(dispose?.()).finally(() => frame.remove());
    return closing;
  };
}
