import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

type ReorderableTagListProps = {
  tags: string[];
  onReorder: (tags: string[]) => void;
  renderTag: (tag: string, index: number) => ReactNode;
};

type Drag = {
  tag: string;
  el: HTMLElement;
  grabX: number;
  grabY: number;
  x: number;
  y: number;
  frame: number;
};

const ANIMATION = {
  duration: 220,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
};

const toListSpace = (list: HTMLElement, x: number, y: number) => {
  const origin = list.getBoundingClientRect();
  return {
    x: x - origin.left - list.clientLeft,
    y: y - origin.top - list.clientTop,
  };
};

const followPointer = (node: HTMLElement, drag: Drag) => {
  node.style.transform = `translate(${drag.x - drag.grabX}px, ${drag.y - drag.grabY}px) scale(1.06)`;
};

const insertionIndex = (list: HTMLElement, drag: Drag) => {
  const style = getComputedStyle(list);
  const left = Number.parseFloat(style.paddingLeft);
  const right = list.clientWidth - Number.parseFloat(style.paddingRight);
  const top = Number.parseFloat(style.paddingTop);
  const columnGap = Number.parseFloat(style.columnGap) || 0;
  const rowGap = Number.parseFloat(style.rowGap) || 0;
  const pointer = toListSpace(list, drag.x, drag.y);
  const centerX = pointer.x - drag.grabX + drag.el.offsetWidth / 2;
  const centerY = pointer.y - drag.grabY + drag.el.offsetHeight / 2;
  const others = (Array.from(list.children) as HTMLElement[]).filter(
    (el) => el !== drag.el,
  );
  let nearest = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (let slot = 0; slot <= others.length; slot += 1) {
    let x = left;
    let y = top;
    let rowHeight = 0;
    for (const el of [...others.slice(0, slot), drag.el]) {
      if (x > left && x + el.offsetWidth > right) {
        x = left;
        y += rowHeight + rowGap;
        rowHeight = 0;
      }
      if (el === drag.el) break;
      x += el.offsetWidth + columnGap;
      rowHeight = Math.max(rowHeight, el.offsetHeight);
    }
    const distance =
      (x + drag.el.offsetWidth / 2 - centerX) ** 2 +
      (y + drag.el.offsetHeight / 2 - centerY) ** 2;
    if (distance < nearestDistance) {
      nearest = slot;
      nearestDistance = distance;
    }
  }
  return nearest;
};

export const ReorderableTagList = ({
  tags,
  onReorder,
  renderTag,
}: ReorderableTagListProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement | null>(null);
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const drag = useRef<Drag | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [floating, setFloating] = useState<string | null>(null);
  const shown = order ?? tags;
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  useEffect(() => () => stopListening.current?.(), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the tag order changes
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const next = new Map<string, { x: number; y: number }>();
    for (const el of Array.from(list.children) as HTMLElement[]) {
      const key = el.dataset.tag ?? '';
      const last = { x: el.offsetLeft, y: el.offsetTop };
      const first = positions.current.get(key);
      next.set(key, last);
      if (first && (first.x !== last.x || first.y !== last.y)) {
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
  }, [shown.join('\u0000')]);

  const startDrag = (event: PointerEvent<HTMLElement>, tag: string) => {
    const list = listRef.current;
    if (
      !list ||
      drag.current ||
      (event.target as HTMLElement).closest('button')
    )
      return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const current: Drag = {
      tag,
      el,
      grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top,
      x: event.clientX,
      y: event.clientY,
      frame: 0,
    };
    drag.current = current;
    setFloating(tag);
    document.body.style.userSelect = 'none';

    const update = () => {
      current.frame = 0;
      if (floatRef.current) followPointer(floatRef.current, current);
      const from = shownRef.current.indexOf(tag);
      const to = insertionIndex(list, current);
      if (to === from) return;
      const reordered = [...shownRef.current];
      reordered.splice(to, 0, ...reordered.splice(from, 1));
      setOrder(reordered);
    };

    const move = (moveEvent: globalThis.PointerEvent) => {
      current.x = moveEvent.clientX;
      current.y = moveEvent.clientY;
      current.frame ||= requestAnimationFrame(update);
    };

    const commit = () => {
      if (drag.current) return;
      const final = shownRef.current;
      setFloating(null);
      setOrder(null);
      if (final.some((item, index) => item !== tags[index])) {
        onReorderRef.current(final);
      }
    };

    const end = () => {
      stopListening.current?.();
      drag.current = null;
      const float = floatRef.current;
      if (!float) {
        commit();
        return;
      }
      const slot = el.getBoundingClientRect();
      float
        .animate(
          [
            { transform: float.style.transform },
            { transform: `translate(${slot.left}px, ${slot.top}px)` },
          ],
          { ...ANIMATION, fill: 'forwards' },
        )
        .finished.then(commit)
        .catch(() => {});
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stopListening.current = () => {
      cancelAnimationFrame(current.frame);
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      stopListening.current = null;
    };
  };

  return (
    <div
      ref={listRef}
      className="relative flex flex-wrap items-center gap-2 rounded-xl border border-line bg-background-darker p-2.5"
    >
      {shown.map((tag, index) => (
        <span
          key={tag}
          data-tag={tag}
          className={`touch-none select-none ${floating ? 'cursor-grabbing' : 'cursor-grab'} ${floating === tag ? 'invisible' : ''}`}
          onPointerDown={(event) => startDrag(event, tag)}
        >
          {renderTag(tag, index)}
        </span>
      ))}
      {floating &&
        createPortal(
          <div
            ref={(node) => {
              floatRef.current = node;
              if (node && drag.current) followPointer(node, drag.current);
            }}
            className="pointer-events-none fixed top-0 left-0 z-[100] font-figtree [&>*]:shadow-lg"
          >
            {renderTag(floating, shown.indexOf(floating))}
          </div>,
          document.body,
        )}
    </div>
  );
};
