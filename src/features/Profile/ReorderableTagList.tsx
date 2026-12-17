import {
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

type ReorderableTagListProps = {
  tags: string[];
  onMove: (from: number, to: number) => void;
  renderTag: (tag: string, index: number) => ReactNode;
};

type Drag = {
  el: HTMLElement;
  index: number;
  grabX: number;
  grabY: number;
  x: number;
  y: number;
};

const ANIMATION = {
  duration: 220,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
};

const followPointer = (current: Drag | null) => {
  if (!current) return;
  current.el.style.transform = '';
  const { left, top } = current.el.getBoundingClientRect();
  current.el.style.transform = `translate(${current.x - current.grabX - left}px, ${current.y - current.grabY - top}px) scale(1.06)`;
};

export const ReorderableTagList = ({
  tags,
  onMove,
  renderTag,
}: ReorderableTagListProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const drag = useRef<Drag | null>(null);
  const [draggedTag, setDraggedTag] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the tag order changes
  useLayoutEffect(() => {
    const items = Array.from(listRef.current?.children ?? []) as HTMLElement[];
    const next = new Map<string, { x: number; y: number }>();
    for (const el of items) {
      const key = el.dataset.tag ?? '';
      const last = { x: el.offsetLeft, y: el.offsetTop };
      const first = positions.current.get(key);
      next.set(key, last);
      if (
        first &&
        el !== drag.current?.el &&
        (first.x !== last.x || first.y !== last.y)
      ) {
        el.animate(
          [
            {
              transform: `translate(${first.x - last.x}px, ${first.y - last.y}px)`,
            },
            { transform: 'none' },
          ],
          ANIMATION,
        );
      }
    }
    positions.current = next;
    followPointer(drag.current);
  }, [tags]);

  const startDrag = (event: PointerEvent<HTMLElement>, index: number) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    const { left, top } = el.getBoundingClientRect();
    drag.current = {
      el,
      index,
      grabX: event.clientX - left,
      grabY: event.clientY - top,
      x: event.clientX,
      y: event.clientY,
    };
    setDraggedTag(el.dataset.tag ?? null);
    followPointer(drag.current);
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current) return;
    current.x = event.clientX;
    current.y = event.clientY;
    followPointer(current);
    const list = listRef.current;
    if (!list) return;
    const origin = list.getBoundingClientRect();
    const x = event.clientX - origin.left - list.clientLeft;
    const y = event.clientY - origin.top - list.clientTop;
    const to = (Array.from(list.children) as HTMLElement[]).findIndex(
      (el) =>
        el !== current.el &&
        x >= el.offsetLeft &&
        x <= el.offsetLeft + el.offsetWidth &&
        y >= el.offsetTop &&
        y <= el.offsetTop + el.offsetHeight,
    );
    if (to === -1) return;
    onMove(current.index, to);
    current.index = to;
  };

  const endDrag = () => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    setDraggedTag(null);
    const from = current.el.style.transform;
    current.el.style.transform = '';
    current.el.animate([{ transform: from }, { transform: 'none' }], ANIMATION);
  };

  return (
    <div
      ref={listRef}
      className="relative flex flex-wrap items-center gap-2 rounded-xl border border-line bg-background-darker p-2.5"
    >
      {tags.map((tag, index) => (
        <span
          key={tag}
          data-tag={tag}
          className={`touch-none select-none ${draggedTag ? 'cursor-grabbing' : 'cursor-grab'} ${draggedTag === tag ? 'relative z-10 drop-shadow-lg' : ''}`}
          onPointerDown={(event) => startDrag(event, index)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {renderTag(tag, index)}
        </span>
      ))}
    </div>
  );
};
