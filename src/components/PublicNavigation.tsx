import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Menu, X } from 'lucide-react';
import './publicNavigation.css';

/** Kept for callers that still pass town data; the slim bar no longer loads or lists towns. */
interface NavigationProps { settings?: ReactNode; towns?: unknown; townsLoading?: boolean; townsError?: boolean; }

/** Homepage sections are addressed as /#id so every link works from any public page. */
export const PUBLIC_NAV_LINKS = [
  { label: 'Towns', to: '/home-search#towns' },
  { label: 'Local Businesses', to: '/local' },
  { label: 'Analyze', to: '/home-search#analyze' },
  { label: 'Multi-Family', to: '/home-search#multifamily' },
  { label: 'Homes', to: '/homes' },
  { label: 'Selling', to: '/home-search#selling' },
  { label: 'Contact', to: '/home-search#contact' },
] as const;
export const PUBLIC_NAV_CTA = { label: 'Get Started', to: '/home-search#analyze' } as const;

export default function PublicNavigation({ settings }: NavigationProps) {
  const { pathname, hash } = useLocation();
  const [mobile, setMobile] = useState(false);
  useEffect(() => { setMobile(false); }, [pathname, hash]);
  const current = (to: string) => ((to === '/homes' && /^\/homes(?:\/|$)/.test(pathname)) || (to === '/local' && pathname === '/local') ? 'page' as const : undefined);
  const close = () => setMobile(false);
  return (
    <header className="nest-public-nav">
      <div className="nest-nav-bar">
        <Link to="/" className="nest-nav-brand">Capital District Nest</Link>
        <nav className="nest-nav-desktop" aria-label="Main navigation">
          {PUBLIC_NAV_LINKS.map(link => <Link key={link.label} to={link.to} aria-current={current(link.to)}>{link.label}</Link>)}
        </nav>
        <div className="nest-nav-tools">
          {settings}
          <Link to={PUBLIC_NAV_CTA.to} className="nest-nav-cta">{PUBLIC_NAV_CTA.label}</Link>
          <Dialog.Root open={mobile} onOpenChange={setMobile}>
            <Dialog.Trigger asChild>
              <button type="button" className="nest-nav-mobile-trigger" aria-label="Open navigation menu"><Menu aria-hidden /></button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="nest-nav-overlay" />
              <Dialog.Content className="nest-nav-mobile-panel" aria-describedby={undefined}>
                <div className="nest-nav-mobile-head">
                  <Dialog.Title>Capital District Nest</Dialog.Title>
                  <Dialog.Close asChild><button type="button" className="nest-nav-mobile-close" aria-label="Close navigation menu"><X aria-hidden /></button></Dialog.Close>
                </div>
                <nav aria-label="Mobile main navigation">
                  {PUBLIC_NAV_LINKS.map(link => <Link key={link.label} to={link.to} aria-current={current(link.to)} onClick={close}>{link.label}</Link>)}
                </nav>
                <Link to={PUBLIC_NAV_CTA.to} className="nest-nav-cta" onClick={close}>{PUBLIC_NAV_CTA.label}</Link>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
