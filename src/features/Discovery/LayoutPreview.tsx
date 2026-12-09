import type { DiscoveryLayout } from './discoveryLayout';
import { SkeletonCard } from './ProfileGridSkeleton';

const LINES = [3, 5, 2, 4, 1, 6];
const CARD_WIDTH = 360;
const GAP = 24;

type LayoutPreviewProps = {
  layout: DiscoveryLayout;
  columns: number;
  zoom: number;
};

const packIntoColumns = (columns: number) => {
  const lanes = Array.from({ length: columns }, () => ({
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

export const LayoutPreview = ({
  layout,
  columns,
  zoom,
}: LayoutPreviewProps) => {
  const width = columns * CARD_WIDTH + (columns - 1) * GAP;

  return (
    <div
      aria-hidden="true"
      style={{ zoom, width }}
      className="[&_.skeleton-shimmer::after]:hidden"
    >
      {layout === 'packed' ? (
        <div className="flex items-start" style={{ gap: GAP }}>
          {packIntoColumns(columns).map((cards) => (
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
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
          }}
        >
          {LINES.map((lines) => (
            <SkeletonCard key={lines} lines={lines} />
          ))}
        </div>
      )}
    </div>
  );
};
