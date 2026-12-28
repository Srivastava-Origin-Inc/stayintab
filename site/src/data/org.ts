// Who runs the site, for structured data (JSON-LD): one definition, referred to by @id elsewhere,
// so search engines and AI assistants see the same organisation and contact on every page.
export const SITE_URL = 'https://stayintab.com/';
// The source code, public under the Apache License 2.0.
export const SOURCE_URL = 'https://github.com/Srivastava-Origin-Inc/stayintab';
export const CONTACT_EMAIL = 'hello@stayintab.com';
// Our other places on the web, so search engines tie the StayInTab name to this site.
// Only accounts in StayInTab's own name belong here.
export const PROFILES = [SOURCE_URL, 'https://stayintab.hashnode.dev/'];

export const ORG = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}#organization`,
  name: 'Srivastava Origin Inc.',
  brand: { '@type': 'Brand', name: 'StayInTab' },
  url: SITE_URL,
  logo: `${SITE_URL}apple-touch-icon.png`,
  email: CONTACT_EMAIL,
  sameAs: PROFILES,
  address: { '@type': 'PostalAddress', addressLocality: 'Toronto', addressRegion: 'ON', addressCountry: 'CA' },
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: CONTACT_EMAIL, availableLanguage: ['English'] },
};

/** A reference to ORG, for "publisher" and similar fields. */
export const ORG_REF = { '@id': ORG['@id'] };
