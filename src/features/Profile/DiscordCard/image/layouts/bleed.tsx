import type { Measure } from '../measure';
import { fitSize } from '../measure';
import {
  Avatar,
  Brand,
  type CardImageProps,
  Chips,
  ClockLine,
  Kicker,
} from '../parts';

const TOP_OFFSET = 0.19;
const DESCENT_LINE = 0.174;
const DESCENT_GAP = 13;
const LABEL_LEFT = 40;
const LABEL_CLEARANCE = 9;
const MAX_EXTENT = 210;
const BASE = 210;

const fitLines = (measure: Measure, text: string) => {
  const style = { size: BASE, spacing: -0.04 };
  const words = text.split(' ');
  const split = words
    .slice(1)
    .map((_, index) => [
      words.slice(0, index + 1).join(' '),
      words.slice(index + 1).join(' '),
    ])
    .map((pair) => ({
      pair,
      width: Math.max(...pair.map((line) => measure(line, style))),
    }))
    .sort((a, b) => a.width - b.width)[0];
  const single = fitSize(measure, text, style, 640);
  const double = split
    ? Math.min(BASE, (640 * BASE) / split.width, 170 / (2 - TOP_OFFSET))
    : 0;
  const lines = double > single && split ? split.pair : [text];
  const size = double > single ? double : single;
  return { lines, size };
};

export const BleedName = ({
  data,
  palette,
  measure,
  scale = 1,
}: Pick<CardImageProps, 'data' | 'palette' | 'measure'> & {
  scale?: number;
}) => {
  const { lines, size } = fitLines(measure, data.native.script);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        position: 'absolute',
        left: -10,
        top: -TOP_OFFSET * size * scale,
        fontFamily: 'Zen',
        fontWeight: 700,
        fontSize: size * scale,
        lineHeight: 1,
        letterSpacing: '-0.04em',
        whiteSpace: 'nowrap',
        color: palette.primary,
      }}
    >
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  );
};

export const BleedImage = ({
  data,
  active,
  ink = () => 0,
  palette,
  measure,
  t,
}: CardImageProps) => {
  const target = data.targets[active];
  const { lines, size } = fitLines(measure, data.native.script);
  const label = t('nativeWith', { language: data.native.name });
  const covered = ink(
    LABEL_LEFT,
    Math.ceil(
      measure(label.toUpperCase(), { size: 13, weight: 700, spacing: 0.12 }),
    ),
  );
  const overhang = ink() - (lines.length - DESCENT_LINE) * size;
  const extent = Math.max(
    (lines.length - TOP_OFFSET) * size +
      (overhang > 0 ? overhang + DESCENT_GAP : 0),
    covered + LABEL_CLEARANCE,
  );
  const scale = Math.min(1, MAX_EXTENT / extent);
  const bottom = extent * scale;
  const learn = 306 - bottom;
  const fit = (text: string) =>
    fitSize(measure, text, { size: learn, weight: 900, spacing: -0.04 }, 600);
  const tallest = Math.max(0, ...data.targets.map((item) => fit(item.name)));

  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width: 934,
        height: 320,
        borderRadius: 24,
        background: palette.deep,
        overflow: 'hidden',
      }}
    >
      <BleedName
        data={data}
        palette={palette}
        measure={measure}
        scale={scale}
      />
      <Kicker
        palette={palette}
        style={{ position: 'absolute', left: LABEL_LEFT, top: bottom - 8 }}
      >
        {label}
      </Kicker>
      {target ? (
        <div
          data-motion="cycle"
          style={{
            display: 'flex',
            flexDirection: 'column',
            position: 'absolute',
            left: 36,
            bottom: -Math.min(34, learn / 4),
            height: tallest + 15.6,
          }}
        >
          <Kicker palette={palette} style={{ paddingLeft: 4 }}>
            {t('learningLevel', { level: target.level })}
          </Kicker>
          <span
            style={{
              fontSize: fit(target.name),
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: '-0.04em',
              color: palette.deep,
              WebkitTextStrokeWidth: 4,
              WebkitTextStrokeColor: palette.primary,
              whiteSpace: 'nowrap',
            }}
          >
            {target.name}
          </span>
        </div>
      ) : null}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          position: 'absolute',
          right: 36,
          top: 24,
          bottom: 58,
          width: 240,
        }}
      >
        <Avatar
          data={data}
          size={72}
          fontSize={26}
          style={{ marginBottom: 10 }}
        />
        <span
          style={{
            maxWidth: 240,
            fontSize: 26,
            fontWeight: 800,
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {data.name}
        </span>
        <span
          style={{
            maxWidth: 240,
            fontSize: 16,
            color: palette.soft,
            marginTop: 2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {data.handle}
        </span>
        <Chips
          tags={data.tags}
          palette={palette}
          measure={measure}
          max={240}
          small
          style={{ justifyContent: 'flex-end', marginTop: 8 }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            marginTop: 'auto',
            fontSize: 15,
            lineHeight: 1.5,
            color: palette.soft,
          }}
        >
          {data.availability ? <span>{data.availability.text}</span> : null}
          <ClockLine
            parts={[data.country]}
            time={data.time}
            measure={measure}
            style={{ size: 15 }}
          />
        </div>
      </div>
      <Brand
        color="#fff"
        size={12}
        style={{ position: 'absolute', right: 36, bottom: 12 }}
      />
    </div>
  );
};
