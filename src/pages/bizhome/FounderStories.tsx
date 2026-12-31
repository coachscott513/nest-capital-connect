import { Link, useParams } from 'react-router-dom';
import BizShell, { PageIntro, AdvisoryCta } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';
import { DEFAULT_MARKET } from '@/markets/config';
import { useFounderStories, useFounderStory } from '@/markets/useMarketData';

export default function FounderStories() {
  const market = DEFAULT_MARKET;
  const { data, isLoading, isError } = useFounderStories(market);
  return <BizShell market={market}>
    <SEOHead title={`Founder Stories | ${market.brand.siteName}`} description={`The people behind ${market.name} businesses. Stories appear only with the owner's approval and editorial review.`} canonical="https://www.capitaldistrictnest.com/founder-stories" />
    <PageIntro eyebrow="Founder Stories" title={`The people behind ${market.name} business.`} lede="How it began, what changed and what comes next. Every story is reviewed by an editor and approved by its owner before publication." />
    <section className="bz-section" style={{ paddingTop: 12 }}><div className="bz-wrap">
      {isLoading && <p className="bz-status" role="status">Loading stories…</p>}
      {isError && <p className="bz-error" role="alert">Stories could not be loaded. Please try again later.</p>}
      {data && data.length > 0 && <ul className="bz-insights">{data.map(s => <li className="bz-insight" key={s.id}><p className="bz-meta">{s.business_name}</p><h2 style={{ fontSize: 30 }}><Link to={`/founder-stories/${s.slug}`}>{s.headline}</Link></h2>{s.dek && <p>{s.dek}</p>}<Link className="bz-text-link" to={`/founder-stories/${s.slug}`}>Read the story</Link></li>)}</ul>}
      {data && data.length === 0 && <div className="bz-empty"><h3>The first founder stories are still to come.</h3><p>No approved feature is published yet. We'd rather wait for a real story than fill this space with an invented one.</p><Link className="bz-pill" to="/founder-stories/share">Tell your founder story</Link></div>}
      {data && data.length > 0 && <Link className="bz-pill" style={{ marginTop: 32 }} to="/founder-stories/share">Tell your founder story</Link>}
    </div></section><AdvisoryCta />
  </BizShell>;
}

export function FounderStory() {
  const { slug } = useParams();
  const { data, isLoading, isError } = useFounderStory(slug);
  return <BizShell><SEOHead title={data ? `${data.headline} | Capital District Nest` : 'Founder Story | Capital District Nest'} canonical={`https://www.capitaldistrictnest.com/founder-stories/${slug}`} noindex={!data} />
    {data ? <><PageIntro eyebrow={data.business_name} title={data.headline} lede={data.dek || undefined} /><article className="bz-section" style={{ paddingTop: 12 }}><div className="bz-wrap">
      {data.photo_url && <figure style={{ marginBottom: 32 }}><img src={data.photo_url} alt={data.business_name} style={{ maxWidth: '100%', maxHeight: 520, objectFit: 'cover', borderRadius: 18 }} />{data.photo_credit && <figcaption className="bz-hint">{data.photo_credit}</figcaption>}</figure>}
      <div className="bz-prose">{data.body.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div><Link className="bz-text-link" style={{ marginTop: 36 }} to="/founder-stories">All founder stories</Link>
    </div></article></> : <PageIntro eyebrow="Founder Stories" title={isLoading ? 'Loading story…' : isError ? 'This story could not be loaded.' : 'This story is not published.'}><Link className="bz-pill" style={{ marginTop: 24 }} to="/founder-stories">All founder stories</Link></PageIntro>}
  </BizShell>;
}
