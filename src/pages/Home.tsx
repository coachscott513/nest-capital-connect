import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SEOHead from '@/components/SEOHead';
import PublicNavigation from '@/components/PublicNavigation';
import PurchaseCalculator from '@/components/homepage/PurchaseCalculator';
import SellerForm from '@/components/homepage/SellerForm';
import '@/styles/home.css';

/* ────────────────────────────────────────────────────────────────────────────
   HOMEPAGE CONFIG — edit identity, contact and disclosure details here only.
   The hero, seller form, Florida note and footer all read from this object.
   ──────────────────────────────────────────────────────────────────────────── */
export const HOME_CONFIG = {
  AGENT_NAME: 'Scott Alvarez',
  PHONE: '518-981-2248',
  EMAIL: 'scott@capitaldistrictnest.com',
  LICENSE_TITLE: 'Licensed Real Estate Salesperson',
  BROKERAGE_NAME: 'Coldwell Banker Prime Properties',
  BROKERAGE_URL: 'https://www.coldwellbankerprime.com/',
  EYEBROW_TITLE: 'Licensed NY Real Estate Professional',
  // Coldwell Banker's official NY index of affiliate procedures. Replace with Prime Properties' own PDF when supplied
  // and set SOP_IS_INDEX to false: the label changes and the email request link disappears.
  SOP_IS_INDEX: true,
  MLS_SEARCH_PATH: '/homes/search',
  SOP_URL: 'https://d1e1jt2fj4r8r.cloudfront.net/c758aeb2-1244-4d9c-9ef4-58e4f49ac2e0/cVTyohD4R/COLDWELL%20BANKER%20NYS%20SOP.pdf',
  FAIR_HOUSING_URL: 'https://dos.ny.gov/system/files/documents/2025/03/nys-housing-and-anti-discrimination-notice_02.2025.pdf',
  FLORIDA_URL: 'https://northfloridanest.com',
} as const;

const phoneDigits = HOME_CONFIG.PHONE.replace(/\D/g, '');
const PHONE_DISPLAY = `(${phoneDigits.slice(0, 3)}) ${phoneDigits.slice(3, 6)}-${phoneDigits.slice(6)}`;
const PHONE_HREF = `tel:+1${phoneDigits}`;
const EMAIL_HREF = `mailto:${HOME_CONFIG.EMAIL}`;

const AREAS = [
  { name: 'Albany', county: 'Albany County', slug: 'albany' },
  { name: 'Saratoga Springs', county: 'Saratoga County', slug: 'saratoga-springs' },
  { name: 'Clifton Park', county: 'Saratoga County', slug: 'clifton-park' },
  { name: 'Delmar / Bethlehem', county: 'Albany County', slug: 'delmar' },
  { name: 'Schenectady', county: 'Schenectady County', slug: 'schenectady' },
  { name: 'Troy', county: 'Rensselaer County', slug: 'troy' },
  { name: 'Colonie', county: 'Albany County', slug: 'colonie' },
  { name: 'Latham', county: 'Albany County', slug: 'latham' },
  { name: 'Niskayuna', county: 'Schenectady County', slug: 'niskayuna' },
  { name: 'Guilderland', county: 'Albany County', slug: 'guilderland' },
  { name: 'East Greenbush', county: 'Rensselaer County', slug: 'east-greenbush' },
  { name: 'Schoharie & Rural Land', county: 'Schoharie County', slug: 'schoharie' },
];

const BENCHMARK = [
  { value: '$1,863/mo', label: 'Principal & interest' },
  { value: '$8,400/yr', label: 'Combined school & property taxes ($700/mo) — illustrative 2.4% of price' },
  { value: '$1,500/yr', label: 'Homeowners insurance ($125/mo)' },
];

const SPOTLIGHT = [
  { title: 'Who pays utilities', body: 'Separate meters and tenant-paid heat change the math on a two- to four-unit building. Confirm which bills the owner carries before trusting any pro forma.' },
  { title: 'Rent-to-price comparison', body: 'Compare total monthly rent to the purchase price as a first screen, then test it against the actual taxes, insurance and financing for that address.' },
  { title: 'Code and certificate of occupancy', body: 'Verify the legal unit count, the certificate of occupancy and any open code matters with the municipality before you commit.' },
];

