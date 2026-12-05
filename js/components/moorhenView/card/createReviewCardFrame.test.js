import { createReviewCardFrame } from './createReviewCardFrame';

const deferred = () => {
  let resolve;
  const promise = new Promise(done => {
    resolve = done;
  });
  return { resolve, promise };
};

const open = () => {
  const onError = jest.fn();
  const close = createReviewCardFrame(document.body, {
    title: 'design',
    scriptUrl: '/bundles/review-card-test.js',
    assetRoot: '/moorhen',
    onReady: jest.fn(),
    onError
  });
  const frame = document.body.lastElementChild;
  const start = mount => {
    frame.contentWindow.FragalysisReviewCard = { mount };
    frame.contentDocument.querySelector('script').dispatchEvent(new Event('load'));
  };
  return { frame, start, close, onError };
};

describe('isolated Review card frame lifetime', () => {
  it('closes before the entry loads and ignores its obsolete callback', async () => {
    expect.hasAssertions();
    const card = open();
    const load = card.frame.contentDocument.querySelector('script').onload;
    await card.close();
    load();
    expect(card.frame.isConnected).toBe(false);
    expect(card.onError).not.toHaveBeenCalled();
  });

  it('disposes late initialization and leaves the sibling frame usable while native deletion drains', async () => {
    expect.hasAssertions();
    const first = open();
    const second = open();
    const initialization = deferred();
    const deletion = deferred();
    const disposeFirst = jest.fn();
    const disposeSecond = jest.fn(() => deletion.promise);
    let firstOptions;
    first.start(options => {
      firstOptions = options;
      return initialization.promise;
    });
    second.start(async () => disposeSecond);
    await first.close();
    expect(firstOptions.signal.aborted).toBe(true);
    expect(second.frame.isConnected).toBe(true);
    firstOptions.onError(Error('obsolete'));
    initialization.resolve(disposeFirst);
    await Promise.resolve();
    expect(disposeFirst).toHaveBeenCalledTimes(1);
    expect(first.onError).not.toHaveBeenCalled();
    const closing = second.close();
    expect(second.close()).toBe(closing);
    expect(second.frame.isConnected).toBe(true);
    deletion.resolve();
    await closing;
    expect(disposeSecond).toHaveBeenCalledTimes(1);
    expect(second.frame.isConnected).toBe(false);
  });
});
