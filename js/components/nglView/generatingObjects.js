import { DENSITY_MAPS, MOL_REPRESENTATION, OBJECT_TYPE, SELECTION_TYPE } from './constants';
import { copyRepresentationSettings } from '../../viewer/representationState';
import * as listTypes from '../../constants/listTypes';
import { getLigandData, getMoleculeForId } from '../preview/tags/redux/dispatchActions';

export const generateProteinObject = data => {
  // Now deal with this target
  const prot_to_load = data.template_protein;
  if (JSON.stringify(prot_to_load) !== JSON.stringify(undefined)) {
    return {
      name: OBJECT_TYPE.PROTEIN + '_' + data.id.toString(),
      prot_url: prot_to_load,
      OBJECT_TYPE: OBJECT_TYPE.PROTEIN,
      nglProtStyle: MOL_REPRESENTATION.cartoon
    };
  }
  return undefined;
};

// after Shift + click on compound
export const generateCompoundMolObject = (sdf_info, identifier) => ({
  name: 'CONFLOAD_' + identifier,
  OBJECT_TYPE: OBJECT_TYPE.LIGAND,
  colour: 'cyan',
  sdf_info: sdf_info
});

// Ligand
export const observationLigandName = data => `${data.code || data.virtual_name}_${OBJECT_TYPE.LIGAND}`;

export const generateMoleculeObject = (data, colourToggle, datasetID) => async dispatch => {
  if (data) {
    return {
      name: `${observationLigandName(data)}${datasetID ? '_' + datasetID : ''}`,
      OBJECT_TYPE: OBJECT_TYPE.LIGAND,
      colour: colourToggle,
      sdf_info: (await dispatch(getLigandData(data))) || data.sdf_info,
      moleculeId: data.id,
      selectionType: SELECTION_TYPE.LIGAND
    };
  } else {
    return null;
  }
};

// Vector
export const generateArrowObject = (data, start, end, name, colour) => ({
  name: `${listTypes.VECTOR}_${name}`,
  OBJECT_TYPE: OBJECT_TYPE.ARROW,
  start: start,
  end: end,
  colour: colour,
  site: data.site,
  moleculeId: data.id,
  selectionType: SELECTION_TYPE.VECTOR
});

// Vector
export const generateCylinderObject = (data, start, end, name, colour) => ({
  name: `${listTypes.VECTOR}_${name}`,
  OBJECT_TYPE: OBJECT_TYPE.CYLINDER,
  start: start,
  end: end,
  colour: colour,
  site: data.site,
  moleculeId: data.id,
  selectionType: SELECTION_TYPE.VECTOR
});

export const normalizeUrlForCurrentProtocol = url => {
  if (!url) {
    return url;
  }

  return typeof location !== 'undefined' && location.protocol === 'https:' ? url.replace('http://', 'https://') : url;
};

const getStructureUrl = data =>
  normalizeUrlForCurrentProtocol(data?.apo_file || data?.pdb_info || data?.virtual_pdb_info);

const getReferenceStructureUrl = (data, field, dispatch) => {
  if (data.virtual_ref_observation == null) return getStructureUrl(data);
  const reference = dispatch(getMoleculeForId(Number(data.virtual_ref_observation)));
  const url = reference?.[field];
  return url && !/(^|\/)(?:None|null)$/.test(url) ? normalizeUrlForCurrentProtocol(url) : null;
};

const getArtefactStructureUrl = data =>
  normalizeUrlForCurrentProtocol(data?.artefacts_file || data?.pdb_info || data?.virtual_pdb_info);

export const getMoleculeObjectName = data => data.code || data.name || data.virtual_name;

// Hit Protein
export const generateHitProteinObject = (data, colourToggle, base_url, datasetID) => async dispatch => {
  const prot_url = getReferenceStructureUrl(data, 'apo_file', dispatch);

  return {
    name: `${getMoleculeObjectName(data)}_${OBJECT_TYPE.HIT_PROTEIN}${datasetID ? '_' + datasetID : ''}`,
    OBJECT_TYPE: OBJECT_TYPE.HIT_PROTEIN,
    sdf_info: (await dispatch(getLigandData(data))) || data.sdf_info,
    colour: colourToggle,
    prot_url,
    moleculeId: data.id,
    selectionType: SELECTION_TYPE.HIT_PROTEIN
  };
};

// Complex
export const generateComplexObject = (data, colourToggle, base_url, datasetID) => async dispatch => {
  const prot_url = getReferenceStructureUrl(data, 'apo_desolv_file', dispatch);

  return {
    name: `${getMoleculeObjectName(data)}_${OBJECT_TYPE.COMPLEX}${datasetID ? '_' + datasetID : ''}`,
    OBJECT_TYPE: OBJECT_TYPE.COMPLEX,
    sdf_info: (await dispatch(getLigandData(data))) || data.sdf_info,
    colour: colourToggle,
    prot_url,
    moleculeId: data.id,
    selectionType: SELECTION_TYPE.COMPLEX
  };
};

