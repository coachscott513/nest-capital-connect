import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, MapPin, Search } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import BizShell, { AdvisoryCta } from '@/components/biz/BizShell';
import CompanyList from '@/components/biz/CompanyList';
import { resolveMarket } from '@/markets/config';
import { useDailyCompanies, useFounderStories, useMarketInsights } from '@/markets/useMarketData';
import heroLarge from '@/assets/biz/owner-at-storefront-1920.webp.asset.json';
import heroSmall from '@/assets/biz/owner-at-storefront-1100.webp.asset.json';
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
  const feature = stories.data?.[0];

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
  const [first, ...rest] = market.brand.headline.split(' ');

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

      <section className="bz-hero" aria-labelledby="bz-hero-h">
        <div className="bz-hero-media">
          <img src={heroLarge.url} srcSet={`${heroSmall.url} 1100w, ${heroLarge.url} 1920w`} sizes="100vw" width={1920} height={1080}
            alt="A shop owner in a dark apron stands in the doorway of her brick storefront on a tree-lined street" {...{ fetchpriority: 'high' }} decoding="async" />
        </div>
        <div className="bz-hero-in">
          <div className="bz-hero-copy">
            <p className="bz-pin"><MapPin aria-hidden /> {market.brand.pin}</p>
            <h1 id="bz-hero-h">{first}<br /><span>{rest.join(' ')}</span></h1>
            <p className="bz-hero-lede">{market.brand.lede}</p>
            <form className="bz-search" role="search" onSubmit={submit} aria-label={`Search ${market.name} companies, services and stories`}>
              <Search aria-hidden />
              <label className="bz-sr" htmlFor="bz-home-q">{market.brand.searchPlaceholder}</label>
              <input id="bz-home-q" type="search" name="q" value={query} onChange={e => setQuery(e.target.value)} placeholder={market.brand.searchPlaceholder} maxLength={80} autoComplete="off" enterKeyHint="search" />
              <button type="submit" aria-label="Search"><ArrowRight aria-hidden /></button>
            </form>
            <ul className="bz-hamlets" aria-label={`${market.name} hamlets`}>
              {market.submarkets.map(s => <li key={s.slug}><Link to={`/companies?area=${s.slug}`}>{s.name}</Link></li>)}
            </ul>
          </div>
        </div>
      </section>

      <div className="bz-features">
        <section className="bz-card bz-card-growth" aria-labelledby="bz-growth-h">
          <p className="bz-eyebrow">Local Growth &amp; Intelligence</p>
          <h2 id="bz-growth-h">Room to grow.</h2>
          <p className="bz-card-text">Business tools, benchmarks &amp; expansion insights.</p>
          <Link to="/owner-tools" className="bz-pill">Explore owner tools <ArrowRight aria-hidden /></Link>
          <svg className="bz-graph" viewBox="0 0 280 150" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M4 146 44 114 58 120 108 82 132 96 176 50 208 68 272 6" /><path d="M250 4h22v22" />
          </svg>
        </section>

        <section className="bz-card bz-card-founder" aria-labelledby="bz-founder-h">
          <img src={feature?.photo_url || bakery.url} alt="" width={1200} height={675} loading="lazy" decoding="async" />
          <p className="bz-eyebrow">Founder Stories</p>
          {feature ? (
            <>
              <h2 id="bz-founder-h">{feature.headline}</h2>
              <Link to={`/founder-stories/${feature.slug}`} className="bz-card-link">Meet the owners <ArrowUpRight aria-hidden /></Link>
            </>
          ) : (
            <>
              <h2 id="bz-founder-h">The people behind {market.name} business.</h2>
              <Link to="/founder-stories/share" className="bz-card-link">Tell your founder story <ArrowUpRight aria-hidden /></Link>
            </>
          )}
        </section>
      </div>

      <section id="companies" className="bz-section" tabIndex={-1} aria-labelledby="bz-companies-h">
        <div className="bz-wrap">
          <div className="bz-section-head">
            <div>
              <h2 id="bz-companies-h">Companies in {market.name}</h2>
              <p className="bz-section-note">A few records from the live directory, rotated daily in alphabetical order. No company pays to appear here.</p>
            </div>
            <Link to="/companies" className="bz-text-link">Browse all companies <ArrowRight aria-hidden /></Link>
          </div>
          {companies.isLoading && <p className="bz-status" role="status">Loading companies…</p>}
          {companies.isError && <p className="bz-status" role="alert">The directory could not be loaded. <Link to="/companies" className="bz-text-link">Open the directory</Link></p>}
          {companies.data && (companies.data.rows.length
            ? <CompanyList rows={companies.data.rows} />
            : <div className="bz-empty"><h3>No companies are listed here yet.</h3><Link to="/claim-business" className="bz-pill">Add a new business free</Link></div>)}
        </div>
      </section>

      <section id="insights" className="bz-section bz-tint" tabIndex={-1} aria-labelledby="bz-insights-h">
        <div className="bz-wrap">
          <div className="bz-section-head">
            <div>
              <h2 id="bz-insights-h">Insights</h2>
              <p className="bz-section-note">Dated items from approved sources, each linked to the original. Nothing here is written or estimated by us.</p>
            </div>
            {market.features.radar && <Link to="/radar" className="bz-text-link">3-Mile Storefront &amp; Building Radar <ArrowRight aria-hidden /></Link>}
          </div>
          {insights.isLoading && <p className="bz-status" role="status">Loading insights…</p>}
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
            <div className="bz-empty" style={{ background: '#fff' }}><h3>No approved local items right now.</h3><p className="bz-status">Insights appear here only when an approved source publishes something dated and local.</p></div>
          )}
        </div>
      </section>

      {market.features.advisoryDesk && <AdvisoryCta />}
    </BizShell>
  );
}
