import { discordCardExtension } from '@/features/Profile/DiscordCard/card';
import { prepareDiscordCardAnimation } from '@/features/Profile/DiscordCard/image/render';
import { type LoadMeasure, measureLoad } from '@/lib/loadTrace';
import { encodeWebp } from './webp';

export {
  renderDiscordCardClock,
  renderDiscordCardStill,
  setDiscordCardFps,
} from '@/features/Profile/DiscordCard/image/render';
export {
  type BotCardLookup,
  discordCardFromLookup,
} from '@/features/Profile/DiscordCard/lookup';

type Card = Parameters<typeof prepareDiscordCardAnimation>[0];

export const botCardExtension = (card: Card) =>
  discordCardExtension(card) === 'png' ? 'png' : 'webp';

export const renderDiscordCardAnimation = async (
  card: Card,
  measure: LoadMeasure = measureLoad,
) => {
  const animation = await prepareDiscordCardAnimation(card, measure);
  return measure('encode', () =>
    encodeWebp(animation, card.layout !== 'now-playing'),
  );
};
