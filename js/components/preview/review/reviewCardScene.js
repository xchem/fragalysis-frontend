import { getRandomColor } from '../molecule/utils/color';
import { normalizeUrlForCurrentProtocol } from '../../nglView/generatingObjects';
import { readReviewLigandAtoms } from '../../../viewer/reviewLigandGeometry';

// The review model has already excluded duplicate and self-referencing inspirations.
export const describeCardScene = item => ({
  ligands: [item, ...(item.inspirations || [])].map(({ id, label, observation }) => ({
    id,
    label,
    url: normalizeUrlForCurrentProtocol(observation?.ligand_mol || observation?.virtual_ligand_mol),
    inline: observation?.sdf_info,
    colour: getRandomColor(observation)
  })),
  missing: item.missingInspirationIds || []
});

export async function loadCardLigands(viewer, scene, signal) {
  const displayed = [];
  const missing = [...scene.missing];
  for (const [index, ligand] of scene.ligands.entries()) {
    signal.throwIfAborted();
    const design = index === 0;
    const name = (design ? 'design-' : 'inspiration-') + ligand.id;
    try {
      let sdf = ligand.inline;
      if (ligand.url) {
        const response = await fetch(ligand.url, { signal });
        if (!response.ok) throw new Error(`Coordinate request failed (${response.status}).`);
        sdf = await response.text();
      }
      signal.throwIfAborted();
      // Check mass and geometry before drawing so an invalid inspiration cannot spoil the group's fit.
      readReviewLigandAtoms(sdf);
      await viewer.loadObject({
        target: { name, OBJECT_TYPE: 'LIGAND', sdf_info: sdf, colour: ligand.colour },
        markAsRightSideLigand: design,
        center: false
      });
      displayed.push({ name, sdf });
    } catch (error) {
      signal.throwIfAborted();
      if (design) throw new Error(`Unable to show design ${ligand.label}. ${error.message}`);
      await viewer.removeObjects(name);
      missing.push(ligand.label);
    }
  }
  signal.throwIfAborted();
  return { displayed, missing };
}

// Limit concurrent WASM startups and coordinate requests. A ready card gives its
// slot to the next visible card while keeping its native viewer.
const waiting = new Set();
let starting = 0;
export function scheduleCardStartup(start) {
  const run = () => {
    waiting.delete(run);
    starting++;
    let released = false;
    start(() => {
      if (released) return;
      released = true;
      starting--;
      waiting
        .values()
        .next()
        .value?.();
    });
  };
  if (starting < 2) run();
  else waiting.add(run);
  return () => waiting.delete(run);
}
