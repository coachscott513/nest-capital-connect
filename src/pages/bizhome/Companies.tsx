import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import SEOHead from '@/components/SEOHead';
import BizShell, { AdvisoryCta, PageIntro } from '@/components/biz/BizShell';
import CompanyList from '@/components/biz/CompanyList';
import { findSubmarket, resolveMarket } from '@/markets/config';
import { COMPANY_PAGE_SIZE, useFounderStories, useMarketCompanies } from '@/markets/useMarketData';

export default function Companies() {
  const { pathname } = useLocation();
  const market = resolveMarket(pathname);
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') || '').trim().slice(0, 80);
  const sub = findSubmarket(market, params.get('area'));
  const area = sub?.slug || '';
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const [draft, setDraft] = useState(q);
  useEffect(() => { setDraft(q); }, [q]);

  const { data, isLoading, isError, refetch } = useMarketCompanies(market, q, area, page);
  const stories = useFounderStories(market, q, 4);
  const pages = data ? Math.max(1, Math.ceil(data.total / COMPANY_PAGE_SIZE)) : 1;

  const href = (next: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged = { q, area, page: String(page), ...next };
    if (merged.q) p.set('q', merged.q);
    if (merged.area) p.set('area', merged.area);
    if (merged.page && merged.page !== '1') p.set('page', merged.page);
    const s = p.toString();
    return s ? `/companies?${s}` : '/companies';
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setParams(prev => { const p = new URLSearchParams(prev); const v = draft.trim(); if (v) p.set('q', v); else p.delete('q'); p.delete('page'); return p; });
  };
  const scope = sub ? sub.name : market.name;

  return (
    <BizShell market={market}>
      <SEOHead title={`${market.name} Companies — Local Business Directory | ${market.brand.siteName}`}
        description={`Search companies and services in ${market.submarkets.map(s => s.name).join(', ')}. Free profiles for every ${market.name}, ${market.state} business.`}
        canonical="https://www.capitaldistrictnest.com/companies" />
      <PageIntro eyebrow={`${market.name}, ${market.state}`} title="Companies" lede={`Businesses in the Town of ${market.name}. Profiles are free to claim.`}>
        <form className="bz-searchbar" role="search" onSubmit={submit}>
          <label className="bz-sr" htmlFor="bz-co-q">Search companies and services</label>
          <input id="bz-co-q" className="bz-input" type="search" value={draft} onChange={e => setDraft(e.target.value)} placeholder={market.brand.searchPlaceholder} maxLength={80} autoComplete="off" />
          <button type="submit" className="bz-pill">Search</button>
        </form>
        <nav className="bz-chips" aria-label="Filter by hamlet">
          <Link className="bz-chip" to={href({ area: '', page: '1' })} aria-current={!area ? 'true' : undefined}>All of {market.name}</Link>
          {market.submarkets.map(s => <Link key={s.slug} className="bz-chip" to={href({ area: s.slug, page: '1' })} aria-current={area === s.slug ? 'true' : undefined}>{s.name}</Link>)}
        </nav>
      </PageIntro>

      <section className="bz-section bz-directory-section bz-directory-results" aria-labelledby="bz-co-results">
        <div className="bz-wrap">
          <div className="bz-section-head" style={{ marginBottom: 14 }}>
            <p id="bz-co-results" className="bz-status" role="status" aria-live="polite">
              {isLoading ? 'Searching…' : isError ? '' : `${data!.total.toLocaleString()} ${data!.total === 1 ? 'company' : 'companies'} in ${scope}${q ? ` matching “${q}”` : ''}${pages > 1 ? ` · page ${Math.min(page, pages)} of ${pages}` : ''}`}
            </p>
            {(q || area) && <Link to="/companies" className="bz-text-link">Clear search</Link>}
          </div>
          {sub?.note && <p className="bz-notice" style={{ marginBottom: 18 }}>{sub.note}</p>}
          {isError && <div className="bz-empty" role="alert"><h3>The directory could not be loaded.</h3><button type="button" className="bz-pill" onClick={() => refetch()}>Try again</button></div>}
          {data && data.rows.length > 0 && <CompanyList rows={data.rows} />}
          {data && data.rows.length === 0 && (
            <div className="bz-empty">
              <h3>{page > 1 && data.total > 0 ? 'There is no page here.' : `No ${scope} companies match${q ? ` “${q}”` : ''}.`}</h3>
              <p className="bz-status">{page > 1 && data.total > 0 ? 'Go back to the first page of results.' : 'Try a shorter word, another hamlet, or add the business yourself. It is free.'}</p>
              <div className="bz-actions">
                {page > 1 && data.total > 0 ? <Link to={href({ page: '1' })} className="bz-pill">First page</Link> : <Link to="/claim-business" className="bz-pill">Add a new business free</Link>}
                {(q || area) && <Link to="/companies" className="bz-pill bz-pill-line">Show all companies</Link>}
              </div>
            </div>
          )}
          {data && pages > 1 && data.rows.length > 0 && (
            <nav className="bz-pager" aria-label="Results pages">
              {page > 1 ? <Link className="bz-pill bz-pill-line" to={href({ page: String(page - 1) })} rel="prev">Previous</Link> : <span />}
              {page < pages ? <Link className="bz-pill bz-pill-line" to={href({ page: String(page + 1) })} rel="next">Next</Link> : <span />}
            </nav>
          )}

        </div>
      </section>
      {q && stories.data && stories.data.length > 0 && (
        <section className="bz-section" style={{ paddingTop: 48 }}>
          <div className="bz-wrap">
            <div>
              <h2>Founder stories matching “{q}”</h2>
              <ul className="bz-companies" style={{ marginTop: 18 }}>
                {stories.data.map(s => <li key={s.id} className="bz-company"><h3><Link to={`/founder-stories/${s.slug}`}>{s.headline}</Link></h3><p>{s.business_name}</p></li>)}
              </ul>
            </div>
          </div>
        </section>
      )}
      {market.features.advisoryDesk && <AdvisoryCta />}
    </BizShell>
  );
}
