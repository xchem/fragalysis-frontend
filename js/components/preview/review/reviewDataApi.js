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

const collectRecords = pages => {
  const records = new Map();
  for (const page of pages) {
    for (const record of page) {
      const key = record.id === undefined ? JSON.stringify(record) : String(record.id);
      records.set(key, record);
    }
  }
  return [...records.values()];
};

// The current activity API supports observation/compound filters, but its old upload-target filter excludes
// computed-set results. Keep this reader separate from the preserved LHS activity-loading path.
export const loadReviewScoreData = async ({
  targetId,
  observations,
  active = () => true,
  subscribeVisible,
  onPartial
}) => {
  const definitions = `${base_url}/api/assay_data_property/?target=${encodeURIComponent(targetId)}`;
  const byId = new Map();
  const observationUrls = new Set();
  const compoundUrls = new Set();
  for (const { id, cmpd } of observations) {
    const urls = [];
    if (id != null) {
      urls.push(`${base_url}/api/activity_data/?site_observation=${encodeURIComponent(id)}`);
      observationUrls.add(urls[0]);
    }
    if (cmpd != null) {
      const url = `${base_url}/api/activity_data/?compound=${encodeURIComponent(cmpd)}`;
      urls.push(url);
      compoundUrls.add(url);
    }
    byId.set(String(id), urls);
  }
  const pending = new Set([definitions, ...observationUrls, ...compoundUrls]);
  const pages = new Map();
  const publishedUrls = new Set();
  const readyIds = new Set();
  let visible = [];
  let timer;
  let failed = false;
  const currentOwner = () => !failed && active();
  const publishVisible = () => {
    timer = undefined;
    if (!onPartial || !active() || !pages.has(definitions)) return;
    let changed = false;
    for (const id of visible) {
      const urls = byId.get(id);
      if (!readyIds.has(id) && urls?.every(url => pages.has(url))) {
        readyIds.add(id);
        urls.forEach(url => publishedUrls.add(url));
        changed = true;
      }
    }
    if (changed)
      onPartial({
        definitions: pages.get(definitions),
        records: collectRecords(Array.from(publishedUrls, url => pages.get(url))),
        readyIds: new Set(readyIds)
      });
  };
  const schedulePublish = () => {
    if (onPartial && timer === undefined && visible.some(id => !readyIds.has(id))) {
      timer = setTimeout(publishVisible, 80);
    }
  };
  const unsubscribe = subscribeVisible?.(ids => {
    visible = ids;
    schedulePublish();
  });
  const read = async () => {
    while (currentOwner() && pending.size) {
      let next = pending.values().next().value;
      if (next !== definitions) {
        for (const id of visible) {
          const priority = byId.get(id)?.find(url => pending.has(url));
          if (priority) {
            next = priority;
            break;
          }
        }
      }
      pending.delete(next);
      try {
        pages.set(next, await paginated(next, currentOwner));
        if (currentOwner()) schedulePublish();
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(4, pending.size) }, read));
    if (!active()) return { definitions: [], records: [] };
    return {
      definitions: pages.get(definitions),
      records: collectRecords([...observationUrls, ...compoundUrls].map(url => pages.get(url)))
    };
  } catch (error) {
    clearTimeout(timer);
    publishVisible();
    throw error;
  } finally {
    unsubscribe?.();
    clearTimeout(timer);
  }
};
