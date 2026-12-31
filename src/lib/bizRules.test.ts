import { describe, expect, it } from 'vitest';
import src from '../pages/biz/BizPage.tsx?raw';
import {
  PROTECTED_OVERRIDES, bizHead, bizSchema, bizTitle, buildHubs, hasPublicPage, hubPath, hubSlugFor, isEligible, isHubListable,
  nearbyHubLinks, pickNearby, type BizRecord,
} from './bizRules';

const base: BizRecord = {
  id: '1', slug: 'regina-check-cashing-a', name: 'Regina Check Cashing', category: 'Home Service', subcategory: 'Check cashing service',
  town_slug: 'schenectady', town_name: 'Schenectady', city: 'Schenectady', state: 'NY', address: '1249 State St', phone: '(518) 346-6091',
  is_active: true, record_status: 'active', quarantine_status: 'none', is_directory_visible: true, is_claimable: true, is_verified: false,
};
const row = (over: Partial<BizRecord>): BizRecord => ({ ...base, ...over });

describe('public eligibility', () => {
  it('never excludes a record only because the website, phone or description is missing', () => {
    expect(isEligible(row({ website: null, description: null }))).toBe(true);
    expect(isEligible(row({ phone: null, website: null }))).toBe(true);
    expect(isEligible(row({ address: null, phone: null, website: 'https://example.test' }))).toBe(true);
  });
  it('keeps the four protected exceptions public although they have no contact fact', () => {
    expect(PROTECTED_OVERRIDES.size).toBe(4);
    const thin = row({ slug: 'bostick-realty-llc-5lvdeeoy', address: null, phone: null, website: null });
    expect(isEligible(thin)).toBe(false);
    expect(hasPublicPage(thin, PROTECTED_OVERRIDES)).toBe(true);
  });
  it('lets the discovery and claim flags change listing only, never the page or its robots', () => {
    const hidden = row({ is_directory_visible: false, is_claimable: false });
    expect(isEligible(hidden)).toBe(true);
    expect(isHubListable(hidden)).toBe(false);
    expect(bizHead(hidden).robots).toMatch(/^index, follow/);
  });
});

describe('profile head', () => {
  it('gives two branches of one name different titles and self-canonicals', () => {
    const a = row({}), b = row({ slug: 'regina-check-cashing-b', address: '315 State St #5' });
    expect(bizTitle(a)).toBe('Regina Check Cashing — 1249 State St, Schenectady, NY | Capital District Nest');
    expect(bizTitle(a)).not.toBe(bizTitle(b));
    expect(bizHead(a).canonical).toBe('https://www.capitaldistrictnest.com/biz/regina-check-cashing-a');
    expect(bizHead(b).canonical).toBe('https://www.capitaldistrictnest.com/biz/regina-check-cashing-b');
  });
  it('builds the entity only from facts on the record', () => {
    const s = bizSchema(row({ website: 'https://example.test', rating: 4.9, review_count: 12 })) as Record<string, unknown>;
    expect(s['@type']).toBe('LocalBusiness');
    expect(s.telephone).toBe('(518) 346-6091');
    // Unverified registry records assert no ratings, social graph or invented image.
    expect(s).not.toHaveProperty('aggregateRating');
    expect(s).not.toHaveProperty('sameAs');
    expect(s).not.toHaveProperty('image');
    expect(s).not.toHaveProperty('openingHours');
  });
});

describe('town hubs and nearby companies', () => {
  const rows = [
    row({ slug: 'a-deli', name: 'A Deli', category: 'Restaurant' }),
    row({ slug: 'b-deli', name: 'B Deli', category: 'Restaurant', is_verified: true }),
    row({ slug: 'c-deli', name: 'C Deli', category: 'Restaurant' }),
    row({ slug: 'c-deli-2', name: 'C Deli', category: 'Restaurant', address: '2 Other St' }),
    row({ slug: 'hidden-pin', name: 'Visitor Check In', category: 'Restaurant', is_directory_visible: false }),
    row({ slug: 'd-plumb', name: 'D Plumbing', category: 'Plumber' }),
    row({ slug: 'delmar-co', name: 'Delmar Co', category: 'Retail', town_slug: 'delmar', town_name: 'Delmar', city: 'Delmar' }),
  ];
  it('maps Bethlehem town slugs to one hub and never files an out-of-town record there', () => {
    expect(hubSlugFor(rows[6])).toBe('bethlehem');
    expect(hubSlugFor(rows[0])).toBe('schenectady');
    expect(hubSlugFor(row({ town_slug: 'unknown' }))).toBe('location-pending');
  });
  it('lists every visible profile once and only populated categories', () => {
    const hubs = buildHubs(rows);
    const sch = hubs.find(h => h.slug === 'schenectady')!;
    expect(sch.rows.map(r => r.slug)).toEqual(['a-deli', 'b-deli', 'c-deli', 'c-deli-2', 'd-plumb']);
    expect(sch.categories.map(c => c.slug)).toEqual(['restaurant']);
    expect(hubPath('schenectady')).toBe('/companies/schenectady');
    expect(hubPath('schenectady', 'restaurant', 2)).toBe('/companies/schenectady/restaurant/2');
    expect(hubPath('schenectady', null, 3)).toBe('/companies/schenectady/all/3');
  });
  it('links nearby public companies, verified first, without the current, hidden or duplicate records', () => {
    const near = pickNearby(rows[0], rows);
    expect(near.map(r => r.slug)).toEqual(['b-deli', 'c-deli']);
    expect(near.filter(r => r.is_verified === true).map(r => r.slug)).toEqual(['b-deli']);
  });
  it('falls back to town and category links when there are too few neighbours', () => {
    expect(pickNearby(rows[5], rows)).toEqual([]);
    expect(nearbyHubLinks(rows[5], false)).toEqual([{ href: '/companies/schenectady', label: 'All Schenectady companies' }]);
    expect(nearbyHubLinks(rows[0], true)[0]).toEqual({ href: '/companies/schenectady/restaurant', label: 'Restaurant in Schenectady' });
  });
});

describe('profile page loading contract', () => {
  it('never sets noindex or a missing-business title while a profile is loading or after a transient failure', () => {
    const loading = src.slice(src.indexOf('const ProfileLoading'), src.indexOf('const BizPage = '));
    expect(loading).not.toMatch(/content="noindex/);
    expect(loading).not.toMatch(/<title>[^<]*not found/i);
  });
  it('treats only an authoritative empty lookup as missing', () => {
    expect(src).toMatch(/if \(error \|\| !Array\.isArray\(data\)\) \{ settle\("error"\)/);
    expect(src).toMatch(/if \(!row\) \{ settle\("missing"\)/);
  });
});

describe('regional claim fallback pagination', () => {
  it('chooses exact versus word matching using offset zero, then fetches the chosen page', async () => {
    const source = (await import('../pages/bizhome/FreeClaim.tsx?raw')).default;
    expect(source).toContain("const probe = await base().or(exactClauses.join(',')).range(0, 0)");
    expect(source).toContain('if ((probe.count ?? 0) > 0) return run(exactClauses)');
    expect(source).toContain('range(from, from + PAGE_SIZE - 1)');
    expect(source).not.toContain('const exact = await run(');
  });
});
