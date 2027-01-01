import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { businessDirectoryQuery } from '@/hooks/usePaginatedBusinesses';
import { marketDirectoryFilter, type Edition, type MarketConfig } from './config';
import { buildWeeklyNest, calendarDay, STORY_WINDOW_DAYS, type SpecialRow, type StoryRow } from '@/lib/weeklyNest';

export interface CompanyRow {
  id: string; name: string; slug: string; city: string | null; town_name: string | null; category: string | null;
  subcategory: string | null; address: string | null; phone: string | null; website: string | null; is_claimed: boolean; is_verified: boolean; is_claimable?: boolean;
}
export const COMPANY_COLUMNS = 'id,name,slug,city,town_name,category,subcategory,address,phone,website,is_claimed,is_verified,is_claimable';
export const COMPANY_PAGE_SIZE = 12;

/** Market-scoped directory page: the shared query builder with the market's own town and hamlet scope. */
export function useMarketCompanies(market: MarketConfig, q: string, area: string, page: number, size = COMPANY_PAGE_SIZE) {
  return useQuery({
    queryKey: ['market-companies', market.regionSlug, market.marketId, q, area, page, size],
    queryFn: async () => {
      const from = (page - 1) * size;
      const { data, error, count } = await businessDirectoryQuery({ search: q, ...marketDirectoryFilter(market, area) }, COMPANY_COLUMNS, true, market.regionSlug, true).range(from, from + size - 1);
      if (error) throw error;
      return { rows: (data ?? []) as unknown as CompanyRow[], total: count ?? 0 };
    },
  });
}

/** A small daily-rotating window of real records, so the homepage never implies a ranking. */
export function useDailyCompanies(market: MarketConfig, size = 6) {
  return useQuery({
    queryKey: ['market-daily-companies', market.regionSlug, market.marketId, size],
    queryFn: async () => {
      const filter = marketDirectoryFilter(market);
      const head = await businessDirectoryQuery(filter, 'id', true, market.regionSlug, true).range(0, 0);
      if (head.error) throw head.error;
      const total = head.count ?? 0;
      if (!total) return { rows: [] as CompanyRow[], total };
      const pages = Math.max(1, Math.floor(total / size));
      const day = Math.floor(Date.now() / 86400000);
      const from = (day % pages) * size;
      const { data, error } = await businessDirectoryQuery(filter, COMPANY_COLUMNS, false, market.regionSlug, true).range(from, from + size - 1);
      if (error) throw error;
      return { rows: (data ?? []) as unknown as CompanyRow[], total };
    },
    staleTime: 1000 * 60 * 30,
  });
}

export interface PublishedStory { id: string; slug: string; headline: string; dek: string | null; body: string; business_name: string; founder_name: string | null; photo_url: string | null; photo_credit: string | null; published_at: string | null; }
const STORY_COLUMNS = 'id,slug,headline,dek,body,business_name,founder_name,photo_url,photo_credit,published_at';

export function useFounderStories(market: MarketConfig, search = '', limit = 24) {
  return useQuery({
    queryKey: ['founder-stories', market.regionSlug, search, limit],
    queryFn: async () => {
      let q = supabase.from('founder_story_publications').select(STORY_COLUMNS).eq('is_published', true).eq('region_slug', market.regionSlug);
      const safe = search.replace(/[%,()]/g, ' ').trim();
      if (safe.length >= 2) q = q.or(`headline.ilike.%${safe}%,business_name.ilike.%${safe}%,dek.ilike.%${safe}%`);
      const { data, error } = await q.order('published_at', { ascending: false }).order('id').limit(limit);
      if (error) throw error;
      return (data ?? []) as PublishedStory[];
    },
  });
}

export function useFounderStory(slug?: string) {
  return useQuery({
    queryKey: ['founder-story', slug],
    enabled: !!slug && /^[a-z0-9-]{1,120}$/.test(slug),
    queryFn: async () => {
      const { data, error } = await supabase.from('founder_story_publications').select(STORY_COLUMNS).eq('is_published', true).eq('slug', slug!).maybeSingle();
      if (error) throw error;
      return data as PublishedStory | null;
    },
  });
}

