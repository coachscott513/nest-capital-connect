import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_MARKET, findSubmarket } from '@/markets/config';
import { validCoordinate } from '@/lib/geo';
import BizShell, { PageIntro } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';

const ZONES: [string, string][] = [['America/New_York', 'Eastern'], ['America/Chicago', 'Central'], ['America/Denver', 'Mountain'], ['America/Los_Angeles', 'Pacific']];
const STATUS: Record<string, string> = { active: 'Saved', paused: 'Paused', unsubscribed: 'Unsubscribed' };
const day = (iso: string) => { const d = new Date(`${iso}T12:00:00`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };

/** A diagram of the three-mile coverage circle. It is a schematic, not a map, and never shows properties. */
const Coverage = ({ label }: { label: string }) => (
  <figure className="bz-coverage">
    <svg viewBox="0 0 220 220" role="img" aria-label={`Diagram: a circle with a three-mile radius around ${label}`}>
      <circle cx="110" cy="110" r="96" fill="#eef1f6" stroke="#1d4fd7" strokeWidth="1.5" />
      <circle cx="110" cy="110" r="64" fill="none" stroke="#c6c9d1" strokeDasharray="2 5" />
      <circle cx="110" cy="110" r="32" fill="none" stroke="#c6c9d1" strokeDasharray="2 5" />
      <line x1="110" y1="110" x2="206" y2="110" stroke="#1d4fd7" strokeWidth="1.5" />
      <circle cx="110" cy="110" r="5" fill="#111214" />
      <text x="110" y="98" textAnchor="middle" fontSize="13" fontWeight="600" fill="#111214">{label.length > 22 ? `${label.slice(0, 21)}…` : label}</text>
      <text x="158" y="126" textAnchor="middle" fontSize="12" fill="#173fae">3 miles</text>
    </svg>
    <figcaption>Coverage diagram, not a map. Distance is measured in a straight line.</figcaption>
  </figure>
);

export default function Radar() {
  const market = DEFAULT_MARKET, qc = useQueryClient();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [custom, setCustom] = useState({ label: '', lat: '', lng: '' });
  const [useCustom, setUseCustom] = useState(false);
  const [zone, setZone] = useState(market.timezone);
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState('');
  const sub = findSubmarket(market, params.get('area')) || market.submarkets[0];
  const customPoint = { lat: Number(custom.lat), lng: Number(custom.lng) };
  const customValid = !!custom.label.trim() && custom.lat.trim() !== '' && custom.lng.trim() !== '' && validCoordinate(customPoint.lat, customPoint.lng);
  const isCustom = useCustom && customValid;
  const point = isCustom ? customPoint : sub.center;
  const label = isCustom ? custom.label.trim() : sub.name;
  const pick = (slug: string) => { setUseCustom(false); setNote(''); setParams(prev => { const n = new URLSearchParams(prev); n.set('area', slug); return n; }); };

  const items = useQuery({ queryKey: ['radar-items', market.regionSlug, point.lat, point.lng], queryFn: async () => {
    const { data, error } = await supabase.rpc('nearby_radar_items', { _region: market.regionSlug, _lat: point.lat, _lng: point.lng });
    if (error) throw error; return data || [];
  } });
  const nearby = items.data || [];
  const subscription = useQuery({ queryKey: ['my-radar', user?.id], enabled: !!user, queryFn: async () => { const { data, error } = await supabase.from('radar_subscriptions').select('*').eq('user_id', user!.id).maybeSingle(); if (error) throw error; return data; } });
  const update = useMutation({ mutationFn: async (status: 'active' | 'paused' | 'unsubscribed') => {
    if (!user) throw new Error('Sign in first.');
    if (status === 'active' && !consent) throw new Error('Confirm your choice first.');
    const { error } = status === 'active'
      ? await supabase.from('radar_subscriptions').upsert({ user_id: user.id, region_slug: market.regionSlug, center_label: label, center_lat: point.lat, center_lng: point.lng, timezone: zone, radius_miles: 3, status, consented_at: new Date().toISOString() }, { onConflict: 'user_id' })
      : await supabase.from('radar_subscriptions').update({ status }).eq('user_id', user.id);
    if (error) throw error;
  }, onSuccess: (_r, status) => { setNote(status === 'active' ? 'Your area preference is saved. Email updates aren’t available yet, so nothing will be sent.' : status === 'paused' ? 'Your preference is paused.' : 'You are unsubscribed.'); qc.invalidateQueries({ queryKey: ['my-radar'] }); }, onError: () => setNote('Your preference could not be saved. Please try again.') });
  const mine = subscription.data;

  return <BizShell market={market}>
    <SEOHead title={`Nearby Property Updates | ${market.brand.siteName}`} description="Updates about storefronts and commercial buildings within three miles of your selected area. Dated source updates, not a complete inventory of available properties." canonical="https://www.capitaldistrictnest.com/radar" />
    <PageIntro eyebrow="Local insights" title="Nearby Property Updates" lede="Updates about storefronts and commercial buildings within three miles of your selected area." />
    <section className="bz-section" style={{ paddingTop: 8 }}><div className="bz-wrap">
      <div className="bz-panel bz-area" id="radar-area">
        <div>
          <h2 id="radar-area-h">Choose an area</h2>
          <div className="bz-chips" role="group" aria-labelledby="radar-area-h" style={{ marginTop: 14 }}>
            {market.submarkets.map(s => <button key={s.slug} type="button" className="bz-chip" aria-pressed={!isCustom && sub.slug === s.slug} onClick={() => pick(s.slug)}>{s.name}</button>)}
          </div>
          <p className="bz-area-summary" role="status"><MapPin aria-hidden /> Within 3 miles of {label}</p>
          <p className="bz-hint" style={{ marginTop: 14, maxWidth: '44em' }}>Each update is dated and links to its original source. This is not a complete inventory of available properties, and an update does not mean a space is still available.</p>
          <details className="bz-more">
            <summary>Advanced location</summary>
            <div>
              <p>Use exact coordinates instead of a listed area. Address search isn’t available.</p>
              <div className="bz-field"><label htmlFor="radar-label">Name for this location</label><input id="radar-label" className="bz-input" value={custom.label} onChange={e => setCustom(p => ({ ...p, label: e.target.value }))} maxLength={120} /></div>
              <div className="bz-grid2">{(['lat', 'lng'] as const).map(k => <div className="bz-field" key={k}><label htmlFor={`radar-${k}`}>{k === 'lat' ? 'Latitude' : 'Longitude'}</label><input id={`radar-${k}`} className="bz-input" type="number" inputMode="decimal" step="any" value={custom[k]} onChange={e => setCustom(p => ({ ...p, [k]: e.target.value }))} /></div>)}</div>
              {useCustom && !customValid && <p className="bz-error" role="alert">Enter a name, a latitude between −90 and 90 and a longitude between −180 and 180.</p>}
              <div className="bz-actions">
                <button type="button" className="bz-pill bz-pill-line" onClick={() => { setUseCustom(true); setNote(''); }}>Use this location</button>
                {useCustom && <button type="button" className="bz-linkbtn" onClick={() => setUseCustom(false)}>Back to {sub.name}</button>}
              </div>
            </div>
          </details>
        </div>
        <Coverage label={label} />
      </div>

      <section style={{ marginTop: 40 }} aria-labelledby="radar-results-h">
        <div className="bz-section-head" style={{ marginBottom: 18 }}>
          <div><h2 id="radar-results-h">Recent updates</h2><p className="bz-section-note">Within 3 miles of {label} · last 30 days{items.isSuccess && nearby.length > 0 ? ` · ${nearby.length} update${nearby.length === 1 ? '' : 's'}` : ''}</p></div>
        </div>
        {items.isLoading ? <p role="status" className="bz-status">Loading property updates…</p>
          : items.isError ? <div className="bz-empty" role="alert"><h3>Property updates couldn’t be loaded.</h3><p>Check your connection and try again.</p><button type="button" className="bz-pill bz-pill-line" onClick={() => items.refetch()}>Try again</button></div>
          : nearby.length === 0 ? <div className="bz-empty"><h3>No recent property updates for this area.</h3><p>Try another area or check back later.</p><div className="bz-actions"><a className="bz-pill bz-pill-line" href="#radar-area">Change area</a><Link className="bz-pill bz-pill-line" to={isCustom ? '/companies' : `/companies?area=${sub.slug}`}>Browse {isCustom ? 'local' : sub.name} companies <ArrowRight aria-hidden /></Link></div></div>
          : <ul className="bz-insights">{nearby.map(i => <li key={i.id} className="bz-insight"><p className="bz-meta">{day(i.source_date)} · {i.distance.toFixed(1)} mi from {label}</p><h3>{i.title}</h3>{i.summary && <p>{i.summary}</p>}{i.address && <p>{i.address}</p>}<a href={i.source_url} className="bz-text-link" style={{ justifySelf: 'start' }} target="_blank" rel="noopener noreferrer">{i.source_name} <ArrowUpRight aria-hidden /><span className="bz-sr"> (opens in a new tab)</span></a></li>)}</ul>}
      </section>

      <section className="bz-panel" style={{ marginTop: 40 }} aria-labelledby="radar-pref-h">
        <h2 id="radar-pref-h">Email updates</h2>
        <p style={{ marginTop: 8, color: 'var(--bz-text)' }}><strong>Email updates aren’t available yet.</strong> {user ? 'You can save which area you’d want updates for. Saving does not start any emails.' : 'You can browse updates on this page at any time.'}</p>
        {user ? <div className="bz-form" style={{ marginTop: 16 }}>
          {mine && <p className="bz-notice" style={{ marginTop: 0 }}>Your preference: <strong>{mine.center_label}</strong> · {STATUS[mine.status] || mine.status}</p>}
          <div className="bz-field" style={{ maxWidth: 280 }}><label htmlFor="radar-zone">Time zone for future updates</label><select id="radar-zone" className="bz-input" value={zone} onChange={e => setZone(e.target.value)}>{ZONES.map(([z, name]) => <option key={z} value={z}>{name}</option>)}</select></div>
          <label className="bz-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>Save “within 3 miles of {label}” as my preference for weekly email updates, if they become available. I can pause or unsubscribe here at any time.</span></label>
          <div className="bz-actions">
            <button className="bz-pill" type="button" disabled={!consent || update.isPending} onClick={() => update.mutate('active')}>Save area preference</button>
            {mine && mine.status === 'active' && <button type="button" className="bz-pill bz-pill-line" disabled={update.isPending} onClick={() => update.mutate('paused')}>Pause</button>}
            {mine && mine.status !== 'unsubscribed' && <button type="button" className="bz-pill bz-pill-line" disabled={update.isPending} onClick={() => update.mutate('unsubscribed')}>Unsubscribe</button>}
          </div>
        </div> : <Link className="bz-text-link" style={{ marginTop: 6 }} to="/auth?redirect=%2Fradar">Sign in to save an area preference <ArrowRight aria-hidden /></Link>}
        {note && <p className="bz-notice" role="status">{note}</p>}
      </section>
    </div></section>
  </BizShell>;
}
