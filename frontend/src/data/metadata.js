// Share the same structured data between direct loads and client-side navigation.
export function pageSchema(origin, path, name, description, company) {
  const provider = {
    '@type': 'Organization',
    '@id': origin + '/#company',
    name: company,
    url: origin + '/',
  };
  const details = { name, description, url: origin + path };
  return {
    '@context': 'https://schema.org',
    ...(path.startsWith('/services/')
      ? { '@type': 'Service', ...details, provider }
      : { '@type': path === '/' ? 'WebSite' : 'WebPage', ...details, publisher: provider }),
  };
}
