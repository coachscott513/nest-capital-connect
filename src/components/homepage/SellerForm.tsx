import { useId, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';

export const SELL_TIMELINES = ['1–3 months', '3–6 months', '6–12 months', 'Just curious'] as const;

const schema = z.object({
  address: z.string().trim().min(1, 'Enter the property address.').max(100, 'Keep the address under 100 characters.'),
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Keep your name under 100 characters.'),
  email: z.string().trim().email('Enter a valid email address.').max(255, 'Keep your email under 255 characters.'),
  phone: z.string().trim().min(7, 'Enter a phone number.').max(20, 'Keep the phone number under 20 characters.')
    .regex(/^[0-9+\-\s()]+$/, 'Use digits, spaces, parentheses, + or - only.'),
  timeline: z.enum(SELL_TIMELINES, { errorMap: () => ({ message: 'Choose a timeline.' }) }),
});

type Fields = Record<'address' | 'name' | 'email' | 'phone' | 'timeline', string>;
const EMPTY: Fields = { address: '', name: '', email: '', phone: '', timeline: '' };

/** Payload accepted by the existing `submit-contact-form` function (stored in `leads`). */
export function sellerLeadPayload(fields: z.infer<typeof schema>) {
  return {
    name: fields.name,
    email: fields.email,
    phone: fields.phone,
    type: 'seller',
    location: fields.address,
    message: `Homepage seller request.\nProperty address: ${fields.address}\nTimeline to sell: ${fields.timeline}`,
  };
}

interface SellerFormProps { agentName: string; phoneDisplay: string; phoneHref: string; }

export default function SellerForm({ agentName, phoneDisplay, phoneHref }: SellerFormProps) {
  const uid = useId();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Fields>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [failure, setFailure] = useState('');
  const update = (key: keyof Fields, value: string) => { setFields(prev => ({ ...prev, [key]: value })); if (status === 'sent') setStatus('idle'); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === 'sending') return;
    const parsed = schema.safeParse(fields);
    if (!parsed.success) {
      const next: Partial<Fields> = {};
      for (const issue of parsed.error.issues) { const key = issue.path[0] as keyof Fields; if (!next[key]) next[key] = issue.message; }
      setErrors(next);
      setStatus('idle');
      const first = (Object.keys(EMPTY) as (keyof Fields)[]).find(key => next[key]);
      if (first) document.getElementById(`${uid}-${first}`)?.focus();
      return;
    }
    setErrors({});
    setStatus('sending');
    try {
      const { data, error } = await supabase.functions.invoke('submit-contact-form', { body: sellerLeadPayload(parsed.data) });
      if (error) {
        let message = '';
        try { message = (await (error as { context?: Response }).context?.json())?.error ?? ''; } catch { /* Non-JSON error body. */ }
        throw new Error(message);
      }
      if (!data?.success) throw new Error(data?.error || '');
      setFields(EMPTY);
      setStatus('sent');
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      setFailure(/too many requests/i.test(detail) ? 'Too many requests just now. Please wait a minute and try again.' : 'Your request was not sent.');
      setStatus('failed'); // Typed inputs stay in place for a retry.
    }
  };

  const text = (key: Exclude<keyof Fields, 'timeline'>, label: string, type: string, autoComplete: string) => {
    const id = `${uid}-${key}`;
    return (
      <div className="hp-field">
        <label htmlFor={id}>{label}</label>
        <div className="hp-input" data-invalid={errors[key] ? 'true' : undefined}>
          <input id={id} name={key} type={type} autoComplete={autoComplete} required value={fields[key]} maxLength={key === 'email' ? 255 : key === 'phone' ? 20 : 100}
            onChange={event => update(key, event.target.value)} aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `${id}-error` : undefined}/>
        </div>
        {errors[key] && <p className="hp-error" id={`${id}-error`}>{errors[key]}</p>}
      </div>
    );
  };

  return (
    <form className="hp-seller-form" noValidate onSubmit={submit} aria-label="Seller request">
      {text('address', 'Property Address', 'text', 'street-address')}
      {text('name', 'Name', 'text', 'name')}
      {text('email', 'Email', 'email', 'email')}
      {text('phone', 'Phone', 'tel', 'tel')}
      <div className="hp-field">
        <label htmlFor={`${uid}-timeline`}>Timeline to Sell</label>
        <div className="hp-input" data-invalid={errors.timeline ? 'true' : undefined}>
          <select id={`${uid}-timeline`} name="timeline" required value={fields.timeline} onChange={event => update('timeline', event.target.value)}
            aria-invalid={errors.timeline ? true : undefined} aria-describedby={errors.timeline ? `${uid}-timeline-error` : undefined}>
            <option value="" disabled>Select a timeline</option>
            {SELL_TIMELINES.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
        </div>
        {errors.timeline && <p className="hp-error" id={`${uid}-timeline-error`}>{errors.timeline}</p>}
      </div>
      <button type="submit" className="hp-btn hp-btn-solid" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Request a Conversation'}</button>
      <p className="hp-hint">Your details are used only to answer this request. This does not sign you up for marketing.</p>
      {status === 'sent' && <p className="hp-form-status" role="status">Thank you — your request was received. {agentName} will follow up.</p>}
      {status === 'failed' && <p className="hp-form-status hp-form-failed" role="alert">{failure} Your entries are still here — try again, or call <a href={phoneHref}>{phoneDisplay}</a>.</p>}
    </form>
  );
}
