import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicNavigation, { PUBLIC_NAV_LINKS } from './PublicNavigation';

describe('shared public navigation', () => {
  it('places the directory immediately after Towns without changing other destinations', () => {
    expect(PUBLIC_NAV_LINKS).toEqual([
      { label: 'Towns', to: '/home-search#towns' },
      { label: 'Local Businesses', to: '/local' },
      { label: 'Analyze', to: '/home-search#analyze' },
      { label: 'Multi-Family', to: '/home-search#multifamily' },
      { label: 'Homes', to: '/homes' },
      { label: 'Selling', to: '/home-search#selling' },
      { label: 'Contact', to: '/home-search#contact' },
    ]);
  });

  const markup = (path: string) => renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}><PublicNavigation /></MemoryRouter>,
  );

  it('marks the directory current only on /local, including filtered browsing', () => {
    expect(markup('/local?search=Denofio')).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/local"[^>]*>Local Businesses<\/a>/);
    expect(markup('/')).not.toContain('aria-current="page"');
  });

  it('retains the Homes current state on its child routes', () => {
    expect(markup('/homes/search')).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/homes"[^>]*>Homes<\/a>/);
  });
});