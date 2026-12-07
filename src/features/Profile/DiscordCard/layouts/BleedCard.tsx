import { useTranslations } from 'next-intl';
import {
  BrandName,
  CardAvatar,
  Cycle,
  FitLines,
  FitText,
  TagChips,
} from '../CardParts';
import { Dashed } from '../Dashed';
import type { DiscordCardLayoutProps } from '../types';
import '../bleed.css';

const nameVars = (bottom: number) => ({
  '--dc-bl-name-bottom': `${bottom}px`,
  '--dc-bl-learn': `${306 - bottom}px`,
});

export const BleedCard = ({ data, active }: DiscordCardLayoutProps) => {
  const t = useTranslations('DiscordCard');
  const target = data.targets[active];

  return (
    <div className="dc-bl">
      <BrandName
        style={{ position: 'absolute', right: 36, bottom: 12, fontSize: 12 }}
      />
      <FitLines
        className="dc-bl-ja"
        max={640}
        bottom={170}
        label=".dc-bl-nl"
        vars={nameVars}
      >
        {data.native.script}
      </FitLines>
      <span className="dc-k dc-bl-nl">
        {t('nativeWith', { language: data.native.name })}
      </span>
      {target ? (
        <Cycle
          targets={data.targets}
          active={active}
          className="dc-col dc-bl-cy"
        >
          {(target) => (
            <>
              <span className="dc-k">
                {t('learningLevel', { level: target.level })}
              </span>
              <FitText className="dc-bl-en" max={600}>
                {target.name}
              </FitText>
            </>
          )}
        </Cycle>
      ) : null}
      <div className="dc-bl-r">
        <CardAvatar data={data} />
        <div className="dc-bl-nm">{data.name}</div>
        <div className="dc-bl-un">{data.handle}</div>
        <TagChips
          tags={data.tags}
          small
          style={{ justifyContent: 'safe flex-end', marginTop: 8 }}
        />
        <div className="dc-bl-f">
          {data.availability ? (
            <>
              <Dashed text={data.availability.text} />
              <br />
            </>
          ) : null}
          {data.country}
          {data.country && data.time ? ' · ' : null}
          {data.time}
        </div>
      </div>
    </div>
  );
};
