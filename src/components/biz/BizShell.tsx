import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { DEFAULT_MARKET, type MarketConfig } from '@/markets/config';
import { useFooterDisclosure } from '@/markets/useMarketData';
import { HOME_CONFIG } from '@/pages/Home';
import '@/styles/biz.css';

export const BIZ_NAV = [
  { label: 'Companies', to: '/companies' },
  { label: 'Insights', to: '/#insights' },
  { label: 'Owner Tools', to: '/owner-tools' },
  { label: 'Founder Stories', to: '/founder-stories' },
] as const;
export const BIZ_CTA = { label: 'Claim your free profile', to: '/claim-business' } as const;

export const NestMark = () => (
  <svg className="bz-mark" viewBox="0 0 40 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M3 9c3 9 9 14 17 14s14-5 17-14" /><path d="M5 6c4 8 8 12 15 12s11-4 15-12" /><path d="M8 4c3 6 6 9 12 9s9-3 12-9" />
    <path d="M2 12c6 3 12 4 18 4s12-1 18-4" /><path d="M6 17c4 5 8 8 14 8s10-3 14-8" />
  </svg>
);

interface Props { children: ReactNode; market?: MarketConfig; }

export default function BizShell({ children, market = DEFAULT_MARKET }: Props) {
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);
  const { data: disclosure } = useFooterDisclosure(market.regionSlug);
  useEffect(() => { setOpen(false); }, [pathname, hash]);
  const current = (to: string) => (!to.includes('#') && (pathname === to || pathname.startsWith(`${to}/`)) ? 'page' as const : undefined);

  return (
    <div className="bz">
      <a className="bz-skip" href="#bz-main">Skip to content</a>
      <header className="bz-header">
        <div className="bz-header-in">
          <Link to="/" className="bz-brand"><NestMark /><span>{market.brand.siteName}</span></Link>
          <nav className="bz-nav" aria-label="Main navigation">
            {BIZ_NAV.map(l => <Link key={l.to} to={l.to} aria-current={current(l.to)}>{l.label}</Link>)}
          </nav>
          <Link to={BIZ_CTA.to} className="bz-pill bz-header-cta">{BIZ_CTA.label}</Link>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild><button type="button" className="bz-menu-btn" aria-label="Open navigation menu"><Menu aria-hidden /></button></Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="bz-menu-overlay" />
              <Dialog.Content className="bz-menu" aria-describedby={undefined}>
                <div className="bz-menu-head">
                  <Dialog.Title>{market.brand.siteName}</Dialog.Title>
                  <Dialog.Close asChild><button type="button" className="bz-menu-btn bz-menu-close" aria-label="Close navigation menu"><X aria-hidden /></button></Dialog.Close>
                </div>
                <nav aria-label="Mobile main navigation">
                  {BIZ_NAV.map(l => <Link key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</Link>)}
                  <Link to="/advisory-desk" onClick={() => setOpen(false)}>Private Advisory Desk</Link>
                </nav>
                <Link to={BIZ_CTA.to} className="bz-pill" onClick={() => setOpen(false)}>{BIZ_CTA.label}</Link>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </header>

      <main id="bz-main" tabIndex={-1}>{children}</main>

      <footer className="bz-footer">
        <div className="bz-footer-row">
          <p>© {new Date().getFullYear()} {market.brand.legalName}</p>
          {market.footerLinks.map(l => <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} <ArrowUpRight aria-hidden /><span className="bz-sr"> (opens in a new tab)</span></a>)}
          {market.features.advisoryDesk && <Link to="/advisory-desk" className="bz-footer-desk">Private Advisory Desk · Speak privately <ArrowUpRight aria-hidden /></Link>}
        </div>
        <nav className="bz-footer-legal" aria-label="Site and legal links">
          <Link to="/privacy">Privacy</Link>
          <Link to="/local">Capital District directory</Link>
          <Link to="/home-search">Home search</Link>
          <Link to="/homes">Homes &amp; listings</Link>
          <a href={HOME_CONFIG.FAIR_HOUSING_URL} target="_blank" rel="noopener noreferrer">New York State Fair Housing Notice</a>
          <a href={HOME_CONFIG.SOP_URL} target="_blank" rel="noopener noreferrer">{HOME_CONFIG.SOP_IS_INDEX ? 'NY Standard Operating Procedures index' : 'NY Standard Operating Procedures'}</a>
          <a href={HOME_CONFIG.BROKERAGE_URL} target="_blank" rel="noopener noreferrer">Real estate brokerage: {HOME_CONFIG.BROKERAGE_NAME}</a>
        </nav>
        {disclosure?.body && <p className="bz-footer-note">{disclosure.body}</p>}
        <p className="bz-footer-note">Business profiles, owner tools and founder stories are not real estate services. Photography on these pages is illustrative unless credited to a named business.</p>
      </footer>
    </div>
  );
}

/** Institutional contact band used in place of any personal message button. */
export const AdvisoryCta = ({ line = 'Media, technology and owner-tool questions, handled in confidence.' }: { line?: string }) => (
  <section className="bz-desk-band" aria-labelledby="bz-desk-band-h">
    <div className="bz-wrap bz-desk-band-in">
      <div><h2 id="bz-desk-band-h">Private Advisory Desk</h2><p>{line}</p></div>
      <Link to="/advisory-desk" className="bz-pill bz-pill-light">Speak privately <ArrowUpRight aria-hidden /></Link>
    </div>
  </section>
);

export const PageIntro = ({ eyebrow, title, lede, children }: { eyebrow: string; title: string; lede?: string; children?: ReactNode }) => (
  <section className="bz-intro"><div className="bz-wrap">
    <p className="bz-eyebrow">{eyebrow}</p><h1>{title}</h1>{lede && <p className="bz-lede">{lede}</p>}{children}
  </div></section>
);
