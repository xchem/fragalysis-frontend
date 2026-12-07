import { api, METHOD } from '../../../utils/api';
import { base_url } from '../../routes/constants';
import { getQualityStatusPages } from '../molecule/moleculeView/qualityStatus/api/api';

const qualityUrl = `${base_url}/api/site_observation_quality/`;

export const loadReviewHistory = async (observationId, active) => {
  const records = await getQualityStatusPages(observationId, active);
  return records
    .filter(record => !(record.auto_assigned && record.comment === 'Created on load'))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.id - a.id);
};

export const savePersonalReview = async (observationId, grade, comment, user) => {
  let record;
  try {
    const { data } = await api({
      url: qualityUrl,
      method: METHOD.POST,
      data: { site_observation: observationId, main_status: false, status: grade, comment }
    });
    record = data;
  } catch (error) {
    if (error.response?.status === 400) {
      throw new Error('The server could not accept this review. Your grade and comment are kept.');
    }
    if (error.response?.status === 403 || error.response?.status === 401) {
      throw new Error('Sign in with permission to save a review. Your draft is kept.');
    }
    throw new Error('Save could not be confirmed. Check History before retrying.');
  }
  if (
    !Number.isInteger(record?.id) ||
    record.id <= 0 ||
    record.site_observation !== observationId ||
    record.main_status !== false ||
    record.comment !== comment ||
    String(record.user) !== String(user) ||
    record.status !== grade ||
    !Number.isFinite(Date.parse(record.timestamp))
  )
    throw new Error('Save could not be confirmed. Check History before retrying.');
  return record;
};
