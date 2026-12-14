'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import {
  type AvailabilityPattern,
  formatAvailability,
  tzOffsetMinutes,
} from '@/constants/availability';
import { formatCurrentTime } from '@/constants/languages';
import {
  buildDualDay,
  type TimelineRun,
} from '@/features/Profile/memberTimeline';
import { useTimeFormat } from '@/features/Settings/TimeFormat';

type AvailabilityTimelineProps = {
  name: string;
  banner: string;
  theirAvailability: AvailabilityPattern;
  theirTimezone: string;
  viewerAvailability: AvailabilityPattern;
  viewerTimezone: string;
};

const overlapFill = 'bg-overlay ring-1 ring-white/50 ring-inset';

const runStyle = ({ left, width }: TimelineRun) => ({
  left: `${left}%`,
  width: `${width}%`,
});

const Lane = ({
  runs,
  className,
  fill,
}: {
  runs: TimelineRun[];
  className: string;
  fill: string | { background: string };
}) => (
  <span
    className={`absolute inset-x-0 h-3.5 rounded-full bg-overlay ${className}`}
  >
    {runs.map((run) => (
      <span
        key={run.left}
        className={`absolute inset-y-0 rounded-full ${typeof fill === 'string' ? fill : ''}`}
        style={{ ...runStyle(run), ...(typeof fill === 'string' ? {} : fill) }}
      />
    ))}
  </span>
);

const LegendRow = ({
  swatch,
  swatchStyle,
  name,
  range,
  now,
}: {
  swatch?: string;
  swatchStyle?: { background: string };
  name: string;
  range: string;
  now: string;
}) => (
  <div className="flex flex-col gap-0.5">
    <div className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-2">
      <span className={`h-2.5 rounded-full ${swatch}`} style={swatchStyle} />
      <span className="truncate font-semibold text-foreground text-sm">
        {name}
      </span>
      <span className="text-subtle">{now}</span>
    </div>
    <span className="pl-8">{range}</span>
  </div>
);

export const AvailabilityTimeline = ({
  name,
  banner,
  theirAvailability,
  theirTimezone,
  viewerAvailability,
  viewerTimezone,
}: AvailabilityTimelineProps) => {
  const t = useTranslations('PublicProfile');
  const tDiscovery = useTranslations('Discovery');
  const locale = useLocale();
  const timeFormat = useTimeFormat();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const interval = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  if (!now) return <div className="h-64 rounded-3xl bg-background-darker" />;

  const labels = {
    days: {
      any: tDiscovery('availabilityDayAny'),
      weekdays: tDiscovery('availabilityDayWeekdays'),
      weekends: tDiscovery('availabilityDayWeekends'),
    },
    anyTime: tDiscovery('availabilityAnyTime'),
    to: tDiscovery('availabilityTimeSeparator'),
    viewerSuffix: tDiscovery('availabilityViewerSuffix'),
  };
  const range = (pattern: AvailabilityPattern, zone: string) =>
    formatAvailability(pattern, zone, undefined, labels, timeFormat, locale)
      ?.ownerStr ?? t('notSet');
  const clock = (zone: string) =>
    t('nowTime', { time: formatCurrentTime(zone, timeFormat, locale) });

  const theirOffset = tzOffsetMinutes(theirTimezone);
  const theirMinutes =
    now.getUTCHours() * 60 + now.getUTCMinutes() + theirOffset;
  const offset = (theirOffset - tzOffsetMinutes(viewerTimezone)) / 60;
  const day = buildDualDay({
    theirs: theirAvailability,
    yours: viewerAvailability,
    offset,
    theirHour: (((theirMinutes % 1440) + 1440) % 1440) / 60,
  });
  const hours = Math.floor(day.overlapMinutes / 60);
  const minutes = day.overlapMinutes % 60;
  const duration =
    hours && minutes
      ? t('durationHoursMinutes', { hours, minutes })
      : hours
        ? t('durationHours', { hours })
        : t('durationMinutes', { minutes });
  const bannerFill = { background: banner };

  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-background-darker p-4 text-[13px] text-muted tabular-nums">
      <span>
        {offset === 0
          ? t('sameTime')
          : t(offset > 0 ? 'hoursAhead' : 'hoursBehind', {
              hours: Math.abs(offset),
            })}
      </span>
      <div aria-hidden className="flex flex-col gap-1 text-[11px] text-subtle">
        <span className="flex justify-between">
          {day.ticks.map((tick) => (
            <span key={tick.hour}>{tick.top}</span>
          ))}
        </span>
        <span className="relative block h-[38px]">
          <Lane runs={day.theirs} className="top-[3px]" fill={bannerFill} />
          <Lane runs={day.yours} className="top-[21px]" fill="bg-foreground" />
          {day.overlap.map((run) => (
            <span
              key={run.left}
              className="absolute inset-y-0 rounded-lg bg-white/5 ring-1 ring-white/50 ring-inset"
              style={runStyle(run)}
            />
          ))}
          <span
            className="-inset-y-[3px] -ml-px absolute z-[2] w-0.5 rounded-sm bg-foreground"
            style={{ left: `${day.now}%` }}
          />
        </span>
        <span className="flex justify-between">
          {day.ticks.map((tick) => (
            <span key={tick.hour}>{tick.bottom}</span>
          ))}
        </span>
      </div>
      <div className="flex flex-col gap-2.5">
        <LegendRow
          swatchStyle={bannerFill}
          name={name}
          range={range(theirAvailability, theirTimezone)}
          now={clock(theirTimezone)}
        />
        <LegendRow
          swatch="bg-foreground"
          name={t('you')}
          range={range(viewerAvailability, viewerTimezone)}
          now={clock(viewerTimezone)}
        />
      </div>
      {day.overlapMinutes > 0 ? (
        <div className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-x-2">
          <span className={`h-2.5 rounded-[3px] ${overlapFill}`} />
          <span className="font-semibold text-foreground">
            {t('overlap', { duration })}
          </span>
        </div>
      ) : null}
    </div>
  );
};
