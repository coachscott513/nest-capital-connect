import { describe, expect, it } from 'vitest';
import { buildWeeklyNest, calendarDay, isCurrentSpecial, isLocalUpdate, safeLink, specialTab, type SpecialRow, type StoryRow } from './weeklyNest';

const TZ = 'America/New_York';
const special = (o: Partial<SpecialRow> = {}): SpecialRow => ({ id: 's1', headline: 'Two-for-one scones', description: null, category: 'food-drink', business_name: 'Example Cafe', cta_label: null, cta_url: '/biz/example', image_url: null, start_date: '2027-01-01', end_date: '2027-01-10', is_active: true, town_slug: 'delmar', ...o });
const story = (o: Partial<StoryRow> = {}): StoryRow => ({ id: 'm1', headline: 'Bakery opens second location on Delaware Avenue', summary: null, category: 'Business', town: 'Delmar', source_name: 'Example News', source_article_url: 'https://example.com/a', published_at: '2027-01-03T15:00:00Z', approved: true, ...o });
const now = new Date('2027-01-05T17:00:00Z');
const ctx = { now, timeZone: TZ, townSlugs: ['delmar', 'bethlehem'], places: ['Bethlehem', 'Delmar'] };

describe('weekly dates', () => {
  it('uses the Eastern calendar day, not UTC', () => {
    expect(calendarDay(new Date('2027-01-06T03:30:00Z'), TZ)).toBe('2027-01-05');
  });
  it('excludes future starts, expired and unpublished offers', () => {
    expect(isCurrentSpecial(special(), '2027-01-05')).toBe(true);
    expect(isCurrentSpecial(special({ start_date: '2027-01-06' }), '2027-01-05')).toBe(false);
    expect(isCurrentSpecial(special({ end_date: '2027-01-04' }), '2027-01-05')).toBe(false);
    expect(isCurrentSpecial(special({ end_date: '2027-01-05' }), '2027-01-05')).toBe(true);
    expect(isCurrentSpecial(special({ is_active: false }), '2027-01-05')).toBe(false);
    expect(isCurrentSpecial(special({ start_date: null }), '2027-01-05')).toBe(false);
  });
  it('features undated offers on start day through day six, but not day seven', () => {
    const open = special({ start_date: '2027-01-01', end_date: null });
    expect(isCurrentSpecial(open, '2027-01-01')).toBe(true);
    expect(isCurrentSpecial(open, '2027-01-07')).toBe(true); // start + 6
    expect(isCurrentSpecial(open, '2027-01-08')).toBe(false); // start + 7
    const item = buildWeeklyNest([open], [], ctx).specials[0];
    expect(item.meta).toEqual(['Example Cafe', 'Started Jan 1']);
  });
});

describe('weekly topics and geography', () => {
  it('splits menu specials from sales and never files hiring as a sale', () => {
    expect(specialTab({ category: 'food-drink', headline: 'x' })).toBe('specials');
    expect(specialTab({ category: 'retail', headline: 'x' })).toBe('sales');
    expect(specialTab({ category: 'home-services', headline: 'x' })).toBe('sales');
    expect(specialTab({ category: 'hiring', headline: 'x' })).toBe('updates');
    expect(specialTab({ category: 'retail', headline: 'Now hiring weekend staff' })).toBe('updates');
    expect(specialTab({ category: 'real-estate', headline: 'Complimentary valuation' })).toBeNull();
  });
  it('keeps only the featured edition towns', () => {
    const out = buildWeeklyNest([special(), special({ id: 's2', town_slug: 'albany' }), special({ id: 's3', category: 'retail', town_slug: 'BETHLEHEM' })], [], ctx);
    expect(out.specials.map(i => i.id)).toEqual(['s1']);
    expect(out.sales.map(i => i.id)).toEqual(['s3']);
  });
  it('accepts only recent, local, sourced stories about a real business change', () => {
    const ok = (o: Partial<StoryRow>) => isLocalUpdate(story(o), now, TZ, ctx.places);
    expect(ok({})).toBe(true);
    expect(ok({ published_at: '2026-12-28T12:00:00Z' })).toBe(false);
    expect(ok({ published_at: '2026-12-29T12:00:00Z' })).toBe(false); // today - 7
    expect(ok({ published_at: '2026-12-30T12:00:00Z' })).toBe(true); // today - 6
    expect(ok({ published_at: '2027-01-05T18:00:00Z' })).toBe(false); // future instant on today
    expect(ok({ published_at: '2027-01-06T12:00:00Z' })).toBe(false);
    expect(ok({ approved: false })).toBe(false);
    expect(ok({ town: null })).toBe(false);
    expect(ok({ town: 'Albany' })).toBe(false);
    expect(ok({ source_article_url: 'http://example.com/a' })).toBe(false);
    expect(ok({ headline: 'Freddie Mac weekly averages: 30-year 7.28%' })).toBe(false);
    expect(ok({ headline: 'New listing: two-family opening bid', category: 'Real Estate' })).toBe(false);
  });
  it('drops unsafe addresses instead of linking them', () => {
    expect(safeLink('/biz/example')).toEqual({ href: '/biz/example', external: false });
    expect(safeLink('https://example.com/menu')?.external).toBe(true);
    for (const bad of ['//evil.example', 'javascript:alert(1)', 'http://example.com', 'https://user:pw@example.com/', '', null]) expect(safeLink(bad)).toBeNull();
    expect(buildWeeklyNest([special({ cta_url: 'javascript:alert(1)', image_url: '/local.png' })], [], ctx).specials[0]).toMatchObject({ link: null, image: null });
  });
});
