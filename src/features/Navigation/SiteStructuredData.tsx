export const SiteStructuredData = ({ url }: { url: string }) => {
  const home = new URL('/', url).href;

  return (
    <script type="application/ld+json">
      {JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebSite', name: 'Polycord', url: home },
          {
            '@type': 'Organization',
            name: 'Polycord',
            url: home,
            logo: new URL('/icon-192.png', url).href,
          },
        ],
      })}
    </script>
  );
};
