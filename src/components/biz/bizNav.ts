import type { MarketConfig } from '@/markets/config';

export interface BizNavLink { label: string; to: string; note?: string }
export interface BizNavGroup {
  id: string;
  label: string;
  /** The destination the panel leads with. */
  primary: BizNavLink & { note: string };
  sections: { heading: string; links: BizNavLink[] }[];
}

export const BIZ_CTA = { label: 'Claim your free profile', to: '/claim-business' } as const;

/** Grouped navigation for the business site. Every link is an existing route, query or section. */
export function bizNavGroups(market: MarketConfig): BizNavGroup[] {
  const groups: BizNavGroup[] = [
    {
      id: 'companies', label: 'Companies',
      primary: { label: `Explore ${market.name}`, to: '/companies', note: `The featured edition: every listed business in the Town of ${market.name}.` },
      sections: [
        { heading: 'By area', links: market.submarkets.map(s => ({ label: s.name, to: `/companies?area=${s.slug}` })) },
        { heading: 'Capital Region', links: [
          ...market.editions.filter(e => e.slug !== market.marketId).map(e => ({ label: e.name, to: e.path })),
          { label: 'All Capital District', to: '/local', note: 'Search businesses across the region.' },
          { label: 'Companies by town', to: '/companies/towns' },
        ] },
        { heading: 'Your business', links: [
          { label: 'Claim your free profile', to: '/claim-business', note: 'Free across the Capital Region today.' },
        ] },
      ],
    },
  ];
  groups.push({
    id: 'insights', label: 'Insights',
    primary: { label: 'Latest local insights', to: '/#insights', note: 'Dated local items, each linked to its original source.' },
    sections: market.features.radar ? [{ heading: 'Property', links: [
      { label: 'Nearby Property Updates', to: '/radar', note: 'Storefront and commercial building updates within three miles of an area.' },
    ] }] : [],
  });
  if (market.features.ownerTools) groups.push({
    id: 'planning', label: 'Owner Tools',
    primary: { label: 'Business Planning', to: '/owner-tools', note: 'See how a change affects cash, costs and the sales you need.' },
    sections: [{ heading: 'Tools', links: [
      { label: 'Cash runway', to: '/owner-tools?view=cash-runway', note: 'Compare a baseline with a scenario, month by month.' },
      { label: 'Cost impact', to: '/owner-tools?view=cost-impact', note: 'Extra orders needed to cover a new monthly cost.' },
    ] }],
  });
  if (market.features.founderStories) groups.push({
    id: 'stories', label: 'Founder Stories',
    primary: { label: 'Read founder stories', to: '/founder-stories', note: `The people behind ${market.name} business.` },
    sections: [{ heading: 'Take part', links: [
      { label: 'Share your story', to: '/founder-stories/share', note: 'Answer a few short questions and save a private draft.' },
    ] }],
  });
  return groups;
}
