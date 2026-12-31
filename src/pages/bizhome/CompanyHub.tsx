import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import SEOHead from '@/components/SEOHead';
import BizShell, { PageIntro } from '@/components/biz/BizShell';
import EditionWaitlistDialog from '@/components/biz/EditionWaitlist';
import { DEFAULT_MARKET } from '@/markets/config';
import { useEditions } from '@/markets/useMarketData';
import { HUB_SELECT, ORIGIN, PROTECTED_OVERRIDES, bizStreet, buildHubs, hubPath, hubTownSlugs, pageCount, pageSlice, type BizRecord, type Hub } from '@/lib/bizRules';
import { dropStaticHead, staticSnapshotFor } from '@/lib/staticSnapshot';

const PAGE = 1000;
/** Every active record for the given town slugs (or the whole region), read in full pages so no profile is skipped. */
async function fetchRows(towns?: string[]): Promise<BizRecord[]> {
  const out: BizRecord[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from('businesses').select(HUB_SELECT).eq('is_active', true);
    if (towns?.includes('unknown')) q = q.or('town_slug.in.(unknown,capital-district),town_slug.is.null');
    else if (towns) q = q.in('town_slug', towns);
    const { data, error } = await q.order('slug').range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as unknown as BizRecord[]));
    if (!data || data.length < PAGE) return out;
  }
}

const Pager = ({ total, page, to }: { total: number; page: number; to: (p: number) => string }) => {
  const pages = pageCount(total);
  if (pages < 2) return null;
  return (
    <nav className="bz-hub-pager" aria-label="Pages">
      {Array.from({ length: pages }, (_, i) => i + 1).map(p => p === page
        ? <span key={p} aria-current="page">{p}</span>
        : <Link key={p} to={to(p)} aria-label={`Page ${p}`}>{p}</Link>)}
    </nav>
  );
};

const Profiles = ({ rows }: { rows: BizRecord[] }) => (
  <ul className="bz-hub-list">
    {rows.map(r => <li key={r.slug}><Link to={`/biz/${r.slug}`}>{r.name}</Link>{bizStreet(r) && <span>{bizStreet(r)}</span>}</li>)}
  </ul>
);

/**
 * Town and category hubs: /companies/towns, /companies/:town[/all/:page], /companies/:town/:category[/:page].
 * The build writes the same lists as plain HTML (scripts/prerender-biz.mjs) from the same rules module, so every
 * listable profile is reachable through ordinary links without search, sign-in or scripts.
 */
