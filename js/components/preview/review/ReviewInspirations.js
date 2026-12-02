import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { ReviewInspirationImage } from './ReviewInspirationImage';
import { ReviewCenterButton } from './ReviewCenterButton';
import { ReviewObservationLink } from './ReviewObservationLink';
import { useCardView } from './ReviewCardView';
import { EventMapControl } from './ReviewEventMap';

const WIDTH = 144;
const GAP = 8;
const STRIDE = WIDTH + GAP;
const useStyles = makeStyles({
  root: { height: 132, flexShrink: 0, minWidth: 0 },
  viewport: { height: 112, overflowX: 'auto', overflowY: 'hidden', position: 'relative' },
  track: { position: 'relative', height: 96 },
  item: { position: 'absolute', top: 0, width: WIDTH, height: 96 },
  image: { height: 68 },
  footer: { display: 'flex', alignItems: 'center', gap: 4, height: 28, minWidth: 0 },
  empty: { paddingTop: 12 },
  unavailable: {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflowWrap: 'anywhere'
  }
});

export const ReviewInspirations = ({ item }) => {
  const classes = useStyles();
  const showMaps = useCardView()?.in3D && Boolean(item.inspirations?.length || item.missingInspirationIds?.length);
  const members = useMemo(
    () => [...(item.inspirations || []), ...(item.missingInspirationIds || []).map(id => ({ id, unavailable: true }))],
    [item.inspirations, item.missingInspirationIds]
  );
  const viewportRef = useRef(null);
  const [viewport, setViewport] = useState({ width: 0, left: 0 });
  const measure = useCallback(() => {
    const node = viewportRef.current;
    if (!node) return;
    const next = { width: node.clientWidth || node.getBoundingClientRect().width, left: node.scrollLeft };
    setViewport(previous => (previous.width === next.width && previous.left === next.left ? previous : next));
  }, []);
  const order = useMemo(() => JSON.stringify(members.map(member => member.id)), [members]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(viewportRef.current);
    measure();
    return () => observer.disconnect();
  }, [measure]);
  useLayoutEffect(() => {
    viewportRef.current.scrollLeft = 0;
    measure();
  }, [order, measure]);
  const totalWidth = Math.max(0, members.length * STRIDE - GAP);
  const left = Math.min(viewport.left, Math.max(0, totalWidth - viewport.width));
  const start = Math.max(0, Math.floor(left / STRIDE) - 1);
  const end = viewport.width ? Math.min(members.length, Math.ceil((left + viewport.width) / STRIDE) + 1) : 0;
  return (
    <section
      className={classes.root}
      style={showMaps ? { height: 156 } : undefined}
      aria-label={`Inspirations for ${item.label}`}
    >
      <Typography component="h3" sx={{ fontSize: 12, fontWeight: 'bold' }}>
        Inspirations ({members.length})
      </Typography>
      <div
        ref={viewportRef}
        className={classes.viewport}
        style={showMaps ? { height: 136 } : undefined}
        role="region"
        aria-label={`Scroll inspirations for ${item.label}`}
        tabIndex={members.length ? 0 : -1}
        onScroll={measure}
      >
        {!members.length ? (
          <Typography color="textSecondary" className={classes.empty}>
            No inspirations available.
          </Typography>
        ) : (
          <div className={classes.track} style={{ width: totalWidth, height: showMaps ? 120 : undefined }}>
            {members.slice(start, end).map((member, offset) => (
              <div key={member.id} className={classes.item} style={{ left: (start + offset) * STRIDE }}>
                {member.unavailable ? (
                  <Typography color="textSecondary" className={classes.unavailable}>
                    Inspiration {member.id} unavailable
                  </Typography>
                ) : (
                  <>
                    <div className={classes.image}>
                      <ReviewInspirationImage item={member} />
                    </div>
                    <div className={classes.footer}>
                      <ReviewCenterButton item={member} />
                      <ReviewObservationLink item={member} />
                    </div>
                  </>
                )}
                {showMaps && <EventMapControl member={member} />}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
