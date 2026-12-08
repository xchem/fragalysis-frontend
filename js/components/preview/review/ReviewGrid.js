import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { makeStyles, useTheme } from '../../../ui/styles';
import { ReviewCard, REVIEW_CARD_HEIGHT, REVIEW_CARD_WIDTH } from './ReviewCard';
import { useReview } from './ReviewContext';

const OVERSCAN_ROWS = 3;
const useStyles = makeStyles({
  viewport: {
    flex: '1 1 auto',
    minHeight: 0,
    overflow: 'auto',
    overflowAnchor: 'none'
  },
  list: {
    position: 'relative'
  },
  grid: {
    position: 'absolute',
    left: 0,
    right: 0,
    display: 'grid'
  }
});

export const ReviewGrid = ({
  items,
  renderHeading,
  renderImage,
  renderActions,
  renderDetails,
  onVisibleIds,
  scale = 1,
  Card = ReviewCard
}) => {
  const classes = useStyles();
  const theme = useTheme();
  const reportViewport = useReview()?.reportViewport;
  const viewportRef = useRef(null);
  const previousLayout = useRef(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0, top: 0 });
  const gap = Number.parseFloat(theme.spacing(2));
  const stride = REVIEW_CARD_HEIGHT + gap;
  // The scroll viewport is outside the zoomed list. Lay out and virtualize rows in the list's coordinates.
  const width = viewport.width / scale;
  const height = viewport.height / scale;
  const columns = Math.max(1, Math.floor((width + gap) / (REVIEW_CARD_WIDTH + gap)));
  const rows = Math.ceil(items.length / columns);
  const totalHeight = Math.max(0, rows * stride - gap);
  const top = Math.min(viewport.top / scale, Math.max(0, totalHeight - height));
  const firstRow = Math.max(0, Math.floor(top / stride) - OVERSCAN_ROWS);
  const endRow = Math.min(rows, Math.ceil((top + height) / stride) + OVERSCAN_ROWS);
  const start = firstRow * columns;
  const end = viewport.width && viewport.height ? endRow * columns : 0;
  const orderKey = useMemo(() => JSON.stringify(items.map(item => item.id)), [items]);
  const mountedItems = useMemo(() => items.slice(start, end), [items, start, end]);
  // Overscanned cards are mounted too. Only the rows inside the viewport get score priority.
  const visibleStart = Math.floor((top + gap) / stride) * columns;
  const visibleEnd = end && Math.ceil((top + height) / stride) * columns;
  const visibleKey = useMemo(
    () => onVisibleIds && JSON.stringify(items.slice(visibleStart, visibleEnd).map(item => item.id)),
    [items, visibleStart, visibleEnd, onVisibleIds]
  );
  useLayoutEffect(() => {
    if (onVisibleIds) onVisibleIds(JSON.parse(visibleKey));
  }, [onVisibleIds, visibleKey]);
  useLayoutEffect(() => () => onVisibleIds?.([]), [onVisibleIds]);
  const committedPlacements = useRef(new Map());
  const placements = useMemo(() => {
    // A keyed child behind a retained sibling is moved in the DOM by React.
    // Disconnect its iframe before that move can silently reset the document.
    const next = new Map();
    let lastRetainedIndex = -1;
    mountedItems.forEach(({ id }, index) => {
      const previous = committedPlacements.current.get(id);
      const moved = previous && previous.index < lastRetainedIndex;
      if (previous && !moved) lastRetainedIndex = previous.index;
      next.set(id, { index, sceneKey: (previous?.sceneKey || 0) + (moved ? 1 : 0) });
    });
    return next;
  }, [mountedItems]);
  useLayoutEffect(() => {
    committedPlacements.current = placements;
  }, [placements]);

  const measure = useCallback(() => {
    const node = viewportRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const next = {
      width: node.clientWidth || rect.width,
      height: node.clientHeight || rect.height,
      top: node.scrollTop
    };
    setViewport(previous =>
      previous.width === next.width && previous.height === next.height && previous.top === next.top ? previous : next
    );
    reportViewport?.(next.height, REVIEW_CARD_HEIGHT);
  }, [reportViewport]);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(viewportRef.current);
    measure();
    return () => observer.disconnect();
  }, [measure]);

  useLayoutEffect(() => {
    const previous = previousLayout.current;
    previousLayout.current = { orderKey, scale, columns };
    if (!previous || previous.orderKey !== orderKey) {
      viewportRef.current.scrollTop = 0;
      measure();
    } else if (previous.scale !== scale) {
      // Keep the first visible observation in view as its row and size change.
      const oldRow = viewport.top / (stride * previous.scale);
      const firstItem = Math.floor(oldRow) * previous.columns;
      const newRow = Math.floor(firstItem / columns);
      viewportRef.current.scrollTop = (newRow + (oldRow % 1)) * stride * scale;
      measure();
    }
  }, [orderKey, scale, columns, stride, viewport.top, measure]);

  return (
    <div
      ref={viewportRef}
      className={classes.viewport}
      role="region"
      aria-label="Review thumbnails"
      tabIndex={0}
      onScroll={measure}
    >
      <div
        role="list"
        aria-label="Review observations"
        className={classes.list}
        style={{ height: totalHeight, zoom: scale }}
      >
        <div
          role="presentation"
          className={classes.grid}
          style={{
            top: firstRow * stride,
            gridTemplateColumns: `repeat(${columns}, minmax(0, ${REVIEW_CARD_WIDTH}px))`,
            gridAutoRows: REVIEW_CARD_HEIGHT,
            gap
          }}
        >
          {mountedItems.map((item, index) => (
            <Card
              key={item.id}
              id={item.id}
              label={item.label}
              heading={renderHeading?.(item)}
              image={renderImage(item, placements.get(item.id).sceneKey)}
              actions={renderActions?.(item)}
              details={renderDetails?.(item)}
              position={start + index + 1}
              total={items.length}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
