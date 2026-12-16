export const catalog = [
  ...[
    'Anime',
    'Gaming',
    'Cooking',
    'Travel',
    'Music',
    'Photography',
    'Zelda',
    'ANIME',
  ],
  ...['Valorant', 'ゲーム', 'アニメ', 'ラーメン', '写真', '音楽', 'Élan'],
  ...Array.from({ length: 40 }, (_, index) => `Topic ${index + 1}`),
]
  .map((tag, index) => ({ tag, count: 60 - index }))
  .concat([
    { tag: 'voice-chat', count: 30 },
    { tag: 'valorant', count: 12 },
    { tag: 'karaoke', count: 0 },
  ]);

export const installTagApi = ({
  parameters,
}: {
  parameters: { relatedTags?: string[] };
}) => {
  const original = globalThis.fetch;
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      const url = String(args[0]);
      if (!url.startsWith('/api/tags')) return original(...args);
      return new Response(
        JSON.stringify({
          tags: url.includes('related=')
            ? (parameters.relatedTags ?? [])
            : catalog,
        }),
      );
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};
