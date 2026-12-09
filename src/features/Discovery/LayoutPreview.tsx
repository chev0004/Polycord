import type { DiscoveryLayout } from './discoveryLayout';
import { SkeletonCard } from './ProfileGridSkeleton';

const LINES = [3, 5, 2, 4, 1, 6];
const COLUMNS = 3;
const ZOOM = 0.285;
const CARD_WIDTH = 360;
const GAP = 24;
const WIDTH = COLUMNS * CARD_WIDTH + (COLUMNS - 1) * GAP;

const packIntoColumns = () => {
  const lanes = Array.from({ length: COLUMNS }, () => ({
    cards: [] as number[],
    height: 0,
  }));
  for (const lines of LINES) {
    const lane = lanes.reduce((a, b) => (b.height < a.height ? b : a));
    lane.cards.push(lines);
    lane.height += lines;
  }
  return lanes.map((lane) => lane.cards);
};

export const LayoutPreview = ({ layout }: { layout: DiscoveryLayout }) => (
  <div
    aria-hidden="true"
    style={{ zoom: ZOOM, width: WIDTH }}
    className="[&_.skeleton-shimmer::after]:hidden"
  >
    {layout === 'packed' ? (
      <div className="flex items-start" style={{ gap: GAP }}>
        {packIntoColumns().map((cards) => (
          <div key={cards.join('-')} className="flex-1">
            {cards.map((lines) => (
              <SkeletonCard key={lines} lines={lines} />
            ))}
          </div>
        ))}
      </div>
    ) : (
      <div
        className="grid items-start"
        style={{
          columnGap: GAP,
          gridTemplateColumns: `repeat(${COLUMNS}, 1fr)`,
        }}
      >
        {LINES.map((lines) => (
          <SkeletonCard key={lines} lines={lines} />
        ))}
      </div>
    )}
  </div>
);
