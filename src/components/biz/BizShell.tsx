import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { DEFAULT_MARKET, type MarketConfig } from '@/markets/config';
import { useFooterDisclosure } from '@/markets/useMarketData';
import { HOME_CONFIG } from '@/pages/Home';
import { BIZ_CTA, bizNavGroups } from './bizNav';
import { CATEGORY_ART, type CategoryArt } from '@/lib/categoryArt';
import bakery from '@/assets/biz/bakery-worktable-1200.webp.asset.json';
import '@/styles/biz.css';

export { BIZ_CTA };

export const NestMark = () => (
  <svg className="bz-mark" viewBox="0 0 40 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M3 9c3 9 9 14 17 14s14-5 17-14" /><path d="M5 6c4 8 8 12 15 12s11-4 15-12" /><path d="M8 4c3 6 6 9 12 9s9-3 12-9" />
    <path d="M2 12c6 3 12 4 18 4s12-1 18-4" /><path d="M6 17c4 5 8 8 14 8s10-3 14-8" />
  </svg>
);

interface Props { children: ReactNode; market?: MarketConfig; }

export default function BizShell({ children, market = DEFAULT_MARKET }: Props) {
  const { pathname, search, hash } = useLocation();
  const groups = bizNavGroups(market);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const hoverTimer = useRef<number>();
  const { data: disclosure } = useFooterDisclosure(market.regionSlug);

  // Any navigation, including a query or section change on the same page, closes both menus.
  useEffect(() => { setMobileOpen(false); setOpenId(null); }, [pathname, search, hash]);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpenId(null);
      headerRef.current?.querySelector<HTMLButtonElement>(`[data-nav-trigger="${openId}"]`)?.focus();
    };
    const onDown = (e: PointerEvent) => { if (!headerRef.current?.contains(e.target as Node)) setOpenId(null); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [openId]);

  const canHover = () => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
  const hoverOpen = (id: string) => { if (!canHover()) return; window.clearTimeout(hoverTimer.current); hoverTimer.current = window.setTimeout(() => setOpenId(id), openId ? 0 : 90); };
  const hoverClose = () => { if (!canHover()) return; window.clearTimeout(hoverTimer.current); hoverTimer.current = window.setTimeout(() => setOpenId(null), 180); };
  const groupPath = (to: string) => to.split(/[?#]/)[0];
  const isCurrent = (id: string) => {
    const g = groups.find(x => x.id === id)!;
    return [g.primary, ...g.sections.flatMap(x => x.links)].map(l => groupPath(l.to)).some(p => p !== '/' && (pathname === p || pathname.startsWith(`${p}/`)));
  };
  const active = groups.find(g => g.id === openId);

  return (
    <div className="bz">
      <a className="bz-skip" href="#bz-main">Skip to content</a>
      <header className="bz-header" ref={headerRef} onMouseLeave={hoverClose} onMouseEnter={() => window.clearTimeout(hoverTimer.current)}
        onBlur={e => { if (openId && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpenId(null); }}>
        <div className="bz-header-in">
          <Link to="/" className="bz-brand" onMouseEnter={hoverClose}><NestMark /><span>{market.brand.siteName}</span></Link>
          <nav className="bz-nav" aria-label="Main navigation">
            <ul>
              {groups.map(g => (
                <li key={g.id}>
                  <button type="button" className="bz-nav-trigger" data-nav-trigger={g.id} data-current={isCurrent(g.id) || undefined}
                    aria-expanded={openId === g.id} aria-controls={`bz-panel-${g.id}`}
                    onClick={() => { window.clearTimeout(hoverTimer.current); setOpenId(openId === g.id ? null : g.id); }} onMouseEnter={() => hoverOpen(g.id)}>
                    {g.label}<ChevronDown aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <Link to={BIZ_CTA.to} className="bz-pill bz-pill-sm bz-header-cta" onMouseEnter={hoverClose}>{BIZ_CTA.label}</Link>
          <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
            <Dialog.Trigger asChild><button type="button" className="bz-menu-btn" aria-label="Open navigation menu"><Menu aria-hidden /></button></Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Content className="bz bz-menu" aria-describedby={undefined}>
                <div className="bz-menu-head">
                  <Dialog.Title asChild><p className="bz-brand"><NestMark /><span>{market.brand.siteName}</span></p></Dialog.Title>
                  <Dialog.Close asChild><button type="button" className="bz-menu-btn bz-menu-close" aria-label="Close navigation menu"><X aria-hidden /></button></Dialog.Close>
                </div>
                <nav className="bz-menu-body" aria-label="Mobile main navigation">
                  {groups.map(g => (
                    <section key={g.id} aria-labelledby={`bz-m-${g.id}`}>
                      <h2 id={`bz-m-${g.id}`}>{g.label}</h2>
                      <ul>
                        <li><Link to={g.primary.to} className="bz-menu-primary" onClick={() => setMobileOpen(false)}>{g.primary.label}<ArrowRight aria-hidden /></Link></li>
                        {g.sections.flatMap(s => s.links).map(l => <li key={l.to + l.label}><Link to={l.to} onClick={() => setMobileOpen(false)}>{l.label}</Link></li>)}
                      </ul>
                    </section>
                  ))}
                  {market.features.advisoryDesk && <section aria-labelledby="bz-m-desk"><h2 id="bz-m-desk">Contact</h2><ul><li><Link to="/advisory-desk" onClick={() => setMobileOpen(false)}>Private Advisory Desk</Link></li></ul></section>}
                </nav>
                <div className="bz-menu-foot"><Link to={BIZ_CTA.to} className="bz-pill" onClick={() => setMobileOpen(false)}>{BIZ_CTA.label}</Link></div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
        {groups.map(g => (
          <div key={g.id} id={`bz-panel-${g.id}`} className="bz-panel-nav" hidden={openId !== g.id} role="region" aria-label={`${g.label} menu`}>
            <div className="bz-panel-nav-in">
              <div className="bz-panel-lead">
                <p className="bz-eyebrow">{g.label}</p>
                <Link to={g.primary.to} className="bz-panel-primary" onClick={() => setOpenId(null)}>{g.primary.label}<ArrowRight aria-hidden /></Link>
                <p>{g.primary.note}</p>
              </div>
              {g.sections.map(s => (
                <div key={s.heading} className="bz-panel-col">
                  <h2>{s.heading}</h2>
                  <ul>{s.links.map(l => <li key={l.to + l.label}><Link to={l.to} onClick={() => setOpenId(null)}><span>{l.label}</span>{l.note && <small>{l.note}</small>}</Link></li>)}</ul>
                </div>
              ))}
              {market.features.advisoryDesk && (
                <div className="bz-panel-aside">
                  <h2>Private Advisory Desk</h2>
                  <p>Media, technology and planning-tool questions, handled in confidence.</p>
                  <Link to="/advisory-desk" onClick={() => setOpenId(null)}>Speak privately <ArrowRight aria-hidden /></Link>
                </div>
              )}
            </div>
          </div>
        ))}
      </header>
      {active && <div className="bz-scrim" aria-hidden="true" />}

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
          <Link to="/companies/towns">Companies by town</Link>
          <Link to="/claim-business">Claim your free profile</Link>
          <a href={HOME_CONFIG.FAIR_HOUSING_URL} target="_blank" rel="noopener noreferrer">New York State Fair Housing Notice</a>
          <a href={HOME_CONFIG.SOP_URL} target="_blank" rel="noopener noreferrer">{HOME_CONFIG.SOP_IS_INDEX ? 'NY Standard Operating Procedures index' : 'NY Standard Operating Procedures'}</a>
          <a href={HOME_CONFIG.BROKERAGE_URL} target="_blank" rel="noopener noreferrer">Real estate brokerage: {HOME_CONFIG.BROKERAGE_NAME}</a>
        </nav>
        {disclosure?.body && <p className="bz-footer-note">{disclosure.body}</p>}
        <p className="bz-footer-note">Business profiles, planning tools and founder stories are not real estate services. Photography on these pages is illustrative unless credited to a named business.</p>
      </footer>
    </div>
  );
}

/** Institutional contact band used in place of any personal message button. */
export const AdvisoryCta = ({ line = 'Media, technology and planning-tool questions, handled in confidence.' }: { line?: string }) => (
  <section className="bz-desk-band" aria-labelledby="bz-desk-band-h">
    <div className="bz-wrap bz-desk-band-in">
      <div><h2 id="bz-desk-band-h">Private Advisory Desk</h2><p>{line}</p></div>
      <Link to="/advisory-desk" className="bz-pill">Speak privately</Link>
    </div>
  </section>
);

/** Contextual photograph for each business page's masthead; all are illustrative local images. */
const MASTHEAD: [RegExp, { src: string; focus: string } | null][] = [
  [/^\/companies\/./, null],
  [/^\/companies/, CATEGORY_ART.mainStreetEvening],
  [/^\/owner-tools/, CATEGORY_ART.meetingRoom],
  [/^\/radar/, CATEGORY_ART.rooftopsAerial],
  [/^\/founder-stories/, { src: bakery.url, focus: '70% 62%' }],
  [/^\/advisory-desk/, CATEGORY_ART.officeWindows],
  [/^\/(claim-business|get-listed)/, CATEGORY_ART.shopWindow],
];

/** Centered page title, then a shallow photo band so the task below stays close to the top. */
export const PageIntro = ({ eyebrow, title, lede, children, art }: { eyebrow: string; title: string; lede?: string; children?: ReactNode; art?: Pick<CategoryArt, 'src' | 'focus'> | null }) => {
  const { pathname } = useLocation();
  const match = MASTHEAD.find(([re]) => re.test(pathname));
  const photo = art === null ? null : art ?? (match ? match[1] : CATEGORY_ART.autumnStreet);
  return (
    <section className="bz-intro">
      <div className="bz-wrap">
        <p className="bz-eyebrow">{eyebrow}</p><h1>{title}</h1>{lede && <p className="bz-lede">{lede}</p>}{children}
      </div>
      {photo && <div className="bz-intro-media" aria-hidden="true"><img src={photo.src} alt="" width={1200} height={675} decoding="async" style={{ objectPosition: photo.focus }} /></div>}
    </section>
  );
};