// Surface
export const generateSurfaceObject = (data, colourToggle, base_url, datasetID) => async dispatch => {
  const prot_url = getStructureUrl(data);

  return {
    name: `${getMoleculeObjectName(data)}_${OBJECT_TYPE.SURFACE}${datasetID ? '_' + datasetID : ''}`,
    OBJECT_TYPE: OBJECT_TYPE.SURFACE,
    sdf_info: (await dispatch(getLigandData(data))) || data.sdf_info,
    colour: colourToggle,
    prot_url,
    moleculeId: data.id,
    selectionType: SELECTION_TYPE.SURFACE
  };
};

// Artefact chains
export const generateArtefactChains = (data, colourToggle, datasetID) => async dispatch => {
  const artefacts_url = getArtefactStructureUrl(data);

  return {
    name: `${getMoleculeObjectName(data)}_${OBJECT_TYPE.ARTEFACTS}${datasetID ? '_' + datasetID : ''}`,
    OBJECT_TYPE: OBJECT_TYPE.ARTEFACTS,
    sdf_info: (await dispatch(getLigandData(data))) || data.sdf_info,
    colour: colourToggle,
    artefacts_url,
    moleculeId: data.id,
    selectionType: SELECTION_TYPE.ARTEFACTS
  };
};

// Density
export const generateDensityObject = (data, densityObject) => async dispatch => {
  const proteinData = data && data.proteinData;

  const prot_url = getStructureUrl(data);
  let sigmaa_url;
  let diff_url;
  let event_url;

  if (proteinData && proteinData.event_info) {
    event_url = normalizeUrlForCurrentProtocol(proteinData.event_info);
  }

  if (proteinData && proteinData.sigmaa_info) {
    sigmaa_url = normalizeUrlForCurrentProtocol(proteinData.sigmaa_info);
  }

  if (proteinData && proteinData.diff_info) {
    diff_url = normalizeUrlForCurrentProtocol(proteinData.diff_info);
  }

  return {
    name: `${getMoleculeObjectName(data)}_${OBJECT_TYPE.DENSITY}`,
    OBJECT_TYPE: OBJECT_TYPE.DENSITY,
    sdf_info: (await dispatch(getLigandData(data))) || data.sdf_info,
    event_url,
    sigmaa_url,
    diff_url,
    prot_url,
    render_sigmaa: densityObject?.render_2FoFc,
    render_diff: densityObject?.render_FoFc,
    render_event: densityObject?.render_event,
    moleculeId: data.id,
    wireframe: densityObject?.isWireframeStyle,
    selectionType: SELECTION_TYPE.DENSITY
  };
};

export const generateMoleculeId = data => ({
  id: data.id,
  name: data.code || data.virtual_name,
  isInspiration: data.isInspiration || false
});

export const generateMoleculeCompoundId = data => ({
  id: data.id,
  name: data.name || data.virtual_name,
  isCrossReference: data.isCrossReference
});

export const getVectorWithColorByCountOfCompounds = (item, currentVectorCompounds) => {
  var thisSmi = item.name.split(`${listTypes.VECTOR}_`)[1];

  var counter = 0;
  if (currentVectorCompounds) {
    Object.keys(currentVectorCompounds).forEach(compoundKey => {
      var smi = compoundKey.split('_')[0];
      if (smi === thisSmi) {
        counter += currentVectorCompounds[compoundKey]['addition'].length;
      }
    });
  }

  var colour = [1, 0, 0];

  if (counter > 50) {
    colour = [0, 1, 0];
    return { ...item, colour: colour, radius: 0.5 };
  }

  if (counter > 10) {
    colour = [0.5, 1, 0];
    return { ...item, colour: colour, radius: 0.4 };
  }

  if (counter > 0) {
    colour = [1, 1, 0];
    return { ...item, colour: colour, radius: 0.35 };
  }
  return { ...item, colour: colour, radius: 0.3 };
};

export const getRepresentationsByType = (objectsInView, object, objectType, datasetId) => {
  const name = objectType === OBJECT_TYPE.LIGAND && (object.code || object.virtual_name)
    ? observationLigandName(object)
    : `${getMoleculeObjectName(object)}_${objectType}`;
  return objectsInView[name + (datasetId ? '_' + datasetId : '')]?.representations;
};

export const getRepresentationsForDensities = (objectsInView, object) =>
  ['', DENSITY_MAPS.SIGMAA, DENSITY_MAPS.DIFF].flatMap(densityMap => {
    const name = `${getMoleculeObjectName(object)}_${OBJECT_TYPE.DENSITY}${densityMap}`;
    return (objectsInView[name]?.representations || []).map(rep => ({ ...copyRepresentationSettings(rep), densityMap }));
  });
