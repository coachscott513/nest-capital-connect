import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import BizShell, { AdvisoryCta } from '@/components/biz/BizShell';
import CompanyList, { ART_NOTE } from '@/components/biz/CompanyList';
import CategoryGallery from '@/components/biz/CategoryGallery';
import { resolveMarket } from '@/markets/config';
import { useDailyCompanies, useEditions, useFounderStories, useMarketInsights, useRegionCompanyCount } from '@/markets/useMarketData';
import WeeklyNest from '@/components/biz/WeeklyNest';
import CoachOneBanner from '@/components/biz/CoachOneBanner';
import EditionWaitlistDialog, { EditionWaitlistForm } from '@/components/biz/EditionWaitlist';
import skyline from '@/assets/home/albany-skyline-1200.webp.asset.json';
import skylineSmall from '@/assets/home/albany-skyline-640.webp.asset.json';
import heroLarge from '@/assets/biz/owner-natural-1260.webp.asset.json';
import heroSmall from '@/assets/biz/owner-natural-760.webp.asset.json';
import bakery from '@/assets/biz/bakery-worktable-1200.webp.asset.json';

const BASE = 'https://www.capitaldistrictnest.com';
const dateLabel = (iso: string, timeZone: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone });

export default function BusinessHome() {
  const { pathname, hash, key } = useLocation();
  const navigate = useNavigate();
  const market = resolveMarket(pathname);
  const [query, setQuery] = useState('');
  const companies = useDailyCompanies(market);
  const stories = useFounderStories(market, '', 1);
  const insights = useMarketInsights(market);
  const regionCount = useRegionCompanyCount(market);
  const feature = stories.data?.[0];
  const { editions, upcoming, collecting } = useEditions(market);
  const [wait, setWait] = useState<{ open: boolean; city: string; opener: HTMLElement | null }>({ open: false, city: '', opener: null });
  const openWait = (city: string) => (e: { currentTarget: HTMLElement; preventDefault: () => void }) => { e.preventDefault(); setWait({ open: true, city, opener: e.currentTarget }); };
  const others = editions.filter(e => e.slug !== market.marketId);

  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0, frame = 0;
    const go = () => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); el.focus({ preventScroll: true }); }
      else if (tries++ < 30) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/companies?q=${encodeURIComponent(q)}` : '/companies');
  };

  // Preserve old homepage deep links without putting real-estate sections on the business home.
  const legacySections: Record<string,string> = { towns:'/home-search#towns', analyze:'/home-search#analyze', multifamily:'/home-search#multifamily', selling:'/home-search#selling', contact:'/home-search#contact', 'weekly-feed':'/weekly', search:'/homes/search', 'investment-properties':'/investment-properties', 'rehab-properties':'/rehab-properties', financing:'/financing', owners:'/home-search#selling', 'due-diligence':'/home-search#analyze', neighborhoods:'/home-search#towns', 'albany-rentals':'/rentals', 'troy-rentals':'/rentals', 'schenectady-rentals':'/rentals', 'saratoga-rentals':'/rentals', 'first-time-buyers':'/first-time-buyers', about:'/about-editorial' };
  const legacy = legacySections[hash.slice(1)];
  if (legacy) return <Navigate to={legacy} replace />;

  return (
    <BizShell market={market}>
      <SEOHead
        title={market.seo.title}
        description={market.seo.description}
        canonical={`${BASE}${market.canonicalPath}`}
        noBreadcrumb
        structuredData={[
          { '@context': 'https://schema.org', '@type': 'Organization', name: market.brand.legalName, url: `${BASE}/` },
          { '@context': 'https://schema.org', '@type': 'WebSite', name: market.brand.siteName, url: BASE,
            potentialAction: { '@type': 'SearchAction', target: `${BASE}/companies?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
        ]}
      />

      <div className="bz-stages">
        <section className="bz-ident" aria-label={market.brand.siteName}>
          <p className="bz-ident-name">{market.brand.siteName}</p>
          <p className="bz-ident-tag">{market.brand.regionTagline}</p>
          {regionCount.isSuccess && regionCount.data > 0 && <p className="bz-ident-count bz-num">{regionCount.data.toLocaleString('en-US')} companies listed across the Capital Region</p>}
        </section>

        <section className="bz-stage" aria-labelledby="bz-hero-h">
          <div className="bz-stage-copy">
            <p className="bz-stage-eyebrow bz-caps">{market.brand.eyebrow}</p>
            <h1 id="bz-hero-h">{market.brand.headline}</h1>
            <p className="bz-stage-sub">{market.brand.lede}</p>
            <div className="bz-stage-actions">
              <Link to="/companies" className="bz-pill">Explore {market.name}</Link>
              <Link to="/claim-business" className="bz-link">Claim your free profile</Link>
            </div>
          </div>
          <div className="bz-stage-media bz-stage-owner bz-gray">
            <img src={heroLarge.url} srcSet={`${heroSmall.url} 760w, ${heroLarge.url} 1260w`} sizes="(min-width: 735px) 870px, 100vw" width={1260} height={840}
              alt="A shop doorway on a brick storefront along a tree-lined street. Illustrative photograph." {...{ fetchpriority: 'high' }} decoding="async" />
          </div>
        </section>

        <WeeklyNest market={market} />
        <CoachOneBanner />

        <section className="bz-stage bz-stage-black bz-on-dark bz-stage-editions" aria-labelledby="bz-editions-h">
          <div className="bz-stage-copy">
            <p className="bz-stage-eyebrow bz-caps">Next editorial editions</p>
            <h2 id="bz-editions-h">City spotlights are coming.</h2>
            <ul className="bz-edition-names" aria-label="Upcoming and open city editions">
              {others.map(e => (
                <li key={e.slug}>
                  {e.status === 'upcoming' && collecting
                    ? <a href="#waitlist" onClick={openWait(e.slug)} aria-label={`${e.name}: get a launch alert`}>{e.name}</a>
                    : <Link to={e.path}>{e.status === 'live' ? `Explore ${e.name}` : e.name}</Link>}
                </li>
              ))}
            </ul>
            <p className="bz-stage-sub">Free profiles are available across the Capital Region today.</p>
            <div className="bz-stage-actions">
              {upcoming.length > 0 && collecting && <a href="#waitlist" className="bz-pill" onClick={openWait('')}>Join the waitlist</a>}
              <Link to="/claim-business" className="bz-link">Claim your free profile</Link>
            </div>
          </div>
          <div className="bz-stage-media bz-stage-skyline bz-gray">
            <img src={skyline.url} srcSet={`${skylineSmall.url} 640w, ${skyline.url} 1200w`} sizes="100vw" width={1200} height={675} alt="" loading="lazy" decoding="async" />
            <p className="bz-stage-credit">Albany skyline: UpstateNYer (Matt H. Wade), <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>, shown in grayscale</p>
          </div>
        </section>

        <section className="bz-follow" aria-label="Search and explore by area">
          <div className="bz-follow-row">
            <form className="bz-search" role="search" onSubmit={submit} aria-label={`Search ${market.name} companies, services and stories`}>
              <Search aria-hidden />
              <label className="bz-sr" htmlFor="bz-home-q">{market.brand.searchPlaceholder}</label>
              <input id="bz-home-q" type="search" name="q" value={query} onChange={e => setQuery(e.target.value)} placeholder={market.brand.searchPlaceholder} maxLength={80} autoComplete="off" enterKeyHint="search" />
              <button type="submit" aria-label="Search"><ArrowRight aria-hidden /></button>
            </form>
            <nav className="bz-areas" aria-labelledby="bz-areas-h">
              <h2 id="bz-areas-h">Explore by area</h2>
              <ul>
                {editions.map(e => <li key={e.slug}><Link to={e.path}>{e.name}</Link></li>)}
                <li><Link to="/local">All Capital District</Link></li>
              </ul>
            </nav>
          </div>
          <ul className="bz-hamlets" aria-label={`${market.name} hamlets`}>
            {market.submarkets.map(s => <li key={s.slug}><Link to={`/companies?area=${s.slug}`}>{s.name}</Link></li>)}
          </ul>
        </section>

        <section className="bz-stage bz-stage-black bz-on-dark" aria-labelledby="bz-founder-h">
          <div className="bz-stage-copy">
            <p className="bz-stage-eyebrow">Founder Stories</p>
            {feature ? (
              <>
                <h2 id="bz-founder-h">{feature.headline}</h2>
                <p className="bz-stage-sub">{feature.dek || feature.business_name}</p>
                <div className="bz-stage-actions">
                  <Link to={`/founder-stories/${feature.slug}`} className="bz-pill">Meet the owners</Link>
                  <Link to="/founder-stories/share" className="bz-link">Tell your founder story</Link>
                </div>
              </>
            ) : (
              <>
                <h2 id="bz-founder-h">The people behind {market.name} business.</h2>
                <p className="bz-stage-sub">How it began, what changed and what comes next.</p>
                <div className="bz-stage-actions">
                  <Link to="/founder-stories/share" className="bz-pill">Tell your founder story</Link>
                  <Link to="/founder-stories" className="bz-link">Read founder stories</Link>
                </div>
              </>
            )}
          </div>
          <div className="bz-stage-media bz-stage-bakery">
            <img src={feature?.photo_url || bakery.url} alt="" width={1200} height={675} loading="lazy" decoding="async" />
            {feature?.photo_url && feature.photo_credit && <p className="bz-stage-credit">Photo: {feature.photo_credit}</p>}
          </div>
        </section>

        <section className="bz-stage bz-stage-pale" aria-labelledby="bz-growth-h">
          <div className="bz-stage-copy">
            <p className="bz-stage-eyebrow">Owner Tools</p>
            <h2 id="bz-growth-h">Business Planning</h2>
            <p className="bz-stage-sub">See how a change affects cash, costs and the sales you need.</p>
            <div className="bz-stage-actions">
              <Link to="/owner-tools" className="bz-pill">Open planning tools</Link>
              <Link to="/owner-tools?view=cost-impact" className="bz-link">Cost impact</Link>
            </div>
          </div>
          {/* A drawing of the planning tool, not data: two paths from one starting point, no values. */}
          <div className="bz-stage-media bz-stage-plan" aria-hidden="true">
            <div className="bz-sheet">
              <div className="bz-sheet-bar">
                <div className="bz-sheet-tabs"><span>Cash runway</span><span>Cost impact</span></div>
                <span className="bz-sheet-tag">Example scenario</span>
              </div>
              <svg viewBox="0 0 840 300" fill="none" focusable="false">
                <defs><linearGradient id="bz-plan-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#111111" stopOpacity=".16" /><stop offset="1" stopColor="#111111" stopOpacity="0" /></linearGradient></defs>
                <g stroke="#e8e8ed" strokeWidth="1"><path d="M40 40h780M40 100h780M40 160h780M40 220h780" /></g>
                <path d="M40 250h780" stroke="#c7c7cc" strokeWidth="1" />
                <path d="M40 170 C 200 150, 360 128, 520 104 S 760 66, 820 58 L820 250 L40 250Z" fill="url(#bz-plan-fill)" />
                <path d="M40 170 C 220 164, 420 150, 820 132" stroke="#86868b" strokeWidth="2.5" strokeDasharray="6 7" strokeLinecap="round" />
                <path d="M40 170 C 200 150, 360 128, 520 104 S 760 66, 820 58" stroke="#111111" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="40" cy="170" r="6" fill="#1d1d1f" /><circle cx="820" cy="132" r="5" fill="#86868b" /><circle cx="820" cy="58" r="6.5" fill="#111111" />
                <g fontFamily="inherit" fill="#6e6e73"><text x="806" y="156" textAnchor="end">Baseline</text><text x="806" y="42" textAnchor="end" fill="#111111" fontWeight="600">Scenario</text><text x="40" y="278">Today</text><text x="820" y="278" textAnchor="end">Month 12</text></g>
              </svg>
            </div>
          </div>
        </section>
      </div>

      <section id="companies" tabIndex={-1} aria-labelledby="bz-companies-h">
        <div className="bz-center">
          <h2 id="bz-companies-h">Companies in {market.name}</h2>
          <p>A changing selection from the directory. No company pays to appear here.</p>
          <Link to="/companies" className="bz-go">Browse all companies</Link>
        </div>
        {companies.isLoading && <p className="bz-status" role="status" style={{ textAlign: 'center' }}>Loading companies…</p>}
        {companies.isError && <p className="bz-status" role="alert" style={{ textAlign: 'center' }}>The directory could not be loaded. <Link to="/companies" className="bz-text-link">Open the directory</Link></p>}
        {companies.data && (companies.data.rows.length
          ? <><CompanyList rows={companies.data.rows} variant="panels" /><p className="bz-art-note">{ART_NOTE}</p></>
          : <div className="bz-wrap"><div className="bz-empty"><h3>No companies are listed here yet.</h3><Link to="/claim-business" className="bz-pill">Add a new business free</Link></div></div>)}
      </section>

      <CategoryGallery market={market} />

      <section id="insights" className="bz-tint" tabIndex={-1} aria-labelledby="bz-insights-h" style={{ paddingBottom: 'clamp(44px,6vw,80px)' }}>
        <div className="bz-center">
          <h2 id="bz-insights-h">Local insights</h2>
          <p>Dated local items, each linked to its original source.</p>
          {market.features.radar && <Link to="/radar" className="bz-go">Nearby Property Updates</Link>}
        </div>
        <div className="bz-wrap">
          {insights.isLoading && <p className="bz-status" role="status" style={{ textAlign: 'center' }}>Loading insights…</p>}
          {insights.data && insights.data.length > 0 && (
            <ul className="bz-insights">
              {insights.data.map(item => (
                <li key={item.id} className="bz-insight">
                  <p className="bz-meta">{[item.category, item.published_at && dateLabel(item.published_at, market.timezone)].filter(Boolean).join(' · ')}</p>
                  <h3>{item.headline}</h3>
                  {item.summary && <p>{item.summary}</p>}
                  <a className="bz-text-link" href={item.source_article_url!} target="_blank" rel="noopener noreferrer" style={{ justifySelf: 'start' }}>
                    {item.source_name || 'Source'} <ArrowUpRight aria-hidden /><span className="bz-sr"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {(insights.isError || (insights.data && insights.data.length === 0)) && (
            <div className="bz-empty" style={{ background: '#fff' }}><h3>No local insights right now.</h3><p className="bz-status">New items appear here when a local source publishes something dated.</p></div>
          )}
        </div>
      </section>

      {upcoming.length > 0 && (
        <section id="waitlist" className="bz-wait-inline" tabIndex={-1} aria-labelledby="bz-wait-inline-h">
          <div className="bz-wait-inline-in">
            <h2 id="bz-wait-inline-h">Get a launch alert.</h2>
            <p>One email when your city’s editorial edition opens. Browsing and claiming a free profile never need a signup.</p>
            <EditionWaitlistForm regionSlug={market.regionSlug} editions={upcoming} collecting={collecting} />
          </div>
        </section>
      )}

      {market.features.advisoryDesk && <AdvisoryCta />}
      <EditionWaitlistDialog open={wait.open} onOpenChange={open => setWait(w => ({ ...w, open }))} returnFocus={wait.opener} regionSlug={market.regionSlug} editions={upcoming} city={wait.city} collecting={collecting} />
    </BizShell>
  );
}
