// Observation-code computed uploads store the experiment's unaligned PDB on the design.
// Match the recorded target upload, crystal directory and both assigned sites to the aligned observation.
// The resulting URL always comes from a real observation. Never construct a file path or borrow an inspiration.
const referenceKey = (url, directory, obs) => {
  if (typeof url !== 'string' || obs.xtalform_site == null || obs.canon_site_conf == null) return null;
  try {
    const parsed = new URL(url, window.location.href);
    const [upload, relative] = parsed.pathname.split('/' + directory + '/');
    const segments = relative?.split('/');
    if (segments?.length !== 2 || !segments[0]) return null;
    return JSON.stringify([parsed.origin, upload, segments[0], String(obs.xtalform_site), String(obs.canon_site_conf)]);
  } catch {
    return null;
  }
};

const alignedReceptor = (obs, memberType) => {
  if (!obs) return null;
  if (memberType === 'design') {
    const url = obs.apo_desolv_file;
    return {
      url: url && !/(^|\/)(?:None|null)$/.test(url) ? url : null,
      altloc: obs.altloc,
      designReceptor: 'desolvated'
    };
  }
  return obs.apo_file ? { url: obs.apo_file, altloc: obs.altloc } : null;
};

export const createReviewReceptorResolver = (observations, byId) => {
  const aligned = new Map();
  for (const obs of observations) {
    const key =
      referenceKey(obs.apo_file, 'aligned_files', obs) || referenceKey(obs.apo_desolv_file, 'aligned_files', obs);
    if (key) aligned.set(key, aligned.has(key) ? null : obs);
  }
  return (obs, memberType) => {
    if (!obs) return null;
    if (memberType !== 'design' && obs.apo_file) return alignedReceptor(obs, memberType);
    if (obs.virtual_ref_observation != null) {
      return alignedReceptor(byId.get(String(obs.virtual_ref_observation)), memberType);
    }
    const url = obs.pdb_info || obs.virtual_pdb_info;
    if (typeof url !== 'string' || !url)
      return obs.apo_desolv_file || obs.apo_file ? alignedReceptor(obs, memberType) : null;
    if (url.includes('/crystallographic_files/')) {
      return alignedReceptor(aligned.get(referenceKey(url, 'crystallographic_files', obs)), memberType);
    }
    return memberType === 'design'
      ? { url, altloc: obs.altloc, designReceptor: 'custom' }
      : { url, altloc: obs.altloc };
  };
};
