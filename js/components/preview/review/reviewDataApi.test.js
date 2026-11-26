import { api } from '../../../utils/api';
import { loadReviewScoreData } from './reviewDataApi';

jest.mock('../../../utils/api', () => ({ api: jest.fn() }));
jest.mock('../../routes/constants', () => ({ base_url: '' }));
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const response = results => ({ data: { results, next: null } });
const paginatedApi = record => async ({ url }) => {
  if (url.includes('assay_data_property')) return response([{ id: 3, data_type: 'float' }]);
  if (url.includes('site_observation')) return { data: { results: [record], next: '/next' } };
  if (url === '/next') return response([{ id: 6, compound: 5, text_value: 'text' }]);
  return response([record]);
};

describe('review score reads', () => {
  it('uses supported observation/compound filters, follows pagination and deduplicates overlapping result IDs', async () => {
    expect.hasAssertions();
    api.mockReset();
    const record = { id: 5, site_observation: 1, computed_set: 7, float_value: 0 };
    api.mockImplementation(paginatedApi(record));
    const result = await loadReviewScoreData({
      targetId: 1,
      observations: [
        { id: 1, cmpd: 5 },
        { id: 1, cmpd: 5 }
      ]
    });
    expect(result.records).toStrictEqual([record, { id: 6, compound: 5, text_value: 'text' }]);
    expect(result.definitions).toStrictEqual([{ id: 3, data_type: 'float' }]);
    expect(api.mock.calls.map(([request]) => request.url)).toStrictEqual(
      expect.arrayContaining([
        '/api/assay_data_property/?target=1',
        '/api/activity_data/?site_observation=1',
        '/api/activity_data/?compound=5',
        '/next'
      ])
    );
    expect(api).toHaveBeenCalledTimes(4);
    expect(api.mock.calls.every(([request]) => !request.url.includes('result_upload__target') && !request.method)).toBe(
      true
    );
  });

  it('bounds requests through all pages instead of issuing one unbounded request per card', async () => {
    expect.hasAssertions();
    api.mockReset();
    let pending = 0;
    let maximum = 0;
    api.mockImplementation(async () => {
      pending++;
      maximum = Math.max(maximum, pending);
      await new Promise(resolve => setTimeout(resolve, 1));
      pending--;
      return response([]);
    });
    await loadReviewScoreData({
      targetId: 1,
      observations: Array.from({ length: 15 }, (_, id) => ({ id, cmpd: id % 3 }))
    });
    expect(maximum).toBe(4);
    expect(pending).toBe(0);
    expect(api).toHaveBeenCalledTimes(19);
  });

  it('stops queued reads and pagination when their owner is cancelled', async () => {
    expect.hasAssertions();
    api.mockReset();
    const work = [];
    let active = true;
    api.mockImplementation(() => {
      const request = deferred();
      work.push(request);
      return request.promise;
    });
    const pending = loadReviewScoreData({
      targetId: 1,
      observations: Array.from({ length: 10 }, (_, id) => ({ id })),
      active: () => active
    });
    expect(work).toHaveLength(4);
    active = false;
    work.forEach(request => request.resolve({ data: { results: [{ id: 1 }], next: '/more' } }));
    expect(await pending).toStrictEqual({ definitions: [], records: [] });
    expect(api).toHaveBeenCalledTimes(4);
  });

  it('reports failures and stops the remaining queue without falsely acknowledging empty scores', async () => {
    expect.hasAssertions();
    api.mockReset();
    const work = [];
    api.mockImplementation(() => {
      const request = deferred();
      work.push(request);
      return request.promise;
    });
    const pending = loadReviewScoreData({ targetId: 1, observations: Array.from({ length: 10 }, (_, id) => ({ id })) });
    const rejection = pending.catch(error => error);
    work[0].reject(new Error('offline'));
    expect(await rejection).toHaveProperty('message', 'offline');
    work.slice(1).forEach(request => request.resolve(response([])));
    await Promise.resolve();
    expect(api).toHaveBeenCalledTimes(4);
  });

  it('rejects malformed response shapes and pagination loops', async () => {
    expect.hasAssertions();
    api.mockReset();
    api.mockResolvedValueOnce({ data: {} });
    await expect(loadReviewScoreData({ targetId: 1, observations: [] })).rejects.toThrow(
      'Invalid Review score response'
    );
    api.mockResolvedValue({ data: { results: [], next: '/loop' } });
    await expect(loadReviewScoreData({ targetId: 1, observations: [] })).rejects.toThrow('Repeated Review score page');
  });
});
