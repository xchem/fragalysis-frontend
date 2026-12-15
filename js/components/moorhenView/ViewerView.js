import React, { lazy, memo, Suspense } from 'react';
import { VIEWER_ENGINE } from '../../config/viewer';

const MoorhenView = lazy(() => import('./MoorhenView'));
const NglView = lazy(() => import('../nglView/nglView'));
const SelectedView = VIEWER_ENGINE === 'ngl' ? NglView : MoorhenView;

class MoorhenErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    this.props.onFailure(error, 'viewer-render');
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const ViewerView = memo(props => {
  const placeholder = <div id={props.div_id} data-viewer-engine={VIEWER_ENGINE} />;
  const viewer = (
    <Suspense fallback={placeholder}>
      <SelectedView {...props} />
    </Suspense>
  );
  if (VIEWER_ENGINE === 'moorhen' && props.onInitializationFailure) {
    return (
      <MoorhenErrorBoundary onFailure={props.onInitializationFailure} fallback={placeholder}>
        {viewer}
      </MoorhenErrorBoundary>
    );
  }
  return viewer;
});

ViewerView.displayName = 'ViewerView';

export default ViewerView;
