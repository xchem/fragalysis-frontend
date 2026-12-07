import { api } from '../../../utils/api';
import { base_url } from '../../routes/constants';

const paginated = async (url, active) => {
  const results = [];
  const visited = new Set();
  while (url && active()) {
    if (visited.has(url)) throw new Error('Repeated Review score page');
    visited.add(url);
    const { data } = await api({ url });
    if (!active()) return [];
    if (Array.isArray(data)) return [...results, ...data];
    if (!Array.isArray(data?.results)) throw new Error('Invalid Review score response');
    results.push(...data.results);
    url = data.next;
  }
  return results;
};

const uniqueIds = values => [...new Set(values.filter(value => value !== null && value !== undefined).map(String))];

// The current activity API supports observation/compound filters, but its old upload-target filter excludes
// computed-set results. Keep this reader separate from the preserved LHS activity-loading path.
export const loadReviewScoreData = async ({ targetId, observations, active = () => true }) => {
  const requests = [
    `${base_url}/api/assay_data_property/?target=${encodeURIComponent(targetId)}`,
    ...uniqueIds(observations.map(item => item.id)).map(
      id => `${base_url}/api/activity_data/?site_observation=${encodeURIComponent(id)}`
    ),
    ...uniqueIds(observations.map(item => item.cmpd)).map(
      id => `${base_url}/api/activity_data/?compound=${encodeURIComponent(id)}`
    )
  ];
  const pages = [];
  let index = 0;
  let failed = false;
  const currentOwner = () => !failed && active();
  // Bound the complete request, including pagination. Stop scheduling when the panel/input owner disappears.
  await Promise.all(
    Array.from({ length: Math.min(4, requests.length) }, async () => {
      while (currentOwner() && index < requests.length) {
        const current = index++;
        try {
          pages[current] = await paginated(requests[current], currentOwner);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    })
  );
  const records = new Map();
  pages.slice(1).forEach(page =>
    page.forEach(record => {
      const key = record.id === undefined ? JSON.stringify(record) : String(record.id);
      records.set(key, record);
    })
  );
  return { definitions: pages[0] || [], records: [...records.values()] };
};
