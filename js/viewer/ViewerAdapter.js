const notImplemented = methodName => {
  throw new Error(`${methodName} must be implemented by a viewer adapter`);
};

/**
 * Viewer-independent operations used by Fragalysis. Concrete adapters may
 * temporarily accept engine-native object handles while migration is in progress.
 */
export class ViewerAdapter {
  getNativeViewer() {
    return notImplemented('getNativeViewer');
  }

  loadObject() {
    return notImplemented('loadObject');
  }

  loadMolecule() {
    return notImplemented('loadMolecule');
  }

  loadMap() {
    return notImplemented('loadMap');
  }

  loadSurface() {
    return notImplemented('loadSurface');
  }

  loadVector() {
    return notImplemented('loadVector');
  }

  addSphere() {
    return notImplemented('addSphere');
  }

  setRepresentation() {
    return notImplemented('setRepresentation');
  }

  setVisibility() {
    return notImplemented('setVisibility');
  }

  async setNamedObjectVisibility(name, visible) {
    const object = this.getObject(name);
    if (!object) throw new Error(`Missing displayed object ${name}.`);
    return this.setVisibility(object, visible);
  }

  getVisibility() {
    return notImplemented('getVisibility');
  }

  createRepresentation() {
    return notImplemented('createRepresentation');
  }

  getRepresentation() {
    return notImplemented('getRepresentation');
  }

  getRepresentations() {
    return notImplemented('getRepresentations');
  }

  getRepresentationsByType() {
    return notImplemented('getRepresentationsByType');
  }

  getRepresentationCount() {
    return notImplemented('getRepresentationCount');
  }

  getRepresentationParameter() {
    return notImplemented('getRepresentationParameter');
  }

  setRepresentationParameters() {
    return notImplemented('setRepresentationParameters');
  }

  setNglStyleInteractions() {
    return notImplemented('setNglStyleInteractions');
  }

  removeRepresentation() {
    return notImplemented('removeRepresentation');
  }

  getObject() {
    return notImplemented('getObject');
  }

  getObjects() {
    return notImplemented('getObjects');
  }

  getObjectsByNameSuffix() {
    return notImplemented('getObjectsByNameSuffix');
  }

  centerOn() {
    return notImplemented('centerOn');
  }

  centerOnObjects() {
    return notImplemented('centerOnObjects');
  }

  // Own the camera from the picture click through ligand readiness. A newer camera
  // action or manual input relinquishes only the focus; structure loads still finish.
  beginReviewFocus() {
    this.reviewFocus?.abort();
    const request = new AbortController();
    this.reviewFocus = request;
    const canvas = this.getRendererElement();
    const events = ['pointerdown', 'wheel', 'keydown'];
    const interrupt = () => request.abort();
    events.forEach(event => canvas?.addEventListener?.(event, interrupt, true));
    request.signal.addEventListener(
      'abort',
      () => {
        events.forEach(event => canvas?.removeEventListener?.(event, interrupt, true));
        if (this.reviewFocus === request) this.reviewFocus = null;
      },
      { once: true }
    );
    return request;
  }

  centerReviewLigands() {
    return notImplemented('centerReviewLigands');
  }

  setOrientation() {
    return notImplemented('setOrientation');
  }

  getOrientation() {
    return notImplemented('getOrientation');
  }

  // Animate to an orientation over elapsed milliseconds. The optional signal
  // cancels superseded requests; the promise settles on completion/interruption.
  animateOrientation() {
    return notImplemented('animateOrientation');
  }

  prepareInitialView() {
    return notImplemented('prepareInitialView');
  }

  setParameters() {
    return notImplemented('setParameters');
  }

  resize() {
    return notImplemented('resize');
  }

  getRendererElement() {
    return notImplemented('getRendererElement');
  }

  getTaskCount() {
    return notImplemented('getTaskCount');
  }

  onTasksComplete() {
    return notImplemented('onTasksComplete');
  }

  addPickHandler() {
    return notImplemented('addPickHandler');
  }

  removePickHandler() {
    return notImplemented('removePickHandler');
  }

  addOrientationChangeHandler() {
    return notImplemented('addOrientationChangeHandler');
  }

  removeOrientationChangeHandler() {
    return notImplemented('removeOrientationChangeHandler');
  }

  addClickHandler() {
    return notImplemented('addClickHandler');
  }

  removeClickHandler() {
    return notImplemented('removeClickHandler');
  }

  removeObject() {
    return notImplemented('removeObject');
  }

  async removeObjects(name) {
    await Promise.all(this.getObjects(name).map(object => this.removeObject(object)));
  }

  removeAll() {
    return notImplemented('removeAll');
  }

  captureImage() {
    return notImplemented('captureImage');
  }

  destroy() {
    return notImplemented('destroy');
  }
}

export default ViewerAdapter;
