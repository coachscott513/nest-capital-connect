/**
 * "This Week on the Nest": pure date, geography and topic selection for the featured edition.
 * Nothing here reads or writes data. Calendar days are the market's own (America/New_York for the Capital District).
 */
export type WeeklyTab = 'specials' | 'sales' | 'updates';
export const WEEKLY_TABS: { id: WeeklyTab; label: string; empty: (place: string) => string }[] = [
  { id: 'specials', label: 'Specials & Menu Drops', empty: p => `No current specials or menu drops posted for ${p}.` },
  { id: 'sales', label: 'Sales & Offers', empty: p => `No current sales or offers posted for ${p}.` },
  { id: 'updates', label: 'Openings & Local Updates', empty: p => `No openings or local updates posted for ${p} in the last seven days.` },
];
/** An offer with no end date is featured for this many calendar days, including its start day. A display window, never an advertised expiry. */
export const UNDATED_FEATURE_DAYS = 7;
export const STORY_WINDOW_DAYS = 7;

export interface SpecialRow {
  id: string; headline: string | null; description: string | null; category: string | null; business_name: string | null;
  cta_label: string | null; cta_url: string | null; image_url: string | null; start_date: string | null; end_date: string | null;
  is_active: boolean | null; town_slug: string | null;
}
export interface StoryRow {
  id: string; headline: string | null; summary: string | null; category: string | null; town: string | null;
  source_name: string | null; source_article_url: string | null; published_at: string | null; approved: boolean | null;
}
export interface WeeklyItem {
  id: string; headline: string; detail: string | null; meta: string[]; image: string | null;
  link: { href: string; external: boolean; label: string } | null;
}
export type WeeklyNest = Record<WeeklyTab, WeeklyItem[]>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Calendar day (YYYY-MM-DD) of an instant in a time zone. */
export function calendarDay(at: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Same-site paths and https addresses only; anything else is dropped rather than rewritten. */
export function safeLink(url: string | null | undefined): { href: string; external: boolean } | null {
  const u = (url || '').trim();
  if (/^\/(?![/\\])[^\s]*$/.test(u)) return { href: u, external: false };
  if (/^https:\/\/[^\s/@]+\.[^\s@]+$/i.test(u)) { try { const p = new URL(u); return p.username || p.password ? null : { href: p.href, external: true }; } catch { return null; } }
  return null;
}
export const safeImage = (url: string | null | undefined) => { const l = safeLink(url); return l?.external ? l.href : null; };

/** Published, started, not ended; an offer without an end date stops being featured after its display window. */
export function isCurrentSpecial(row: SpecialRow, today: string): boolean {
  if (row.is_active !== true || !row.headline?.trim()) return false;
  if (!row.start_date || !DAY.test(row.start_date) || row.start_date > today) return false;
  if (row.end_date) return DAY.test(row.end_date) && row.end_date >= today;
  return today <= addDays(row.start_date, UNDATED_FEATURE_DAYS - 1);
}

const HIRING = /\b(now hiring|hiring|help wanted|job openings?|careers?|jobs?)\b/i;
/** Which tab a special belongs to, from its own category. Real-estate promotions stay off the business homepage. */
export function specialTab(row: Pick<SpecialRow, 'category' | 'headline'>): WeeklyTab | null {
  const c = (row.category || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (/real estate|property|housing|rental/.test(c)) return null;
  if (/hiring|job|career|employment|opening|announce|news|update|event|anniversar|relocat|expansion/.test(c) || HIRING.test(row.headline || '')) return 'updates';
  if (/food|drink|dining|restaurant|menu|cafe|café|coffee|bakery|\bbar\b|brew|pizza|deli/.test(c)) return 'specials';
  return 'sales';
}

const UPDATE_SIGNAL = /\b(grand opening|now open|opens|opened|opening|reopen\w*|expand(s|ed|ing)?|expansion|relocat\w+|new location|moves? to|moving to|anniversary|now hiring|hiring)\b/i;
const NOT_BUSINESS_NEWS = /real estate|finance|mortgage|listing/i;
/** Approved, local to the edition, published in the last seven calendar days and about an opening, move, milestone or hiring. */
export function isLocalUpdate(row: StoryRow, now: Date, timeZone: string, places: string[]): boolean {
  if (row.approved !== true || !row.headline?.trim() || !row.published_at) return false;
  const at = new Date(row.published_at);
  if (Number.isNaN(at.getTime()) || at.getTime() > now.getTime()) return false;
  if (calendarDay(at, timeZone) < addDays(calendarDay(now, timeZone), -(STORY_WINDOW_DAYS - 1))) return false;
  const town = (row.town || '').trim().toLowerCase();
  if (!town || !places.some(p => p.toLowerCase() === town)) return false;
  if (!safeLink(row.source_article_url)?.external) return false;
  if (NOT_BUSINESS_NEWS.test(row.category || '')) return false;
  return UPDATE_SIGNAL.test(`${row.headline} ${row.summary || ''}`);
}

const clean = (s: string | null | undefined) => (s || '').replace(/\s+/g, ' ').trim();
export function buildWeeklyNest(specials: SpecialRow[], stories: StoryRow[], ctx: { now: Date; timeZone: string; townSlugs: string[]; places: string[]; limit?: number }): WeeklyNest {
  const today = calendarDay(ctx.now, ctx.timeZone);
  const towns = new Set(ctx.townSlugs.map(t => t.toLowerCase()));
  const out: WeeklyNest = { specials: [], sales: [], updates: [] };
  const seen = new Set<string>();
  for (const row of [...specials].sort((a, b) => (b.start_date || '').localeCompare(a.start_date || '') || a.id.localeCompare(b.id))) {
    if (!towns.has((row.town_slug || '').toLowerCase()) || !isCurrentSpecial(row, today)) continue;
    const tab = specialTab(row);
    if (!tab || seen.has(row.id)) continue;
    seen.add(row.id);
    const link = safeLink(row.cta_url);
    out[tab].push({
      id: row.id, headline: clean(row.headline), detail: clean(row.description) || null, image: safeImage(row.image_url),
      meta: [clean(row.business_name), row.end_date ? `Through ${shortDay(row.end_date)}` : `Started ${shortDay(row.start_date!)}`].filter(Boolean),
      link: link && { ...link, label: clean(row.cta_label) || 'View details' },
    });
  }
  for (const row of [...stories].sort((a, b) => (b.published_at || '').localeCompare(a.published_at || '') || a.id.localeCompare(b.id))) {
    if (!isLocalUpdate(row, ctx.now, ctx.timeZone, ctx.places)) continue;
    const link = safeLink(row.source_article_url)!;
    out.updates.push({
      id: row.id, headline: clean(row.headline), detail: clean(row.summary) || null, image: null,
      meta: [clean(row.town), shortDay(calendarDay(new Date(row.published_at!), ctx.timeZone))].filter(Boolean),
      link: { ...link, label: clean(row.source_name) || 'Source' },
    });
  }
  const limit = ctx.limit ?? 6;
  return { specials: out.specials.slice(0, limit), sales: out.sales.slice(0, limit), updates: out.updates.slice(0, limit) };
}
