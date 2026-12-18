import { prepareDiscordCardAnimation } from '@/features/Profile/DiscordCard/image/render';
import { type LoadMeasure, measureLoad } from '@/lib/loadTrace';
import { encodeWebp } from './webp';

export { discordCardExtension } from '@/features/Profile/DiscordCard/card';
export { renderDiscordCardStill } from '@/features/Profile/DiscordCard/image/render';
export {
  type BotCardLookup,
  discordCardFromLookup,
} from '@/features/Profile/DiscordCard/lookup';

export const renderDiscordCardAnimation = async (
  card: Parameters<typeof prepareDiscordCardAnimation>[0],
  measure: LoadMeasure = measureLoad,
) => {
  const animation = await prepareDiscordCardAnimation(card, measure);
  return measure('encode', () =>
    encodeWebp(animation, card.layout !== 'now-playing'),
  );
};
