import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_MARKET, marketDirectoryFilter } from '@/markets/config';
import { businessDirectoryQuery, escapeIlike } from '@/hooks/usePaginatedBusinesses';
import { classifyClaimMatches, blocksNewListing } from '@/lib/claimMatching';
import SEOHead from '@/components/SEOHead';
import BizShell, { PageIntro } from '@/components/biz/BizShell';

interface Candidate { id: string; name: string; slug: string; address: string | null; city: string | null; is_claimed: boolean; }
const columns = 'id,name,slug,address,city,is_claimed';
const labels = { same_business: 'This business', other_location: 'Same name, another location', shared_address: 'Another business at this address', similar_name: 'Similar name' };

export default function FreeClaim() {
  const market = DEFAULT_MARKET;
  const [params] = useSearchParams();
  const slug = params.get('slug') || '';
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [street, setStreet] = useState('');
  const [lookup, setLookup] = useState<{ name: string; street: string } | null>(null);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [newBusiness, setNewBusiness] = useState(false);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(false);
  const key = useRef(crypto.randomUUID());
  const [form, setForm] = useState({ city: '', category: '', website: '', location_note: '', contact_name: '', contact_email: '', contact_phone: '', role_at_business: '', authority_statement: '' });
  const [attest, setAttest] = useState(false);
  const [message, setMessage] = useState('');
  const put = (field: keyof typeof form, value: string) => { setForm(prev => ({ ...prev, [field]: value })); setReview(false); };

  const prefill = useQuery({
    queryKey: ['claim-prefill', slug], enabled: !!slug,
    queryFn: async () => {
      const { data, error } = await supabase.from('businesses').select(columns).eq('is_active', true).eq('slug', slug).maybeSingle();
      if (error) throw error;
      return data as Candidate | null;
    },
  });
  useEffect(() => {
    if (prefill.data) { setSelected(prefill.data); setName(prefill.data.name); setStreet(prefill.data.address || ''); setForm(f => ({ ...f, city: prefill.data!.city || '' })); }
  }, [prefill.data]);

  const found = useQuery({
    queryKey: ['claim-lookup', market.regionSlug, market.marketId, lookup], enabled: !!lookup,
    queryFn: async () => {
      const n = escapeIlike(lookup!.name), a = escapeIlike(lookup!.street);
      // Name/street lookup deliberately uses literal fragments, not category synonyms.
      const terms = n.split(/\s+/).filter(t => t.length > 2).slice(0, 3);
      const clauses = [n && `name.ilike.%${n}%`, ...terms.map(t => `name.ilike.%${t}%`), a && `address.ilike.%${a}%`].filter(Boolean);
      const { data, error, count } = await businessDirectoryQuery(marketDirectoryFilter(market), columns, true, market.regionSlug, true).or(clauses.join(',')).range(0, 39);
      if (error) throw error;
      return { rows: (data ?? []) as unknown as Candidate[], total: count ?? 0 };
    },
  });
  const matches = lookup && found.data ? classifyClaimMatches({ name: lookup.name, street: lookup.street }, found.data.rows) : [];
  const blocked = lookup ? blocksNewListing(matches, lookup.street) : false;

  const payload = () => ({ ...form, business_name: selected?.name || name.trim(), street_address: selected?.address || street.trim(),
    region_slug: market.regionSlug, submarket_slug: params.get('town') || market.marketId,
    business_id: selected?.id || null, request_type: selected ? (selected.is_claimed ? 'access' : 'claim') : 'new',
    attested_authority: attest, submission_key: key.current });
  const submit = useMutation({
    mutationFn: async (dryRun: boolean) => {
      const { data, error } = await supabase.rpc('submit_business_claim', { _payload: payload(), _dry_run: dryRun });
      if (error) throw new Error('Your request could not be saved. Please try again.');
      const result = data as { ok?: boolean; code?: string; errors?: Record<string, string> };
      if (!result?.ok) throw new Error(result?.code === 'duplicate_business' ? 'This business is already listed at this address. Choose its existing profile instead.' : Object.values(result?.errors || {}).join(' ') || 'Please check your details.');
      return result;
    },
    onSuccess: (_data, dryRun) => { setMessage(''); if (dryRun) setReview(true); else setDone(true); },
    onError: e => setMessage(e.message),
  });

  const choose = (b: Candidate) => { setSelected(b); setNewBusiness(false); setName(b.name); setStreet(b.address || ''); setForm(f => ({ ...f, city: b.city || '' })); setMessage(''); };
  const look = (e: FormEvent) => { e.preventDefault(); if (name.trim().length < 2 && street.trim().length < 2) return; setLookup({ name: name.trim(), street: street.trim() }); setSelected(null); setNewBusiness(false); setReview(false); setMessage(''); };
  const claimLabel = selected?.is_claimed ? 'Request access' : selected ? 'Claim this profile' : 'Add a new business free';

  return (
    <BizShell market={market}>
      <SEOHead title={`Find your ${market.name} business — Claim a Free Profile | ${market.brand.siteName}`} description="Find your business by name or street, request access, or add a new business free. All requests are reviewed for authority; ownership is never granted automatically." canonical="https://www.capitaldistrictnest.com/claim-business" />
      <PageIntro eyebrow="Free business profiles" title={`Find your ${market.name} business`} lede="Claim the right location, request access to a managed record, or add a missing business. Profiles are free. We confirm your connection to the business before any access changes." />
      <section className="bz-section" style={{ paddingTop: 12 }}><div className="bz-wrap">
        {done ? (
          <div className="bz-panel" style={{ maxWidth: 680 }} role="status">
            <h2>Your request is saved for review.</h2><p style={{ marginTop: 14 }}>A reviewer will confirm your connection to the business before any profile access changes. Nothing has been published or changed yet, and no email has been sent.</p>
            <Link to="/companies" className="bz-pill" style={{ marginTop: 24 }}>Back to companies</Link>
          </div>
        ) : <>
          {!selected && !newBusiness && <form className="bz-form bz-panel" onSubmit={look}>
            <div className="bz-field"><label htmlFor="claim-find-name">Business name</label><input id="claim-find-name" className="bz-input" value={name} onChange={e => setName(e.target.value)} maxLength={200} autoComplete="organization" placeholder="Business name" /></div>
            <div className="bz-field"><label htmlFor="claim-find-street">Street address <span className="bz-hint">(helps distinguish branches)</span></label><input id="claim-find-street" className="bz-input" value={street} onChange={e => setStreet(e.target.value)} maxLength={200} autoComplete="street-address" placeholder="Street number and name" /></div>
            <button className="bz-pill" type="submit" style={{ justifySelf: 'start' }} disabled={name.trim().length < 2 && street.trim().length < 2}>Find business</button>
          </form>}
          {prefill.isLoading && <p className="bz-status" role="status">Finding the profile…</p>}
          {slug && prefill.data === null && <p className="bz-notice">That profile is not available. Search below for the correct business.</p>}
          {prefill.isError && <p className="bz-error" role="alert">The requested profile could not be loaded. You can still search by name.</p>}
          {found.isFetching && <p className="bz-status" role="status" style={{ marginTop: 20 }}>Looking for matching names and addresses…</p>}
          {found.isError && <p className="bz-error" role="alert">The lookup could not be loaded. <button type="button" onClick={() => found.refetch()}>Try again</button></p>}
          {lookup && found.data && !selected && !newBusiness && <div style={{ maxWidth: 850, marginTop: 28 }}>
            <h2>{found.data.rows.length ? 'Choose the right business and location' : 'No matching business found'}</h2>
            <p className="bz-status" style={{ marginTop: 10 }}>Check the street address carefully. Businesses at one address may be unrelated; branches may share a name.</p>
            {found.data.total > 40 && <p className="bz-notice">More than 40 records match. Add the street number or a more specific name to narrow this lookup.</p>}
            <ul style={{ marginTop: 18 }}>
              {found.data.rows.map(b => {
                const m = matches.find(x => x.record.id === b.id);
                return <li key={b.id} className="bz-company" style={{ gridTemplateColumns: '1fr auto' }}>
                  <h3>{b.name}</h3><p>{[b.address, b.city].filter(Boolean).join(', ')}</p>{m && <p className="bz-hint">{labels[m.kind]}</p>}
                  <button type="button" className="bz-pill bz-pill-line" onClick={() => choose(b)} style={{ gridColumn: 2, gridRow: '1 / span 3' }}>{b.is_claimed ? 'Request access' : 'Claim this profile'}</button>
                </li>;
              })}
            </ul>
            {blocked ? <p className="bz-notice">This business is already listed at this address. Please choose the existing profile above.</p>
              : <button type="button" className="bz-pill" style={{ marginTop: 24 }} onClick={() => { setNewBusiness(true); setSelected(null); }}>Add a new business free</button>}
          </div>}
          {(selected || newBusiness) && <div style={{ maxWidth: 680 }}>
            <div className="bz-panel" style={{ marginBottom: 20 }}>
              <p className="bz-eyebrow">{claimLabel}</p><h2 style={{ marginTop: 12 }}>{selected?.name || name || 'New business'}</h2>
              {selected && <p className="bz-status" style={{ marginTop: 10 }}>{[selected.address, selected.city].filter(Boolean).join(', ')}</p>}
              <button className="bz-text-link" type="button" style={{ marginTop: 16, background: 'none', borderTop: 0, borderInline: 0, cursor: 'pointer' }} onClick={() => { setSelected(null); setNewBusiness(false); setReview(false); }}>Choose another business</button>
            </div>
            {!review ? <form className="bz-form" onSubmit={e => { e.preventDefault(); submit.mutate(true); }}>
              {newBusiness && <>
                <div className="bz-field"><label htmlFor="claim-new-name">Business name</label><input id="claim-new-name" className="bz-input" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={200} /></div>
                <div className="bz-field"><label htmlFor="claim-new-street">Street address</label><input id="claim-new-street" className="bz-input" value={street} onChange={e => setStreet(e.target.value)} required minLength={2} maxLength={200} /></div>
              </>}
              <div className="bz-field"><label htmlFor="claim-city">Mailing city</label><input id="claim-city" className="bz-input" value={form.city} onChange={e => put('city', e.target.value)} required minLength={2} maxLength={80} /></div>
              {newBusiness && <div className="bz-field"><label htmlFor="claim-category">Business type <span className="bz-hint">(optional)</span></label><input id="claim-category" className="bz-input" value={form.category} onChange={e => put('category', e.target.value)} maxLength={120} /></div>}
              <div className="bz-field"><label htmlFor="claim-web">Website <span className="bz-hint">(optional)</span></label><input id="claim-web" className="bz-input" type="url" value={form.website} onChange={e => put('website', e.target.value)} maxLength={300} placeholder="https://" /></div>
              <div className="bz-field"><label htmlFor="claim-person">Your name</label><input id="claim-person" className="bz-input" value={form.contact_name} onChange={e => put('contact_name', e.target.value)} required minLength={2} maxLength={120} autoComplete="name" /></div>
              <div className="bz-field"><label htmlFor="claim-email">Your email</label><input id="claim-email" className="bz-input" type="email" value={form.contact_email} onChange={e => put('contact_email', e.target.value)} required maxLength={254} autoComplete="email" /></div>
              <div className="bz-field"><label htmlFor="claim-phone">Your phone <span className="bz-hint">(optional)</span></label><input id="claim-phone" className="bz-input" type="tel" value={form.contact_phone} onChange={e => put('contact_phone', e.target.value)} maxLength={40} autoComplete="tel" /></div>
              <div className="bz-field"><label htmlFor="claim-role">Your role at the business</label><input id="claim-role" className="bz-input" value={form.role_at_business} onChange={e => put('role_at_business', e.target.value)} required minLength={2} maxLength={120} placeholder="Owner, manager or authorized representative" /></div>
              <div className="bz-field"><label htmlFor="claim-authority">How are you authorized to manage this profile?</label><textarea id="claim-authority" className="bz-input" value={form.authority_statement} onChange={e => put('authority_statement', e.target.value)} required minLength={10} maxLength={1000} /><p className="bz-hint">Explain your role. Do not include identity documents, passwords, financial details or other sensitive records.</p></div>
              <label className="bz-check"><input type="checkbox" checked={attest} onChange={e => setAttest(e.target.checked)} required /><span>I am authorized to request access to this business profile. I understand that my authority will be reviewed before access is granted.</span></label>
              <p className="bz-hint">Contact details are private and visible to authorized reviewers only{user ? ' and to you while signed in' : ''}. This request does not subscribe you to marketing or initiate a referral.</p>
              <button className="bz-pill" type="submit" disabled={submit.isPending} style={{ justifySelf: 'start' }}>{submit.isPending ? 'Checking…' : 'Review request'}</button>
            </form> : <div className="bz-panel">
              <h2>Review before submitting</h2><dl className="bz-dl" style={{ marginTop: 20 }}>
                <dt>Request</dt><dd>{claimLabel}</dd><dt>Business</dt><dd>{selected?.name || name}</dd><dt>Address</dt><dd>{selected?.address || street}, {form.city}</dd>
                <dt>Your name</dt><dd>{form.contact_name}</dd><dt>Email</dt><dd>{form.contact_email}</dd><dt>Phone</dt><dd>{form.contact_phone || 'Not provided'}</dd>
                <dt>Your role</dt><dd>{form.role_at_business}</dd><dt>Authority</dt><dd>{form.authority_statement}</dd>
              </dl><p className="bz-notice">Saving places this request in the manual review queue. It does not grant ownership, publish a business or send any messages.</p>
              <div className="bz-actions" style={{ marginTop: 24 }}><button className="bz-pill" type="button" disabled={submit.isPending} onClick={() => submit.mutate(false)}>{submit.isPending ? 'Saving…' : 'Submit for manual review'}</button><button className="bz-pill bz-pill-line" type="button" disabled={submit.isPending} onClick={() => setReview(false)}>Edit details</button></div>
            </div>}
          </div>}
          {message && <p role="alert" className="bz-error" style={{ maxWidth: 680 }}>{message}</p>}
        </>}
      </div></section>
    </BizShell>
  );
}
