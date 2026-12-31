import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { WAITLIST_CONSENT_VERSION, type Edition } from '@/markets/config';

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
type Errors = { city?: string; email?: string; consent?: string; form?: string };
/** Server codes in plain words. Nothing here reveals whether an address was already on a list. */
const SERVER_MESSAGE: Record<string, Errors> = {
  invalid_email: { email: 'Enter a valid email address.' },
  consent_required: { consent: 'Tick the box to get the launch alert.' },
  edition_unavailable: { city: 'That edition is not taking launch alerts. Choose another city.' },
  closed: { form: 'The waitlist is paused right now. Free profiles are still available today.' },
  busy: { form: 'Too many requests just now. Your details are still here — try again in a few minutes.' },
};

interface FormProps { regionSlug: string; editions: Edition[]; city?: string; collecting?: boolean; autoFocus?: boolean; onDone?: () => void }

/**
 * Editorial launch alert: one upcoming city and an email, nothing else. It never starts a claim or a referral,
 * and the success line appears only after the server accepts the signup (a repeat signup looks the same).
 * The email address stays out of URLs, analytics and logs.
 */
export function EditionWaitlistForm({ regionSlug, editions, city: preset = '', collecting = true, autoFocus, onDone }: FormProps) {
  const id = useId();
  const [city, setCity] = useState(preset);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => { setCity(preset); }, [preset]);
  useEffect(() => { if (autoFocus) first.current?.focus(); }, [autoFocus]);
  const chosen = editions.find(e => e.slug === city);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!chosen) next.city = 'Choose a city.';
    if (!EMAIL.test(email.trim()) || email.trim().length > 254) next.email = 'Enter a valid email address.';
    if (!consent) next.consent = 'Tick the box to get the launch alert.';
    setErrors(next);
    if (Object.keys(next).length) {
      const field = next.city ? `${id}-city` : next.email ? `${id}-email` : `${id}-consent`;
      document.getElementById(field)?.focus();
      return;
    }
    setPending(true);
    try {
      const { data, error } = await supabase.rpc('join_edition_waitlist', {
        _payload: { region_slug: regionSlug, municipality_slug: chosen!.slug, email: email.trim(), consent: true, consent_version: WAITLIST_CONSENT_VERSION },
      });
      const result = data as { ok?: boolean; code?: string; city?: string } | null;
      if (error || !result) { setErrors({ form: 'Your signup could not be saved. Your details are still here — try again.' }); return; }
      if (!result.ok) { setErrors(SERVER_MESSAGE[result.code || ''] || { form: 'Your signup could not be saved. Your details are still here — try again.' }); return; }
      setJoined(result.city || chosen!.name);
      onDone?.();
    } catch {
      setErrors({ form: 'Your signup could not be saved. Your details are still here — try again.' });
    } finally {
      setPending(false);
    }
  };

  if (joined) {
    return <p className="bz-wait-done" role="status" tabIndex={-1} ref={el => el?.focus()}>You’re on the {joined} waitlist. We’ll email you when the editorial edition opens.</p>;
  }
  if (!collecting) {
    return <p className="bz-notice" role="status">The waitlist is paused right now. Free profiles are still available across the Capital Region today.</p>;
  }
  if (!editions.length) {
    return <p className="bz-notice" role="status">Every announced edition is open. Browse companies from the directory.</p>;
  }
  return (
    <form className="bz-form bz-wait-form" onSubmit={submit} noValidate>
      <div className="bz-field">
        <label htmlFor={`${id}-city`}>City</label>
        <select ref={first} id={`${id}-city`} className="bz-input" value={city} onChange={e => { setCity(e.target.value); setErrors(p => ({ ...p, city: undefined })); }}
          aria-invalid={!!errors.city} aria-describedby={errors.city ? `${id}-city-err` : undefined} required>
          <option value="">Choose an upcoming city</option>
          {editions.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
        </select>
        {errors.city && <p id={`${id}-city-err`} className="bz-error" role="alert">{errors.city}</p>}
      </div>
      <div className="bz-field">
        <label htmlFor={`${id}-email`}>Email</label>
        <input id={`${id}-email`} className="bz-input" type="email" inputMode="email" autoComplete="email" maxLength={254} value={email}
          onChange={e => { setEmail(e.target.value); setErrors(p => ({ ...p, email: undefined })); }}
          aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}-email-err` : undefined} required />
        {errors.email && <p id={`${id}-email-err`} className="bz-error" role="alert">{errors.email}</p>}
      </div>
      <div>
        <label className="bz-check">
          <input id={`${id}-consent`} type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setErrors(p => ({ ...p, consent: undefined })); }}
            aria-invalid={!!errors.consent} aria-describedby={errors.consent ? `${id}-consent-err` : undefined} />
          <span>{chosen ? `Email me once when the ${chosen.name} editorial edition launches.` : 'Email me once when my city’s editorial edition launches.'}</span>
        </label>
        {errors.consent && <p id={`${id}-consent-err`} className="bz-error" role="alert">{errors.consent}</p>}
      </div>
      <p className="bz-hint">Used for this one launch email only. It does not claim a profile or share your details. <Link to="/privacy" className="bz-inline-link">Privacy</Link></p>
      {errors.form && <p className="bz-error" role="alert">{errors.form}</p>}
      <button type="submit" className="bz-pill" disabled={pending} style={{ justifySelf: 'start' }}>{pending ? 'Joining…' : errors.form ? 'Try again' : 'Join the waitlist'}</button>
    </form>
  );
}

interface DialogProps extends Omit<FormProps, 'autoFocus'> { open: boolean; onOpenChange: (open: boolean) => void; returnFocus?: HTMLElement | null }

/** The same form in a dialog: centred on wide screens, a bottom sheet on phones. Escape closes it and focus returns to the opener. */
export default function EditionWaitlistDialog({ open, onOpenChange, returnFocus, ...form }: DialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="bz-wait-overlay" />
        <Dialog.Content className="bz bz-wait" onCloseAutoFocus={e => { if (returnFocus) { e.preventDefault(); returnFocus.focus(); } }}>
          <div className="bz-wait-head">
            <Dialog.Title className="bz-wait-title">Get a launch alert.</Dialog.Title>
            <Dialog.Close asChild><button type="button" className="bz-menu-btn bz-wait-close" aria-label="Close"><X aria-hidden /></button></Dialog.Close>
          </div>
          <Dialog.Description className="bz-wait-sub">Editorial city spotlights are on the way. Free company profiles are available today and need no signup.</Dialog.Description>
          <EditionWaitlistForm {...form} autoFocus />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
