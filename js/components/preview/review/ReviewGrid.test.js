import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { ReviewGrid } from './ReviewGrid';
import { ReviewContext } from './ReviewContext';

const items = Array.from({ length: 10000 }, (_value, id) => ({ id, label: `v${id}` }));
const themedGrid = (data, renderImage, reportViewport, scale, onVisibleIds) => (
  <ThemeProvider theme={getTheme()}>
    <ReviewContext.Provider value={{ reportViewport }}>
      <ReviewGrid items={data} renderImage={renderImage} scale={scale} onVisibleIds={onVisibleIds} />
    </ReviewContext.Provider>
  </ThemeProvider>
);

const withViewport = check => {
  let width = 640;
  let height = 448;
  const observers = [];
  const originalObserver = global.ResizeObserver;
  global.ResizeObserver = class {
    constructor(notify) {
      this.notify = notify;
      observers.push(this);
    }
    observe(node) {
      this.node = node;
    }
    disconnect() {
      this.node = null;
    }
  };
  const bounds = jest
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(() => ({ width, height }));
  const resize = (nextWidth, nextHeight) => {
    width = nextWidth;
    height = nextHeight;
    act(() => observers.filter(observer => observer.node).forEach(observer => observer.notify()));
  };
  try {
    check({ resize, observers });
  } finally {
    cleanup();
    bounds.mockRestore();
    global.ResizeObserver = originalObserver;
  }
};
const labels = () => screen.getAllByRole('listitem').map(item => item.getAttribute('aria-label'));

