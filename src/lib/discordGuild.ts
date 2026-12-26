export type DiscordGuild = {
  icon: string;
  members: number;
  online: number;
};

export const loadDiscordGuild = async (
  invite: string,
): Promise<DiscordGuild | null> => {
  try {
    const response = await fetch(
      `https://discord.com/api/v10/invites/${invite}?with_counts=true`,
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(3000) },
    );
    if (!response.ok) throw new Error(`Discord answered ${response.status}`);
    const { guild, approximate_member_count, approximate_presence_count } =
      await response.json();
    return {
      icon: `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=512`,
      members: approximate_member_count,
      online: approximate_presence_count,
    };
  } catch (error) {
    console.error('Partner server lookup failed:', error);
    return null;
  }
};
