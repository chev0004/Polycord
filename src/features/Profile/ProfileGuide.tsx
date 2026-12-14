'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { MdHelpOutline } from 'react-icons/md';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { MobileDock } from '@/features/Navigation/MobileDock';

const STEPS = [
  'native',
  'learning',
  'bio',
  'voice',
  'tags',
  'freeTime',
  'country',
  'localTime',
  'discordCard',
  'bump',
] as const;

type Box = {
  top: number;
  left: number;
  width: number;
  height: number;
  group: boolean;
};

const measure = (id: string): Box | null => {
  const elements = [
    ...document.querySelectorAll<HTMLElement>(`[data-guide="${id}"]`),
  ];
  if (elements.length === 0) return null;
  const rects = elements.map((element) => element.getBoundingClientRect());
  const top = Math.min(...rects.map((rect) => rect.top));
  const left = Math.min(...rects.map((rect) => rect.left));
  return {
    top,
    left,
    width: Math.max(...rects.map((rect) => rect.right)) - left,
    height: Math.max(...rects.map((rect) => rect.bottom)) - top,
    group: elements[0].tagName === 'SECTION',
  };
};

const useBox = (id: string, active: boolean) => {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const tick = () => {
      const next = measure(id);
      setBox((prev) =>
        prev &&
        next &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.group === next.group
          ? prev
          : next,
      );
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [id, active]);

  return box;
};

export const ProfileGuide = ({
  autoOpen,
  onStart,
}: {
  autoOpen: boolean;
  onStart: () => void;
}) => {
  const t = useTranslations('ProfileGuide');
  const [open, setOpen] = useState(autoOpen);
  const [step, setStep] = useState(0);
  const id = STEPS[step];
  const box = useBox(id, open);
  const last = step === STEPS.length - 1;
  const pad = box?.group ? -4 : 4;
  const locale = useLocale();

  useEffect(() => {
    if (!open) return;
    const first = document.querySelector<HTMLElement>(`[data-guide="${id}"]`);
    if (!first) return;
    window.scrollTo({
      top: Math.max(0, first.getBoundingClientRect().top + window.scrollY - 96),
      behavior: 'smooth',
    });
    const section = first.closest<HTMLElement>('section');
    if (!section) return;
    section.style.position = 'relative';
    section.style.zIndex = '51';
    return () => {
      section.style.position = '';
      section.style.zIndex = '';
    };
  }, [open, id]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onStart();
          setStep(0);
          setOpen(true);
        }}
        className="mr-1.5 flex h-8 items-center gap-1.5 rounded-full bg-primary-darker px-2.5 font-semibold text-primary-light text-xs"
      >
        <MdHelpOutline size={15} aria-hidden />
        {t('open')}
      </button>

      {open && box ? (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[52] rounded-2xl ring-2 ring-primary transition-all duration-300"
          style={{
            top: box.top + pad,
            left: box.left + pad,
            width: box.width - 2 * pad,
            height: box.height - 2 * pad,
          }}
        />
      ) : null}

      <Sheet
        open={open}
        style={{ zIndex: 53 }}
        onOpenChange={setOpen}
        title={t(`steps.${id}.title`)}
        footer={
          <>
            {step > 0 ? (
              <Button
                variant="outline"
                weight="semibold"
                onClick={() => setStep(step - 1)}
                className="h-[50px] flex-1 rounded-full text-[15px]"
              >
                {t('back')}
              </Button>
            ) : null}
            <Button
              weight="semibold"
              onClick={() => (last ? setOpen(false) : setStep(step + 1))}
              className="h-[50px] flex-1 rounded-full text-[15px]"
            >
              {last ? t('done') : t('next')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="flex-none font-semibold text-primary text-sm">
              {t('step', { n: step + 1, total: STEPS.length })}
            </span>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-background-darker">
              <span
                className="block h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              />
            </span>
          </div>
          <p className="text-[15px] text-soft leading-relaxed [@media(max-height:600px)]:text-sm">
            {t(`steps.${id}.text`)}
          </p>
          {id === 'bump' ? (
            <div
              aria-hidden
              inert
              className="relative h-[140px] overflow-hidden rounded-xl bg-background-main [transform:translateZ(0)] [&>nav]:bottom-2 [&>nav]:w-[calc(100%-16px)]"
            >
              <MobileDock
                expanded
                locale={locale}
                onNavigate={() => undefined}
                onBump={() => undefined}
                onLogout={() => undefined}
              />
            </div>
          ) : null}
          {t.has(`steps.${id}.example`) ? (
            <div className="rounded-xl bg-background-darker px-3.5 py-3 text-sm text-soft leading-relaxed">
              <b className="mb-1 block font-semibold text-muted text-xs">
                {t('example')}
              </b>
              {t(`steps.${id}.example`)}
            </div>
          ) : null}
        </div>
      </Sheet>
    </>
  );
};