export default function CompanyHub() {
  const params = useParams<{ town: string; category?: string; page?: string }>();
  const market = DEFAULT_MARKET;
  const town = (params.town || '').toLowerCase();
  const isIndex = town === 'towns';
  const category = params.category && params.category !== 'all' ? params.category.toLowerCase() : '';
  const page = Math.max(1, Number.parseInt(params.page || '1', 10) || 1);
  const { upcoming, collecting } = useEditions(market);
  const [waitOpen, setWaitOpen] = useState(false);
  const [opener, setOpener] = useState<HTMLElement | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['company-hub', isIndex ? '*' : town],
    staleTime: 1000 * 60 * 30,
    enabled: /^[a-z0-9-]{2,80}$/.test(town),
    queryFn: async () => buildHubs(await fetchRows(isIndex ? undefined : hubTownSlugs(town)), PROTECTED_OVERRIDES) as Hub[],
  });
  const pathname = typeof window === 'undefined' ? '' : window.location.pathname;
  const snapshot = staticSnapshotFor(pathname);
  useEffect(() => { if (!snapshot || data) dropStaticHead(); }, [snapshot, data, pathname]);

  const hub = !isIndex ? data?.find(h => h.slug === town) : undefined;
  const cat = hub && category ? hub.categories.find(c => c.slug === category) : undefined;
  const rows = cat ? cat.rows : hub?.rows ?? [];
  const pages = pageCount(rows.length);
  const missing = !!data && (isIndex ? false : !hub || (!!category && !cat) || page > pages);
  const edition = upcoming.find(e => e.slug === town);
  const path = isIndex ? '/companies/towns' : hubPath(town, category || null, page);

  // While the lists load (or after a transient failure) a direct request keeps the server-written page and head.
  if ((isLoading || isError) && snapshot) {
    return (
      <BizShell market={market}>
        <div className="bz-hub-static" dangerouslySetInnerHTML={{ __html: snapshot }} />
        {isError && <div className="bz-wrap" role="alert"><p className="bz-error">The latest list could not be loaded. <button type="button" className="bz-linkbtn" onClick={() => refetch()}>Try again</button></p></div>}
      </BizShell>
    );
  }

  const total = data?.reduce((n, h) => n + h.rows.length, 0) ?? 0;
  const title = isIndex ? 'Capital District companies by town' : cat && hub ? `${cat.name} in ${hub.name}` : hub ? `${hub.name} companies` : 'Companies';
  return (
    <BizShell market={market}>
      {missing
        ? <SEOHead title={`Companies page not found | ${market.brand.siteName}`} description="This company list is not available." noindex />
        : data && <SEOHead noBreadcrumb canonical={`${ORIGIN}${path}`}
            title={isIndex ? `Capital District companies by town | ${market.brand.siteName}` : cat && hub ? `${cat.name} in ${hub.name}, NY${page > 1 ? ` — page ${page}` : ''} | ${market.brand.siteName}` : `${hub!.name} companies${page > 1 ? ` — page ${page}` : ''} | ${market.brand.siteName}`}
            description={isIndex
              ? `Browse ${total.toLocaleString('en-US')} company profiles across ${data.length} Capital District towns and cities, including Albany, Schenectady, Troy, Saratoga Springs and Bethlehem.`
              : cat && hub ? `${cat.rows.length} ${cat.name.toLowerCase()} company profiles in ${hub.name}, NY with addresses and contact details${page > 1 ? ` (page ${page} of ${pages})` : ''}.`
              : `${hub!.rows.length.toLocaleString('en-US')} company profiles in ${hub!.name}, NY with addresses and contact details${page > 1 ? ` (page ${page} of ${pages})` : ''}. Browse by category or claim a free profile.`} />}
      <PageIntro art={null} eyebrow={isIndex ? 'Capital District' : hub ? `${hub.name}, NY` : 'Companies'} title={missing ? 'This list is not available' : title}
        lede={missing ? undefined : isIndex ? 'Every town and city with company profiles. Profiles are free to claim.' : hub ? `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'profile' : 'profiles'}${pages > 1 ? ` · page ${page} of ${pages}` : ''}. Profiles are free to claim.` : undefined}>
        <nav className="bz-hub-crumbs" aria-label="Breadcrumb">
          <Link to="/companies/towns">Companies by town</Link>
          {hub && category && <Link to={hubPath(hub.slug)}>{hub.name}</Link>}
          <Link to="/local">Search all Capital District</Link>
        </nav>
      </PageIntro>

      <section className="bz-section" style={{ paddingTop: 8 }}>
        <div className="bz-wrap">
          {isLoading && <p className="bz-status" role="status">Loading companies…</p>}
          {isError && <div className="bz-empty" role="alert"><h3>The list could not be loaded.</h3><button type="button" className="bz-pill" onClick={() => refetch()}>Try again</button></div>}
          {missing && <div className="bz-empty"><h3>There is no company list at this address.</h3><div className="bz-actions"><Link to="/companies/towns" className="bz-pill">Companies by town</Link><Link to="/local" className="bz-link">Search all Capital District</Link></div></div>}

          {isIndex && data && (
            <ul className="bz-hub-towns">
              {data.map(h => <li key={h.slug}><Link to={hubPath(h.slug)}>{h.name}</Link><span>{h.rows.length.toLocaleString('en-US')}</span></li>)}
            </ul>
          )}

          {hub && !missing && edition && (
            <aside className="bz-hub-edition" aria-label={`${edition.name} editorial edition`}>
              <p><strong>{edition.name} editorial edition is coming.</strong> These directory results are live today, and profiles are free to claim. A launch alert is optional.</p>
              {collecting && <button type="button" className="bz-link" onClick={e => { setOpener(e.currentTarget); setWaitOpen(true); }}>Get a launch alert</button>}
            </aside>
          )}

          {hub && !missing && !category && page === 1 && hub.categories.length > 0 && (
            <>
              <h2 className="bz-hub-h">By category</h2>
              <ul className="bz-hub-cats">
                {hub.categories.map(c => <li key={c.slug}><Link to={hubPath(hub.slug, c.slug)}>{c.name}</Link><span>{c.rows.length}</span></li>)}
              </ul>
            </>
          )}

          {hub && !missing && (
            <>
              <h2 className="bz-hub-h">{cat ? `${cat.name} in ${hub.name}` : `All ${hub.name} companies`}</h2>
              <Profiles rows={pageSlice(rows, page)} />
              <Pager total={rows.length} page={page} to={p => hubPath(hub.slug, category || null, p)} />
              <div className="bz-actions" style={{ marginTop: 28 }}>
                <Link to="/claim-business" className="bz-pill">Claim your free profile</Link>
                {category && <Link to={hubPath(hub.slug)} className="bz-link">All {hub.name} companies</Link>}
              </div>
            </>
          )}
        </div>
      </section>
      <EditionWaitlistDialog open={waitOpen} onOpenChange={setWaitOpen} returnFocus={opener} regionSlug={market.regionSlug} editions={upcoming} city={edition?.slug} collecting={collecting} />
    </BizShell>
  );
}
