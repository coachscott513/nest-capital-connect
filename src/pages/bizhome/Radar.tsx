import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_MARKET } from '@/markets/config';
import { withinRadius, validCoordinate } from '@/lib/geo';
import BizShell, { PageIntro } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';

export default function Radar() {
  const market = DEFAULT_MARKET, qc = useQueryClient();
  const { user } = useAuth();
  const [center, setCenter] = useState('delmar');
  const sub = market.submarkets.find(s => s.slug === center) || market.submarkets[0];
  const [custom, setCustom] = useState({ label: '', lat: '', lng: '' });
  const [zone, setZone] = useState(market.timezone);
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState('');
  const isCustom = center === 'custom';
  const point = isCustom ? { lat: Number(custom.lat), lng: Number(custom.lng) } : sub.center;
  const label = isCustom ? custom.label : sub.name;
  const valid = validCoordinate(point.lat, point.lng) && !!label.trim() && (!isCustom || (!!custom.lat && !!custom.lng));
  const items = useQuery({ queryKey: ['radar-items', market.regionSlug, point.lat, point.lng], enabled:valid, queryFn: async () => {
    const { data, error } = await supabase.rpc('nearby_radar_items',{_region:market.regionSlug,_lat:point.lat,_lng:point.lng});
    if (error) throw error; return data || [];
  } });
  const nearby = valid ? items.data || [] : [];
  const subscription = useQuery({ queryKey: ['my-radar', user?.id], enabled: !!user, queryFn: async () => { const { data, error } = await supabase.from('radar_subscriptions').select('*').eq('user_id',user!.id).maybeSingle(); if(error) throw error; return data; } });
  const update = useMutation({ mutationFn: async (status:'active'|'paused'|'unsubscribed') => {
    if (!user) throw new Error('Sign in first.');
    if (status === 'active' && (!valid || !consent)) throw new Error('Choose a valid center and confirm the opt-in.');
    const { error } = status === 'active' ? await supabase.from('radar_subscriptions').upsert({ user_id:user.id, region_slug:market.regionSlug, center_label:label.trim(),center_lat:point.lat,center_lng:point.lng,timezone:zone,radius_miles:3,status,consented_at:new Date().toISOString() }, {onConflict:'user_id'}) : await supabase.from('radar_subscriptions').update({status}).eq('user_id',user.id);
    if(error) throw error;
  }, onSuccess:(_r,status)=> { setNote(status === 'active' ? 'Your Monday radar preference is saved. Delivery is disabled; no messages will be sent.' : `Your radar subscription is ${status}. No messages will be sent.`); qc.invalidateQueries({queryKey:['my-radar']}); }, onError:()=>setNote('The preference could not be saved. Please check your choices and try again.') });

  return <BizShell market={market}><SEOHead title="3-Mile Storefront & Building Radar | Capital District Nest" description="View approved, dated local source links within three miles of a selected center. Monday subscriptions are opt-in; delivery is disabled during the pilot." canonical="https://www.capitaldistrictnest.com/radar" />
    <PageIntro eyebrow="Monday · Local Growth & Intelligence" title="3-Mile Storefront & Building Radar" lede="Dated, authorized source links within three miles of the center you choose. We skip empty updates and never invent availability." />
    <section className="bz-section" style={{paddingTop:12}}><div className="bz-wrap bz-two">
      <div><div className="bz-form bz-panel"><h2>Choose your center</h2><div className="bz-field"><label htmlFor="radar-center">Center</label><select className="bz-input" id="radar-center" value={center} onChange={e=>setCenter(e.target.value)}>{market.submarkets.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}<option value="custom">My own coordinates</option></select></div>
        {isCustom && <><div className="bz-field"><label htmlFor="radar-label">Center name</label><input id="radar-label" className="bz-input" value={custom.label} onChange={e=>setCustom(p=>({...p,label:e.target.value}))} maxLength={120}/></div><div className="bz-grid2">{(['lat','lng'] as const).map(k=><div className="bz-field" key={k}><label htmlFor={`radar-${k}`}>{k==='lat'?'Latitude':'Longitude'}</label><input id={`radar-${k}`} className="bz-input" type="number" step="any" value={custom[k]} onChange={e=>setCustom(p=>({...p,[k]:e.target.value}))}/></div>)}</div></>}
        <div className="bz-field"><label htmlFor="radar-zone">Time zone</label><select id="radar-zone" className="bz-input" value={zone} onChange={e=>setZone(e.target.value)}>{['America/New_York','America/Chicago','America/Denver','America/Los_Angeles'].map(z=><option key={z}>{z}</option>)}</select></div>
        <p className="bz-hint">3-mile straight-line radius. Source dates are shown; an item is not a promise that a property is available. Only authorized, approved items from the last 30 days are included.</p>
      </div>
      <div className="bz-panel"><h2>Monday radar, by choice</h2><p className="bz-notice"><strong>Delivery is disabled during the pilot.</strong> You can save, pause or unsubscribe your preference. No outbound emails or test messages are sent.</p>
        {user ? <><label className="bz-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I opt in to Monday radar for this center and time zone when delivery is approved. I can pause or unsubscribe here at any time.</span></label><div className="bz-actions"><button className="bz-pill" type="button" disabled={!valid||!consent||update.isPending} onClick={()=>update.mutate('active')}>Save radar subscription</button>{subscription.data && <><button className="bz-pill bz-pill-line" disabled={update.isPending} onClick={()=>update.mutate('paused')}>Pause</button><button className="bz-pill bz-pill-line" disabled={update.isPending} onClick={()=>update.mutate('unsubscribed')}>Unsubscribe</button></>}</div>{subscription.data&&<p className="bz-hint" style={{marginTop:14}}>Saved: {subscription.data.center_label} · {subscription.data.timezone} · {subscription.data.status}</p>}</> : <Link className="bz-pill" style={{marginTop:20}} to="/auth?redirect=%2Fradar">Sign in to save a radar subscription</Link>}
        {note&&<p className="bz-notice" role="status">{note}</p>}
      </div></div>
      <div><h2>Near {label || 'your center'}</h2>{!valid ? <p className="bz-error">Enter a center name and valid latitude/longitude.</p> : items.isLoading ? <p role="status" className="bz-status" style={{marginTop:16}}>Checking approved sources…</p> : items.isError ? <p className="bz-error" role="alert">Radar items could not be loaded.</p> : nearby.length === 0 ? <div className="bz-empty" style={{marginTop:20}}><h3>No approved items inside this radius.</h3><p>Empty Monday updates are skipped. There are no invented listings or substitute links.</p></div> : <ul className="bz-insights" style={{marginTop:20}}>{nearby.map(i=><li key={i.id} className="bz-insight"><p className="bz-meta">{i.source_date} · {i.distance.toFixed(1)} miles</p><h3>{i.title}</h3>{i.summary&&<p>{i.summary}</p>}{i.address&&<p>{i.address}</p>}<a href={i.source_url} className="bz-text-link" target="_blank" rel="noopener noreferrer">{i.source_name}<span className="bz-sr"> (opens in a new tab)</span></a></li>)}</ul>}</div>
    </div></section>
  </BizShell>;
}
