import {
  Avatar,
  Brand,
  type CardImageProps,
  Chips,
  ClockLine,
  clockLineWidth,
  Kicker,
} from '../parts';

export const WatermarkImage = ({
  data,
  active,
  palette,
  measure,
  t,
}: CardImageProps) => {
  const target = data.targets[active];
  const footerStyle = { size: 16 };
  const footerWidth =
    (data.availability
      ? measure(data.availability.text, footerStyle) + 24
      : 0) +
    (data.country || data.time
      ? clockLineWidth([data.country], data.time, measure, footerStyle) + 24
      : 0);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        width: 934,
        height: 320,
        padding: '32px 40px',
        borderRadius: 24,
        background: palette.deep,
        overflow: 'hidden',
      }}
    >
      <span
        style={{
          position: 'absolute',
          right: -20,
          bottom: -56,
          fontFamily: 'Zen',
          fontWeight: 700,
          fontSize: 220,
          lineHeight: 1,
          letterSpacing: '-0.04em',
          color: palette.darker,
          whiteSpace: 'nowrap',
        }}
      >
        {data.native.script}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <Avatar data={data} size={80} fontSize={28} />
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span
            style={{
              fontSize: 36,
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
              fontSize: 18,
              color: palette.soft,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {data.handle}
          </span>
        </div>
        <Brand
          color="#fff"
          size={16}
          style={{ marginLeft: 'auto', alignSelf: 'flex-start' }}
        />
      </div>
      <div style={{ display: 'flex', gap: 56, marginTop: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Kicker palette={palette}>{t('native')}</Kicker>
          <span
            style={{
              fontSize: 34,
              fontWeight: 800,
              lineHeight: 1.1,
              color: palette.primary,
            }}
          >
            {data.native.name}
          </span>
          {data.native.script !== data.native.name ? (
            <span style={{ fontSize: 16, color: palette.soft }}>
              {data.native.script}
            </span>
          ) : null}
        </div>
        {target ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Kicker palette={palette}>{t('learning')}</Kicker>
            <div
              data-motion="cycle"
              style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
            >
              <span style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>
                {target.name}
              </span>
              <span style={{ fontSize: 16, color: palette.soft }}>
                {target.level}
              </span>
            </div>
          </div>
        ) : null}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 24,
          marginTop: 22,
          fontSize: 16,
          color: palette.soft,
        }}
      >
        {data.availability ? <span>{data.availability.text}</span> : null}
        {data.country || data.time ? (
          <ClockLine
            parts={[data.country]}
            time={data.time}
            measure={measure}
            style={footerStyle}
          />
        ) : null}
        <Chips
          tags={data.tags}
          palette={palette}
          measure={measure}
          max={854 - footerWidth}
          small
          style={{ marginLeft: 'auto' }}
        />
      </div>
    </div>
  );
};
