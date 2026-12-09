import type { DiscoveryLayout } from './discoveryLayout';
import { SkeletonCard } from './ProfileGridSkeleton';

const CARDS = [
  { id: 'a', lines: 3 },
  { id: 'b', lines: 4 },
  { id: 'c', lines: 2 },
  { id: 'd', lines: 15 },
  { id: 'e', lines: 3 },
  { id: 'f', lines: 5 },
];
const COLUMNS = 3;
const ZOOM = 0.27;
const CARD_WIDTH = 360;
const GAP = 24;
const WIDTH = COLUMNS * CARD_WIDTH + (COLUMNS - 1) * GAP;
const CARD_HEIGHT = 346;
const LINE_HEIGHT = 18;

const packIntoColumns = () => {
  const lanes = Array.from({ length: COLUMNS }, () => ({
    cards: [] as (typeof CARDS)[number][],
    height: 0,
  }));
  for (const card of CARDS) {
    const lane = lanes.reduce((a, b) => (b.height < a.height ? b : a));
    lane.cards.push(card);
    lane.height += CARD_HEIGHT + card.lines * LINE_HEIGHT;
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
          <div key={cards[0].id} className="flex-1">
            {cards.map(({ id, lines }) => (
              <SkeletonCard key={id} lines={lines} />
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
        {CARDS.map(({ id, lines }) => (
          <SkeletonCard key={id} lines={lines} />
        ))}
      </div>
    )}
  </div>
);
