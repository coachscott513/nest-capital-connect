import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import { EditionWaitlistForm } from './EditionWaitlist';
import { DEFAULT_MARKET, WAITLIST_CONSENT_VERSION } from '@/markets/config';

const upcoming = DEFAULT_MARKET.editions.filter(e => e.status === 'upcoming');
const show = (city = '') => render(<MemoryRouter><EditionWaitlistForm regionSlug="capital-district" editions={upcoming} city={city} /></MemoryRouter>);
const fill = (email: string, consent = true) => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  if (consent) fireEvent.click(screen.getByRole('checkbox'));
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Join the waitlist|Try again/ }));

describe('editorial waitlist form', () => {
  beforeEach(() => rpc.mockReset());

  it('offers exactly the four upcoming cities; Bethlehem is live and absent', () => {
    show();
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Choose an upcoming city', 'Albany', 'Schenectady', 'Troy', 'Saratoga Springs']);
  });

  it('starts with consent unchecked and refuses to send without it', () => {
    show('troy');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fill('owner@example.test', false);
    submit();
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Tick the box');
  });

  it('prefills the chosen city and names it in the consent line', () => {
    show('saratoga-springs');
    expect(screen.getByLabelText('City')).toHaveValue('saratoga-springs');
    expect(screen.getByText('Email me once when the Saratoga Springs editorial edition launches.')).toBeInTheDocument();
  });

  it('shows the confirmation only after the server accepts, and sends nothing but city, email and consent', async () => {
    rpc.mockResolvedValue({ data: { ok: true, city: 'Albany' }, error: null });
    show('albany');
    fill(' Owner@Example.test ');
    expect(screen.queryByText(/You’re on the/)).toBeNull();
    submit();
    await screen.findByText('You’re on the Albany waitlist. We’ll email you when the editorial edition opens.');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('join_edition_waitlist', { _payload: { region_slug: 'capital-district', municipality_slug: 'albany', email: 'Owner@Example.test', consent: true, consent_version: WAITLIST_CONSENT_VERSION } });
  });

  it('keeps what was typed and offers a retry when the server fails', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'network' } }).mockResolvedValueOnce({ data: { ok: true, city: 'Troy' }, error: null });
    show('troy');
    fill('owner@example.test');
    submit();
    await screen.findByText(/could not be saved/);
    expect(screen.getByLabelText('Email')).toHaveValue('owner@example.test');
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.queryByText(/You’re on the/)).toBeNull();
    submit();
    await screen.findByText(/You’re on the Troy waitlist/);
  });

  it('explains a closed edition without claiming success', async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: 'edition_unavailable' }, error: null });
    show('albany');
    fill('owner@example.test');
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('not taking launch alerts'));
    expect(screen.queryByText(/You’re on the/)).toBeNull();
  });

  it('shows no form when collection is switched off', () => {
    render(<MemoryRouter><EditionWaitlistForm regionSlug="capital-district" editions={upcoming} collecting={false} /></MemoryRouter>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('paused');
  });
});
