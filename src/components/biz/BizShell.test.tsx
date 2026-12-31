import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('@/markets/useMarketData', () => ({ useFooterDisclosure: () => ({ data: null }) }));
vi.mock('@/pages/Home', () => ({ HOME_CONFIG: { FAIR_HOUSING_URL: 'https://example.test/fh', SOP_URL: 'https://example.test/sop', SOP_IS_INDEX: false, BROKERAGE_URL: 'https://example.test/b', BROKERAGE_NAME: 'Test Brokerage' } }));
vi.mock('@/styles/biz.css', () => ({}));

import BizShell from './BizShell';
import { bizNavGroups } from './bizNav';
import { DEFAULT_MARKET } from '@/markets/config';

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}{l.hash}</p>; };
const renderAt = (path = '/companies') => render(
  <MemoryRouter initialEntries={[path]}><Routes><Route path="*" element={<BizShell><Where /></BizShell>} /></Routes></MemoryRouter>,
);
const trigger = (name: string) => screen.getByRole('button', { name });

describe('business navigation', () => {
  it('groups only existing destinations and names the property page plainly', () => {
    const groups = bizNavGroups(DEFAULT_MARKET);
    expect(groups.map(g => g.label)).toEqual(['Companies', 'Insights', 'Owner Tools', 'Founder Stories']);
    const all = groups.flatMap(g => [g.primary, ...g.sections.flatMap(s => s.links)]);
    expect(all.find(l => l.to === '/radar')?.label).toBe('Nearby Property Updates');
    expect(all.map(l => l.to)).toEqual(expect.arrayContaining(['/companies', '/claim-business', '/owner-tools?view=cash-runway', '/owner-tools?view=cost-impact', '/#insights', '/founder-stories', '/founder-stories/share', '/companies?area=delmar', '/companies/albany', '/local']));
    // No residential promotion in the business navigation, and one exact label for the free claim.
    expect(all.map(l => l.to).join(' ')).not.toMatch(/home-search|\/homes|rentals|listings/);
    expect(all.filter(l => l.to === '/claim-business').map(l => l.label)).toEqual(['Claim your free profile']);
    expect(all.map(l => `${l.label} ${l.note || ''}`).join(' ')).not.toMatch(/radar|3-Mile|Room to grow|benchmark/i);
  });

  it('opens one full-width panel per trigger and reports it with aria-expanded', () => {
    renderAt();
    const planning = trigger('Owner Tools');
    expect(planning).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(planning);
    expect(planning).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(planning.getAttribute('aria-controls')!)!;
    expect(panel).not.toHaveAttribute('hidden');
    expect(within(panel).getByRole('link', { name: /Cost impact/ })).toHaveAttribute('href', '/owner-tools?view=cost-impact');
    fireEvent.click(trigger('Companies'));
    expect(planning).toHaveAttribute('aria-expanded', 'false');
    expect(trigger('Companies')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(trigger('Companies'));
    expect(trigger('Companies')).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape and returns focus to the trigger', () => {
    renderAt();
    const t = trigger('Insights');
    fireEvent.click(t);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(t).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(t);
  });

  it('closes on an outside press', () => {
    renderAt();
    const t = trigger('Founder Stories');
    fireEvent.click(t);
    fireEvent.pointerDown(screen.getByTestId('where'));
    expect(t).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes after following a link, including one that only changes the query', () => {
    renderAt('/owner-tools');
    const t = trigger('Owner Tools');
    fireEvent.click(t);
    fireEvent.click(within(document.getElementById(t.getAttribute('aria-controls')!)!).getByRole('link', { name: /Cost impact/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/owner-tools?view=cost-impact');
    expect(t).toHaveAttribute('aria-expanded', 'false');
  });
});