describe('responsive virtual review grid', () => {
  it('mounts three rows on each side of the visible rows, bounded by the ends of the list', () => {
    expect.hasAssertions();
    withViewport(() => {
      const renderImage = jest.fn(item => <span>Image {item.label}</span>);
      const reportViewport = jest.fn();
      const onVisibleIds = jest.fn();
      const view = render(themedGrid(items, renderImage, reportViewport, 1, onVisibleIds));
      const viewport = screen.getByRole('region', { name: 'Review thumbnails' });
      expect(labels()).toStrictEqual(['v0', 'v1', 'v2', 'v3']);
      expect(renderImage).toHaveBeenCalledTimes(4);
      expect(onVisibleIds).toHaveBeenLastCalledWith([0]);
      expect(reportViewport).toHaveBeenLastCalledWith(448, 540);
      expect(screen.queryByText('Image v100')).not.toBeInTheDocument();
      fireEvent.scroll(viewport, { target: { scrollTop: 26000 } });
      expect(screen.queryByText('Image v0')).not.toBeInTheDocument();
      expect(screen.getByRole('listitem', { name: 'v47', exact: true })).toHaveAttribute('aria-posinset', '48');
      // Rows 46 and 47 are partially visible.
      expect(onVisibleIds).toHaveBeenLastCalledWith([46, 47]);
      expect(labels()).toStrictEqual(['v43', 'v44', 'v45', 'v46', 'v47', 'v48', 'v49', 'v50']);
      expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-setsize', '10000');
      const totalHeight = Number.parseFloat(screen.getByRole('list').style.height);
      fireEvent.scroll(viewport, { target: { scrollTop: totalHeight - 448 } });
      expect(labels()).toStrictEqual(['v9996', 'v9997', 'v9998', 'v9999']);
      fireEvent.scroll(viewport, { target: { scrollTop: 0 } });
      expect(labels()[0]).toBe('v0');
      expect(screen.queryByRole('button', { name: 'Show more observations' })).not.toBeInTheDocument();
      view.unmount();
      expect(onVisibleIds).toHaveBeenLastCalledWith([]);
    });
  });

  it('reflows on width/height changes, including a viewport narrower than one card', () => {
    expect.hasAssertions();
    withViewport(({ resize }) => {
      render(themedGrid(items, () => null));
      resize(850, 672);
      expect(screen.getAllByRole('listitem')).toHaveLength(10);
      expect(screen.getByRole('presentation').style.gridTemplateColumns).toBe('repeat(2, minmax(0, 360px))');
      expect(screen.getByRole('presentation').style.gridAutoRows).toBe('540px');
      resize(150, 224);
      expect(labels()).toStrictEqual(['v0', 'v1', 'v2', 'v3']);
      expect(screen.getByRole('presentation').style.gridTemplateColumns).toBe('repeat(1, minmax(0, 360px))');
      resize(640, 448);
      expect(labels()).toHaveLength(4);
    });
  });

  it('fits more columns and virtualizes through the last scaled row at the same pane height', () => {
    expect.hasAssertions();
    withViewport(() => {
      const renderImage = () => null;
      const reportViewport = jest.fn();
      const view = render(themedGrid(items, renderImage, reportViewport));
      const viewport = screen.getByRole('region', { name: 'Review thumbnails' });
      fireEvent.scroll(viewport, { target: { scrollTop: 60 * 556 } });
      view.rerender(themedGrid(items, renderImage, reportViewport, 0.5));
      expect(viewport.scrollTop).toBe(20 * 278);
      expect(screen.getByRole('listitem', { name: 'v60' })).toBeInTheDocument();
      fireEvent.scroll(viewport, { target: { scrollTop: 0 } });
      expect(screen.getByRole('presentation').style.gridTemplateColumns).toBe('repeat(3, minmax(0, 360px))');
      expect(screen.getAllByRole('listitem')).toHaveLength(15);
      fireEvent.scroll(viewport, { target: { scrollTop: 5560 } });
      expect(labels()).toStrictEqual(items.slice(51, 75).map(item => item.label));
      const scrollHeight = Number.parseFloat(screen.getByRole('list').style.height) * 0.5;
      fireEvent.scroll(viewport, { target: { scrollTop: scrollHeight - 448 } });
      expect(labels().at(-1)).toBe('v9999');
      expect(reportViewport).toHaveBeenLastCalledWith(448, 540);
    });
  });

  it('resets scrolling after filtering/reordering, but retains it for an unchanged logical result', () => {
    expect.hasAssertions();
    withViewport(({ observers }) => {
      const image = () => null;
      const view = render(themedGrid(items, image));
      const viewport = screen.getByRole('region', { name: 'Review thumbnails' });
      fireEvent.scroll(viewport, { target: { scrollTop: 22400 } });
      const before = labels();
      view.rerender(themedGrid([...items], image));
      expect(labels()).toStrictEqual(before);
      expect(viewport.scrollTop).toBe(22400);
      view.rerender(themedGrid([items[9000], items[2]], image));
      expect(labels()).toStrictEqual(['v9000', 'v2']);
      expect(viewport.scrollTop).toBe(0);
      view.rerender(themedGrid([items[2], items[9000]], image));
      expect(labels()).toStrictEqual(['v2', 'v9000']);
      view.unmount();
      expect(observers.every(observer => !observer.node)).toBe(true);
      act(() => observers.forEach(observer => observer.notify()));
    });
  });

  it('restarts only scenes whose card DOM nodes move, including a reversed list’s middle card', () => {
    expect.hasAssertions();
    withViewport(({ resize }) => {
      resize(1400, 700);
      const data = items.slice(0, 3);
      const image = (item, sceneKey) => <iframe key={sceneKey} title={item.label} />;
      const frames = () => Object.fromEntries([...document.querySelectorAll('iframe')].map(f => [f.title, f]));
      const view = render(themedGrid(data, image));
      const before = frames();
      view.rerender(themedGrid([...data].reverse(), image));
      const reversed = frames();
      expect(reversed.v2).toBe(before.v2);
      expect(reversed.v1).not.toBe(before.v1);
      expect(reversed.v0).not.toBe(before.v0);
      view.rerender(themedGrid([data[1], data[0]], image));
      view.rerender(themedGrid([data[2], data[1], data[0]], image));
      expect(frames().v1).toBe(reversed.v1);
      expect(frames().v0).toBe(reversed.v0);
    });
  });
});
