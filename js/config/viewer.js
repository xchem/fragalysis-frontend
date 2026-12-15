// Select the application viewer here before building: 'ngl' or 'moorhen'.
export const VIEWER_ENGINE = 'moorhen';

// The public loader handles its own internal rendering chunks.
export const MOORHEN_LIGAND_BATCH_SIZE = 40;
// Allow coordinates for the next call to arrive while Moorhen renders the active one.
export const LHS_BULK_LIGAND_CONCURRENCY = VIEWER_ENGINE === 'moorhen' ? 2 * MOORHEN_LIGAND_BATCH_SIZE : 4;

// true: NGL contact detection and per-type colours, rendered by Moorhen.
// false: Moorhen/Coot's native hydrogen bonds and purple dashed rendering.
// Initial value for Preferences > NGL style interactions; not saved in snapshots.
export const USE_NGL_STYLE_INTERACTIONS = false;

export const viewerConfig = Object.freeze({
  viewerEngine: VIEWER_ENGINE,
  selectionSource: 'fixed'
});
