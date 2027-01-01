/**
 * Market configuration layer.
 *
 * Every business-first surface (home, companies, owner tools, founder stories, claims, radar, desk)
 * reads its copy, geography and switches from here, keyed by region slug + market id. Shared
 * components must never hardcode a town: add a market below (and its rows in `market_submarkets`)
 * instead. Server-side switches (`regions.feature_flags`) stay authoritative for anything gated.
 */
export interface Submarket {
  slug: string;
  name: string;
  /** `businesses.city` values that belong to this hamlet. */
  cities?: string[];
  /** Street fragment for hamlets that have no postal city of their own. */
  street?: string;
  /** Shown above results when the filter is narrower than the place name suggests. */
  note?: string;
  center: { lat: number; lng: number };
}

export type EditionStatus = 'live' | 'upcoming';
/** An editorial edition for one municipality. Status is independent of directory eligibility. */
export interface Edition {
  /** Stable municipality slug, matching `market_submarkets.slug` for the region. */
  slug: string;
  name: string;
  /** Fallback only: `market_submarkets.edition_status` is authoritative once loaded. */
  status: EditionStatus;
  /** Where "Explore [name]" opens: the featured edition or the live directory results for that place. */
  path: string;
}
/** Wording version the visitor agrees to; the server refuses any other value. */
export const WAITLIST_CONSENT_VERSION = 'edition-alert-v1';

export interface MarketConfig {
  regionSlug: string;
  marketId: string;
  name: string;
  state: string;
  timezone: string;
  canonicalPath: string;
  aliasPaths: string[];
  /** `businesses.town_slug` values that make up the municipality. */
  townSlugs: string[];
  submarkets: Submarket[];
  /** Editorial editions across the region, in display order. Changing a status never sends email or activates referrals. */
  editions: Edition[];
  brand: { eyebrow: string; regionTagline: string } & { siteName: string; legalName: string; pin: string; headline: string; lede: string; searchPlaceholder: string };
  seo: { title: string; description: string };
  /** Client-side presentation switches. Gated features are re-checked on the server. */
  features: { ownerTools: boolean; founderStories: boolean; radar: boolean; radarDelivery: boolean; advisoryDesk: boolean };
  footerLinks: { label: string; href: string }[];
}

const BETHLEHEM: MarketConfig = {
  regionSlug: 'capital-district',
  marketId: 'bethlehem',
  name: 'Bethlehem',
  state: 'NY',
  timezone: 'America/New_York',
  canonicalPath: '/',
  aliasPaths: [],
  townSlugs: ['delmar', 'bethlehem', 'delmar-bethlehem', 'slingerlands'],
  submarkets: [
    { slug: 'delmar', name: 'Delmar', cities: ['Delmar'], center: { lat: 42.622, lng: -73.8326 } },
    {
      slug: 'elsmere', name: 'Elsmere', street: 'Elsmere',
      note: 'Elsmere businesses are filed under a Delmar mailing address. These are the records on Elsmere Avenue; others appear under Delmar.',
      center: { lat: 42.6262, lng: -73.8129 },
    },
    { slug: 'glenmont', name: 'Glenmont', cities: ['Glenmont'], center: { lat: 42.5959, lng: -73.7743 } },
    { slug: 'slingerlands', name: 'Slingerlands', cities: ['Slingerlands'], center: { lat: 42.6298, lng: -73.8651 } },
    { slug: 'selkirk', name: 'Selkirk', cities: ['Selkirk'], center: { lat: 42.5373, lng: -73.8043 } },
  ],
  editions: [
    { slug: 'bethlehem', name: 'Bethlehem', status: 'live', path: '/companies' },
    { slug: 'albany', name: 'Albany', status: 'upcoming', path: '/companies/albany' },
    { slug: 'schenectady', name: 'Schenectady', status: 'upcoming', path: '/companies/schenectady' },
    { slug: 'troy', name: 'Troy', status: 'upcoming', path: '/companies/troy' },
    { slug: 'saratoga-springs', name: 'Saratoga Springs', status: 'upcoming', path: '/companies/saratoga-springs' },
  ],
  brand: {
    eyebrow: 'Featured Edition 01 · Bethlehem',
    regionTagline: 'The Capital Region’s Business, Deals & Growth Network',
    siteName: 'Capital District Nest',
    legalName: 'Capital District Nest LLC',
    pin: 'Delmar, New York',
    headline: 'Bethlehem Means Business.',
    lede: 'Meet the people behind the storefronts.',
    searchPlaceholder: 'Search companies, services and stories',
  },
  seo: {
    title: 'Capital District Nest — The Capital Region’s Business, Deals & Growth Network',
    description: 'Capital District Nest is the Capital Region’s business, deals and growth network. Featured edition: Bethlehem Means Business. Find Delmar, Elsmere, Glenmont, Slingerlands and Selkirk companies, claim your free profile and explore practical AI for business.',
  },
  features: { ownerTools: true, founderStories: true, radar: true, radarDelivery: false, advisoryDesk: true },
  footerLinks: [
    { label: 'CoachOneMedia.com', href: 'https://coachonemedia.com' },
    { label: 'AnalyzeAnyProperty.com', href: 'https://analyzeanyproperty.com' },
  ],
};

export const MARKETS: MarketConfig[] = [BETHLEHEM];
export const DEFAULT_MARKET = BETHLEHEM;

/** Resolve by alias/canonical path first, then fall back to the default market for the region. */
export function resolveMarket(pathname = '/'): MarketConfig {
  const path = pathname.replace(/\/+$/, '') || '/';
  return MARKETS.find(m => m.canonicalPath !== '/' && (path === m.canonicalPath || m.aliasPaths.includes(path))) || DEFAULT_MARKET;
}

export const findSubmarket = (market: MarketConfig, slug?: string | null) =>
  market.submarkets.find(s => s.slug === (slug || '').toLowerCase());

/** Directory filter for a market or one of its hamlets; never widens beyond the municipality. */
export function marketDirectoryFilter(market: MarketConfig, area?: string | null) {
  const sub = findSubmarket(market, area);
  return { townSlugs: market.townSlugs, cities: sub?.cities, street: sub?.street };
}
