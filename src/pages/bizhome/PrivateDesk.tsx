import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { DEFAULT_MARKET } from '@/markets/config';
import { DESK_TOPICS, PREMISES_SERVICES, contactValueError, needsAuthorizedReview, sharedFieldLabel, type DeskKind, type PremisesService, type Tri, type ContactChannel } from '@/lib/desk';
import BizShell, { PageIntro } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';

interface RouteOption { route_id: string; provider_id: string; provider_name: string; firm_name: string; license_number: string; license_state: string; disclosure_id: string; disclosure_version: number; disclosure_body: string; shared_fields: string[]; is_demo: boolean; }

export default function PrivateDesk() {
  const market = DEFAULT_MARKET;
  const [params] = useSearchParams();
  const { isAdmin, loading: roleLoading } = useIsAdmin();
  const demo = params.get('demo') === '1' && isAdmin;
  const [kind, setKind] = useState<DeskKind | ''>('');
  const [service, setService] = useState<PremisesService | ''>('');
  const [destination, setDestination] = useState('');
  const [rep, setRep] = useState<Tri | ''>('');
  const [offer, setOffer] = useState<Tri | ''>('');
  const [businessOnly, setBusinessOnly] = useState('');
  const [channel, setChannel] = useState<ContactChannel | ''>('');
  const [form, setForm] = useState({ summary: '', contact_name: '', contact_value: '', safe_time: '', safe_timezone: market.timezone, destination_place: '' });
  const [noBusinessContact, setNoBusinessContact] = useState(true);
  const [agreed, setAgreed] = useState<Record<string, boolean>>({});
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const key = useRef(crypto.randomUUID());
  const available = useQuery({ queryKey: ['desk-available'], queryFn: async () => { const { data, error } = await supabase.rpc('desk_is_available'); if (error) throw error; return data === true; } });
  const regions = useQuery({ queryKey: ['desk-destinations'], queryFn: async () => { const { data,error } = await supabase.from('regions').select('slug,name').order('name'); if(error) throw error; return data || []; } });
  const routes = useQuery({ queryKey: ['desk-routes',service,destination,demo], enabled:kind === 'real_estate' && !!service && !!destination,
    queryFn:async()=>{ const {data,error}=await supabase.rpc('advisory_route_options',{_service_key:service,_destination_region:destination}); if(error) throw error; return (data || []) as RouteOption[]; } });
  useEffect(()=>{ setAgreed({}); setReview(false); },[service,destination,kind]);
  const options = routes.data || [];
  const chosen = options.filter(o=>agreed[o.route_id]);
  const selectedLabel = kind==='real_estate'?PREMISES_SERVICES.find(s=>s.key===service)?.label:DESK_TOPICS.find(s=>s.kind===kind)?.label;
  const hold = needsAuthorizedReview(rep,offer);
  const eligible = kind && available.data && (kind!=='real_estate' || (!!options.length && !!rep && !!offer && !!businessOnly));
  const put = (k:keyof typeof form,v:string)=>{ setForm(p=>({...p,[k]:v})); setReview(false); };
  const payload = () => ({ kind,service_key:kind==='real_estate'?service:null,home_region:market.regionSlug,destination_region:kind==='real_estate'?destination:null,destination_place:form.destination_place,
    representation_status:rep,accepted_offer_status:offer,business_only:businessOnly==='yes',...form,contact_channel:channel,no_contact_at_business:noBusinessContact,submission_key:key.current,
    consents:chosen.map(o=>({route_id:o.route_id,disclosure_id:o.disclosure_id,disclosure_version:String(o.disclosure_version),agreed:true})) });
  const send = useMutation({mutationFn:async(dryRun:boolean)=>{
    if(!available.data) throw new Error('The Private Advisory Desk is not accepting inquiries yet. No information has been saved.');
    if(!kind) throw new Error('Choose a topic.');
    if(form.summary.trim().length<10||form.summary.length>2000) throw new Error('Describe what you need in 10 to 2,000 characters.');
    if(form.contact_name.trim().length<2) throw new Error('Enter your name.');
    const invalid = contactValueError(channel,form.contact_value); if(invalid) throw new Error(invalid);
    if(form.safe_time.trim().length<2) throw new Error('Tell us a safe time to reach you.');
    if(kind==='real_estate' && !chosen.length) throw new Error('Choose a provider and explicitly agree to the details shown.');
    const {data,error}=await supabase.rpc('private_desk_submit',{_payload:payload(),_dry_run:dryRun || demo});
    if(error) throw new Error('The inquiry could not be saved. No confirmation has been issued.');
    const r=data as {ok?:boolean;code?:string;errors?:Record<string,string>};
    if(!r?.ok) throw new Error((r?.code==='unavailable'||r?.code==='desk_unavailable')?'No approved route is available for that destination. No information has been saved.':r?.code==='route_changed'?'The provider or disclosure changed. Review and confirm it again.':Object.values(r?.errors||{}).join(' ')||'Please check the inquiry and consent.');
  },onSuccess:(_r,dryRun)=>{setError('');if(dryRun)setReview(true);else if(demo)setError('Demo validation passed. No inquiry was stored and nothing was sent.');else setDone(true);},onError:e=>setError(e.message)});

  return <BizShell market={market}><SEOHead title="Private Advisory Desk | Capital District Nest" description="Confidential media, technology and owner-tool inquiries. No public real estate intake or automatic referrals." canonical="https://www.capitaldistrictnest.com/advisory-desk" noindex={params.has('demo')} />
    <PageIntro eyebrow="Private Advisory Desk" title="Speak privately." lede="Media, technology and owner-tool questions belong here, separate from real estate. You choose how and when you may be contacted. Nothing is broadcast or sent automatically." />
    <section className="bz-section" style={{paddingTop:12}}><div className="bz-wrap" style={{maxWidth:1000}}>
      {params.get('demo')==='1' && !demo && !roleLoading && <p className="bz-notice">The read-only routing demo is available only to authenticated administrators. <Link className="bz-text-link" to="/auth?redirect=%2Fadvisory-desk%3Fdemo%3D1">Sign in</Link></p>}
      {demo && <p className="bz-notice"><strong>Authenticated administrator demo.</strong> The four premises choices below test the actual eligibility gate. No fake providers, sample approval or inquiry records are created. Every submission in this mode is validation only.</p>}
      <div className="bz-options" style={{marginTop:20}}>{DESK_TOPICS.map(t=><button key={t.kind} className="bz-option" type="button" aria-pressed={kind===t.kind} onClick={()=>{setKind(t.kind);setReview(false);setError('');}}><strong>{t.label}</strong><span>{t.hint}</span></button>)}{demo&&<button className="bz-option" type="button" aria-pressed={kind==='real_estate'} onClick={()=>setKind('real_estate')}><strong>Premises routing demo</strong><span>Four approved choices; destination-market eligibility is checked before private questions.</span></button>}</div>
      {available.isLoading && <p className="bz-status" role="status" style={{marginTop:22}}>Checking confidential intake availability…</p>}
      {(available.isError || available.data === false) && <div className="bz-empty" style={{marginTop:22}} role="status"><h3>The desk is not accepting private inquiries yet.</h3><p>No authorized confidential-review account has been designated. We will not ask you for sensitive details or send you to a general lead form. Nothing has been saved.</p><Link className="bz-text-link" to="/owner-tools">Use owner tools without sharing your inputs</Link></div>}
      {!demo && <p className="bz-hint" style={{marginTop:22}}>Business/building sales, lease renewal, second-location or warehouse, and valuation routing are not offered publicly during this pilot. They require a licensed recipient, broker approval and approved notices for the destination market.</p>}
      {demo && kind==='real_estate' && <div className="bz-panel" style={{marginTop:24}}><h2>Where is the request going?</h2><p className="bz-hint" style={{marginTop:10}}>The destination, not your home business profile, determines the route. A market without an approved recipient is unavailable.</p>
        <div className="bz-form" style={{marginTop:22}}><div className="bz-field"><label htmlFor="desk-service">What do you need?</label><select className="bz-input" id="desk-service" value={service} onChange={e=>setService(e.target.value as PremisesService)}><option value="">Choose one</option>{PREMISES_SERVICES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select></div><div className="bz-field"><label htmlFor="desk-destination">Destination market</label><select className="bz-input" id="desk-destination" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose the destination market</option>{regions.data?.map(g=><option key={g.slug} value={g.slug}>{g.name}</option>)}</select></div>
        {routes.isFetching?<p role="status">Checking approved routes…</p>:service&&destination&&(routes.isError||!options.length)?<p className="bz-notice" role="status"><strong>No eligible route for this destination.</strong> No private questions or contact fields are opened. There is no fallback recipient or automatic referral.</p>:options.length>0?<>
          <div className="bz-field"><label htmlFor="desk-business-only">Is this business-only, with no real property involved?</label><select id="desk-business-only" className="bz-input" value={businessOnly} onChange={e=>setBusinessOnly(e.target.value)}><option value="">Choose</option><option value="yes">Yes — business only</option><option value="no">No — real property is involved</option></select></div>
          {([['rep','Have you signed a representation agreement?',rep,setRep],['offer','Has an offer already been accepted?',offer,setOffer]] as const).map(([k,label,v,set])=><div className="bz-field" key={k}><label htmlFor={`desk-${k}`}>{label}</label><select id={`desk-${k}`} className="bz-input" value={v} onChange={e=>set(e.target.value as Tri)}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option><option value="unsure">Unsure</option></select></div>)}
          {hold&&<p className="bz-notice">This needs authorized review before any provider release. Nothing is sent automatically.</p>}
        </>:null}</div>
      </div>}
      {eligible && !done && <div className="bz-panel" style={{marginTop:24,maxWidth:760}}>
        {!review?<form className="bz-form" onSubmit={e=>{e.preventDefault();send.mutate(true);}}><h2>{selectedLabel}</h2>
          <div className="bz-field"><label htmlFor="desk-summary">What would you like to discuss?</label><textarea id="desk-summary" className="bz-input" value={form.summary} onChange={e=>put('summary',e.target.value)} required minLength={10} maxLength={2000}/><p className="bz-hint">Share only what is needed for this inquiry. No bank details, passwords, medical information or identity documents.</p></div>
          <div className="bz-field"><label htmlFor="desk-name">Your name</label><input id="desk-name" className="bz-input" value={form.contact_name} onChange={e=>put('contact_name',e.target.value)} required minLength={2} maxLength={120}/></div>
          <div className="bz-field"><label htmlFor="desk-channel">How may we reach you?</label><select id="desk-channel" className="bz-input" required value={channel} onChange={e=>{setChannel(e.target.value as ContactChannel);setReview(false);}}><option value="">Choose a channel</option><option value="email">Email</option><option value="text">Text</option><option value="call">Call</option></select></div>
          {channel&&<div className="bz-field"><label htmlFor="desk-contact">{channel==='email'?'Email address':'Phone number'}</label><input id="desk-contact" className="bz-input" type={channel==='email'?'email':'tel'} value={form.contact_value} onChange={e=>put('contact_value',e.target.value)} required maxLength={254}/></div>}
          <div className="bz-field"><label htmlFor="desk-time">A safe time to reach you</label><input id="desk-time" className="bz-input" value={form.safe_time} onChange={e=>put('safe_time',e.target.value)} required minLength={2} maxLength={120} placeholder="Days and time window" /></div>
          <div className="bz-field"><label htmlFor="desk-zone">Your time zone</label><select id="desk-zone" className="bz-input" value={form.safe_timezone} onChange={e=>put('safe_timezone',e.target.value)}>{['America/New_York','America/Chicago','America/Denver','America/Los_Angeles'].map(z=><option key={z}>{z}</option>)}</select></div>
          <label className="bz-check"><input type="checkbox" checked={noBusinessContact} onChange={e=>{setNoBusinessContact(e.target.checked);setReview(false);}}/><span>Please don't contact me at my business.</span></label>
          {kind==='real_estate'&&options.map(o=><fieldset className="bz-panel" key={o.route_id}><legend className="bz-legend">{o.provider_name} · {o.firm_name}</legend><p className="bz-hint">{o.license_state} · Licence {o.license_number}{o.is_demo?' · Demo route':''}</p><p style={{whiteSpace:'pre-wrap'}}>{o.disclosure_body}</p><p className="bz-hint">Notice version {o.disclosure_version}. Shared only with this provider: {o.shared_fields.map(sharedFieldLabel).join(', ')}. A change of recipient requires a new confirmation.</p><label className="bz-check"><input type="checkbox" checked={!!agreed[o.route_id]} onChange={e=>{setAgreed(p=>({...p,[o.route_id]:e.target.checked}));setReview(false);}}/><span>I explicitly agree to the details above being shared with {o.provider_name} at {o.firm_name}, after any required authorized review.</span></label></fieldset>)}
          <p className="bz-hint">Only designated staff signed in with two-step verification can read private inquiries. No information goes to analytics, CRM, a general leads list or automatic messaging.</p>
          <button className="bz-pill" type="submit" disabled={send.isPending} style={{justifySelf:'start'}}>Review before saving</button>
        </form>:<><h2>Review before saving</h2><dl className="bz-dl" style={{marginTop:22}}><dt>Topic</dt><dd>{selectedLabel}</dd><dt>Your request</dt><dd>{form.summary}</dd><dt>Contact</dt><dd>{form.contact_name} · {channel} · {form.contact_value}</dd><dt>Safe time</dt><dd>{form.safe_time} · {form.safe_timezone}</dd><dt>At your business</dt><dd>{noBusinessContact?'Do not contact me there':'Contact at my business allowed'}</dd>{chosen.map(o=><><dt key={`${o.route_id}-dt`}>Recipient</dt><dd key={`${o.route_id}-dd`}>{o.provider_name} · {o.firm_name}<br/>Shared: {o.shared_fields.map(sharedFieldLabel).join(', ')}<br/>Notice version {o.disclosure_version}</dd></>)}</dl><p className="bz-notice">This saves a confidential inquiry for review. No email, text, call or referral is sent automatically.{hold?' Your request is held for authorized review.':''}</p><div className="bz-actions" style={{marginTop:22}}><button className="bz-pill" disabled={send.isPending} onClick={()=>send.mutate(false)}>{demo?'Validate demo only':'Save private inquiry'}</button><button className="bz-pill bz-pill-line" onClick={()=>setReview(false)} disabled={send.isPending}>Edit details</button></div></>}
      </div>}
      {done&&<div className="bz-panel" role="status" style={{marginTop:24}}><h2>Your private inquiry is saved.</h2><p style={{marginTop:14}}>It is waiting for designated staff. No outbound messages have been sent.{hold?' Any provider release must first be cleared by authorized review.':''}</p></div>}
      {error&&<p className="bz-error" role="alert" style={{marginTop:22}}>{error}</p>}
    </div></section>
  </BizShell>;
}
