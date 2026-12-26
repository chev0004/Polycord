import { PARTNERS, PartnersPage } from '@/features/Partners';
import { loadDiscordGuild } from '@/lib/discordGuild';
import { tracePage } from '@/lib/pageLoadTrace';
import { pageTitle } from '@/lib/pageTitle';

export const generateMetadata = pageTitle('partners', '/partners');

async function PartnersRoute() {
  return (
    <PartnersPage
      guilds={
        await Promise.all(
          PARTNERS.map(({ invite }) => loadDiscordGuild(invite)),
        )
      }
    />
  );
}

export default tracePage('partners', PartnersRoute);