export interface InsightRow { id: string; headline: string; summary: string | null; category: string | null; town: string | null; source_name: string | null; source_article_url: string | null; published_at: string | null; }
/** Approved, sourced, dated stories only: regional items or ones filed for this market's places. */
export function useMarketInsights(market: MarketConfig, limit = 3) {
  return useQuery({
    queryKey: ['market-insights', market.regionSlug, market.marketId, limit],
    queryFn: async () => {
      const places = [market.name, ...market.submarkets.map(s => s.name)];
      const { data, error } = await supabase.from('media_stories')
        .select('id,headline,summary,category,town,source_name,source_article_url,published_at')
        .eq('approved', true).not('published_at', 'is', null).not('source_article_url', 'is', null)
        .or(`town.is.null,town.in.(${places.map(p => `"${p}"`).join(',')})`)
        .order('published_at', { ascending: false }).order('id').limit(limit);
      if (error) throw error;
      return ((data ?? []) as InsightRow[]).filter(r => /^https:\/\//i.test(r.source_article_url || ''));
    },
  });
}

export function useFooterDisclosure(regionSlug: string) {
  return useQuery({
    queryKey: ['advisory-footer-disclosure', regionSlug],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('advisory_footer_disclosure', { _region: regionSlug });
      if (error) return null;
      return (data?.[0] ?? null) as { version: number; body: string } | null;
    },
    staleTime: 1000 * 60 * 30,
  });
}

/**
 * Editorial editions for the region. The list and order come from the market configuration; each status comes from
 * `market_submarkets.edition_status`, so one data change turns an upcoming city into "Explore [city]".
 * `collecting` mirrors the region's waitlist switch; the server re-checks both on every signup.
 */
export function useEditions(market: MarketConfig) {
  const query = useQuery({
    queryKey: ['editions', market.regionSlug],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const [rows, region] = await Promise.all([
        supabase.from('market_submarkets').select('slug,edition_status').eq('region_slug', market.regionSlug).eq('kind', 'municipality').eq('is_active', true),
        supabase.from('regions').select('feature_flags').eq('slug', market.regionSlug).maybeSingle(),
      ]);
      if (rows.error) throw rows.error;
      const flags = (region.data?.feature_flags ?? {}) as Record<string, unknown>;
      return { status: new Map((rows.data ?? []).map(r => [r.slug, r.edition_status])), collecting: region.error ? true : flags.edition_waitlist === true };
    },
  });
  const editions: Edition[] = market.editions.flatMap(e => {
    const s = query.data?.status.get(e.slug);
    if (s === 'none') return [];
    return [{ ...e, status: s === 'live' || s === 'upcoming' ? s : e.status }];
  });
  return { editions, upcoming: editions.filter(e => e.status === 'upcoming'), collecting: query.data?.collecting ?? true };
}

/** Eligible, directory-visible companies across the whole region, through the shared directory query. Omitted by callers when unavailable. */
export function useRegionCompanyCount(market: MarketConfig) {
  return useQuery({
    queryKey: ['region-company-count', market.regionSlug],
    staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      const { count, error } = await businessDirectoryQuery({}, 'id', true, market.regionSlug, true).range(0, 0);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Published specials and approved local stories for the featured edition; selection rules live in `@/lib/weeklyNest`. */
export function useWeeklyNest(market: MarketConfig) {
  const today = calendarDay(new Date(), market.timezone);
  return useQuery({
    queryKey: ['weekly-nest', market.regionSlug, market.marketId, today],
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const now = new Date();
      const townSlugs = [...new Set([...market.townSlugs, ...market.submarkets.map(s => s.slug)])];
      const places = [market.name, ...market.submarkets.map(s => s.name)];
      const [specials, stories] = await Promise.all([
        supabase.from('business_specials')
          .select('id,headline,description,category,business_name,cta_label,cta_url,image_url,start_date,end_date,is_active,town_slug')
          .eq('is_active', true).in('town_slug', townSlugs).lte('start_date', today).or(`end_date.gte.${today},end_date.is.null`)
          .order('start_date', { ascending: false }).order('id').limit(60),
        supabase.from('media_stories')
          .select('id,headline,summary,category,town,source_name,source_article_url,published_at,approved')
          .eq('approved', true).in('town', places).not('source_article_url', 'is', null)
          .gte('published_at', new Date(now.getTime() - (STORY_WINDOW_DAYS + 2) * 86400000).toISOString()).lte('published_at', now.toISOString())
          .order('published_at', { ascending: false }).order('id').limit(40),
      ]);
      if (specials.error) throw specials.error;
      if (stories.error) throw stories.error;
      return buildWeeklyNest((specials.data ?? []) as SpecialRow[], (stories.data ?? []) as StoryRow[], { now, timeZone: market.timezone, townSlugs, places });
    },
  });
}