const STRUCTURED_DATA = [
  {
    '@context': 'https://schema.org',
    '@type': 'RealEstateAgent',
    name: `${HOME_CONFIG.AGENT_NAME} — Capital District Nest`,
    url: 'https://www.capitaldistrictnest.com/',
    telephone: `+1${phoneDigits}`,
    email: HOME_CONFIG.EMAIL,
    parentOrganization: { '@type': 'RealEstateAgent', name: HOME_CONFIG.BROKERAGE_NAME },
    areaServed: ['Albany County', 'Saratoga County', 'Schenectady County', 'Rensselaer County', 'Schoharie County'].map(name => ({ '@type': 'AdministrativeArea', name: `${name}, New York` })),
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Capital District Nest', url: 'https://www.capitaldistrictnest.com' },
];

export default function Home() {
  const { hash, key } = useLocation();

  // Header links such as /#analyze arrive from any page: scroll to the section once it exists.
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    let frame = 0;
    const go = () => {
      const el = document.getElementById(id);
      if (el) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        el.focus({ preventScroll: true });
      } else if (tries++ < 30) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);

  return (
    <div className="cdn-home">
      <SEOHead
        title="Capital District Real Estate — Analyzed Honestly | Capital District Nest"
        description="Single-family homes, 2–4 unit cash-flow properties, and rural land across Albany, Saratoga, Schenectady, Rensselaer, and Schoharie counties. Run the numbers before you buy."
        keywords="Capital District real estate, Albany NY homes, Saratoga Springs homes, multifamily Albany NY, rural land Schoharie County, mortgage and tax calculator New York"
        canonical="https://www.capitaldistrictnest.com/"
        structuredData={STRUCTURED_DATA}
      />
      <a className="hp-skip" href="#main">Skip to content</a>
      <PublicNavigation />

      <main id="main">
        <section className="hp-hero">
          <div className="hp-wrap">
            <p className="hp-eyebrow">{HOME_CONFIG.AGENT_NAME} · {HOME_CONFIG.EYEBROW_TITLE}</p>
            <h1>Capital District Real Estate — Analyzed Honestly.</h1>
            <p className="hp-lede">Single-family homes, 2–4 unit cash-flow properties, and rural land across Albany, Saratoga, Schenectady, Rensselaer, and Schoharie counties.</p>
            <div className="hp-actions">
              <Link className="hp-btn hp-btn-solid" to="/#analyze">Analyze Your Purchase</Link>
              <Link className="hp-btn hp-btn-line" to={HOME_CONFIG.MLS_SEARCH_PATH}>Search Live MLS Homes</Link>
            </div>
            <p className="hp-hero-contact">
              <a href={PHONE_HREF}>{PHONE_DISPLAY}</a><span aria-hidden> · </span><a href={EMAIL_HREF}>{HOME_CONFIG.EMAIL}</a>
            </p>
          </div>
        </section>

        <section id="towns" className="hp-section" tabIndex={-1} aria-labelledby="towns-heading">
          <div className="hp-wrap">
            <h2 id="towns-heading">Areas We Cover</h2>
            <p className="hp-section-lede">Town guides with schools, neighborhoods and what homes there actually cost to carry.</p>
            <ul className="hp-areas">
              {AREAS.map(area => (
                <li key={area.slug}>
                  <Link to={`/living-in/${area.slug}`}>
                    <span className="hp-area-name">{area.name}</span>
                    <span className="hp-area-county">{area.county}</span>
                    <span className="hp-area-arrow" aria-hidden>→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="analyze" className="hp-section hp-tint" tabIndex={-1} aria-labelledby="analyze-heading">
          <div className="hp-wrap">
            <h2 id="analyze-heading">Analyze Your Purchase</h2>
            <p className="hp-section-lede">Enter the real tax bill and insurance quote for the address you are considering. The monthly figure updates as you type.</p>
            <PurchaseCalculator />
          </div>
        </section>

        <section className="hp-section hp-benchmark" aria-labelledby="benchmark-heading">
          <div className="hp-wrap">
            <h2 id="benchmark-heading">Beyond the list price — school taxes, municipal taxes, and carry costs matter.</h2>
            <p className="hp-benchmark-example">Example: $350,000 · 20% down · 7.0% rate</p>
            <dl className="hp-benchmark-grid">
              {BENCHMARK.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
            </dl>
            <p className="hp-benchmark-total"><strong>$2,688/mo</strong><span>Total PITI before utilities &amp; maintenance</span></p>
            <p className="hp-benchmark-note">Illustrative 30-year fixed example. Actual taxes vary by town, school district and assessment.</p>
          </div>
        </section>

        <section id="multifamily" className="hp-section" tabIndex={-1} aria-labelledby="multifamily-heading">
          <div className="hp-wrap">
            <h2 id="multifamily-heading">Investors &amp; Multi-Family</h2>
            <p className="hp-section-lede">Three questions to answer on every 2–4 unit property before the offer.</p>
            <div className="hp-spotlight">
              {SPOTLIGHT.map(item => <article key={item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}
            </div>
            <div className="hp-actions">
              <Link className="hp-btn hp-btn-solid" to="/investment-properties">Investment Properties</Link>
              <Link className="hp-btn hp-btn-line" to="/dealdesk">Open the Deal Desk</Link>
            </div>
          </div>
        </section>

        <section id="selling" className="hp-section hp-tint" tabIndex={-1} aria-labelledby="selling-heading">
          <div className="hp-wrap hp-seller">
            <div>
              <h2 id="selling-heading">Thinking About Selling?</h2>
              <p className="hp-section-lede">Share the address and your timing. {HOME_CONFIG.AGENT_NAME} will reply personally about your property — no automated valuation, no obligation.</p>
              <p className="hp-seller-direct">Prefer to talk? <a href={PHONE_HREF}>{PHONE_DISPLAY}</a> or <a href={EMAIL_HREF}>{HOME_CONFIG.EMAIL}</a></p>
            </div>
            <SellerForm agentName={HOME_CONFIG.AGENT_NAME} phoneDisplay={PHONE_DISPLAY} phoneHref={PHONE_HREF} />
          </div>
        </section>

        <section className="hp-section hp-florida" aria-labelledby="florida-heading">
          <div className="hp-wrap">
            <h2 id="florida-heading">Relocating or 1031 Exchanging to Florida?</h2>
            <p>Upstate sellers and landlords heading south can start with <a href={HOME_CONFIG.FLORIDA_URL} target="_blank" rel="noopener">North Florida Nest</a>. It covers Jacksonville, Ponte Vedra and St. Augustine.</p>
          </div>
        </section>
      </main>

      <footer id="contact" className="hp-footer" tabIndex={-1}>
        <div className="hp-wrap">
          <div className="hp-footer-top">
            <div>
              <p className="hp-footer-brand">Capital District Nest</p>
              <p>{HOME_CONFIG.AGENT_NAME}, {HOME_CONFIG.LICENSE_TITLE}</p>
              <p><a className="hp-footer-inline" href={HOME_CONFIG.BROKERAGE_URL} target="_blank" rel="noopener">{HOME_CONFIG.BROKERAGE_NAME}</a></p>
            </div>
            <div>
              <h2>Contact</h2>
              <p><a href={PHONE_HREF}>{PHONE_DISPLAY}</a></p>
              <p><a href={EMAIL_HREF}>{HOME_CONFIG.EMAIL}</a></p>
            </div>
            <nav aria-label="Legal and disclosures">
              <h2>Disclosures</h2>
              <a href={HOME_CONFIG.FAIR_HOUSING_URL} target="_blank" rel="noopener">New York State Fair Housing Notice</a>
              <a href={HOME_CONFIG.SOP_URL} target="_blank" rel="noopener">{HOME_CONFIG.SOP_IS_INDEX ? 'NY Standard Operating Procedures index' : 'NY Standard Operating Procedures'}</a>
              {HOME_CONFIG.SOP_IS_INDEX && <a href={`${EMAIL_HREF}?subject=${encodeURIComponent(`${HOME_CONFIG.BROKERAGE_NAME} Standard Operating Procedures`)}`}>Request Prime Properties’ procedures</a>}
              <Link to="/privacy">Privacy</Link>
            </nav>
          </div>
          <p className="hp-footer-legal">Equal Housing Opportunity. © {new Date().getFullYear()} Capital District Nest. {HOME_CONFIG.AGENT_NAME} is a {HOME_CONFIG.LICENSE_TITLE} with {HOME_CONFIG.BROKERAGE_NAME}. Calculator figures are estimates, not offers of credit.</p>
        </div>
      </footer>
    </div>
  );
}
