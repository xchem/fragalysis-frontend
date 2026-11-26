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

export const createReviewReceptorResolver = (observations, byId) => {
  const aligned = new Map();
  for (const obs of observations) {
    const key = referenceKey(obs.apo_file, 'aligned_files', obs);
    if (key) aligned.set(key, aligned.has(key) ? null : obs);
  }
  return obs => {
    if (!obs) return null;
    if (obs.apo_file) return { url: obs.apo_file, altloc: obs.altloc };
    if (obs.virtual_ref_observation != null) {
      const ref = byId.get(String(obs.virtual_ref_observation));
      return ref?.apo_file ? { url: ref.apo_file, altloc: ref.altloc } : null;
    }
    const url = obs.pdb_info || obs.virtual_pdb_info;
    if (typeof url !== 'string' || !url) return null;
    if (!url.includes('/crystallographic_files/')) return { url, altloc: obs.altloc };
    const ref = aligned.get(referenceKey(url, 'crystallographic_files', obs));
    return ref ? { url: ref.apo_file, altloc: ref.altloc } : null;
  };
};
