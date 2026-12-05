// Model one backend pose per design with separate pose and observation IDs.
export const designPose = observation => ({
  id: 1000 + observation.id,
  display_name: observation.code,
  code: observation.code,
  compound: observation.cmpd,
  main_site_observation: observation.id,
  site_observations: [observation.id]
});
