import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/integrations/supabase/types';
import { dailyBreakEven, cashFlowScenario, money } from '@/lib/ownerTools';
import BizShell, { AdvisoryCta, PageIntro } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';
import { DEFAULT_MARKET } from '@/markets/config';

const number = (v: string) => v.trim() === '' ? NaN : Number(v);

export default function OwnerTools() {
  const market = DEFAULT_MARKET;
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tool, setTool] = useState<'break_even' | 'cash_flow'>('break_even');
  const [be, setBe] = useState({ extraMonthlyCost: '900', openDaysPerMonth: '25', contributionPerOrder: '6' });
  const [cf, setCf] = useState({ startingCash: '10000', monthlyRevenue: '20000', monthlyCosts: '19000', revenueChangePct: '-15', addedMonthlyCost: '0', months: '6' });
  const [notice, setNotice] = useState('');
  const beInput = { extraMonthlyCost: number(be.extraMonthlyCost), openDaysPerMonth: number(be.openDaysPerMonth), contributionPerOrder: number(be.contributionPerOrder) };
  const cfInput = { startingCash: number(cf.startingCash), monthlyRevenue: number(cf.monthlyRevenue), monthlyCosts: number(cf.monthlyCosts), revenueChangePct: number(cf.revenueChangePct), addedMonthlyCost: number(cf.addedMonthlyCost), months: number(cf.months) };
  const br = dailyBreakEven(beInput), cr = cashFlowScenario(cfInput);
  const valid = tool === 'break_even' ? br.ok : cr.ok;
  const saved = useQuery({ queryKey: ['owner-tool-saves', user?.id], enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.from('owner_tool_results').select('id,tool,label,inputs,results,created_at').order('created_at', { ascending: false }).limit(20);
    if (error) throw error; return data || [];
  } });
  const save = useMutation({ mutationFn: async () => {
    if (!user || !valid) throw new Error('Sign in and check your inputs first.');
    const { error } = await supabase.from('owner_tool_results').insert({ user_id: user.id, tool, label: tool === 'break_even' ? 'Daily break-even' : 'Cash-flow scenario', inputs: tool === 'break_even' ? beInput : cfInput, results: (tool === 'break_even' ? br : cr) as unknown as Json });
    if (error) throw error;
  }, onSuccess: () => { setNotice('Your results are saved to your account only.'); qc.invalidateQueries({ queryKey: ['owner-tool-saves'] }); }, onError: () => setNotice('Results could not be saved. Your inputs are still on this page.') });
  const remove = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from('owner_tool_results').delete().eq('id', id); if (error) throw error; }, onSuccess: () => qc.invalidateQueries({ queryKey: ['owner-tool-saves'] }) });

  return <BizShell market={market}>
    <SEOHead title={`Owner Tools — Daily Break-even & Cash Flow | ${market.brand.siteName}`} description="Instant editable break-even and cash-flow scenarios. No sign-in needed. Your inputs stay on this page unless you explicitly save them to your own account." canonical="https://www.capitaldistrictnest.com/owner-tools" />
    <PageIntro eyebrow="Local Growth & Intelligence" title="Room to grow." lede="Business tools, benchmarks & expansion insights. Start with the math you can control." />
    <section className="bz-section" style={{ paddingTop: 12 }}><div className="bz-wrap">
      <div className="bz-chips" role="group" aria-label="Choose a calculator" style={{ marginTop: 0, marginBottom: 28 }}>
        <button type="button" className="bz-chip" aria-current={tool === 'break_even' ? 'true' : undefined} onClick={() => { setTool('break_even'); setNotice(''); }}>Daily break-even</button>
        <button type="button" className="bz-chip" aria-current={tool === 'cash_flow' ? 'true' : undefined} onClick={() => { setTool('cash_flow'); setNotice(''); }}>Cash-flow scenario</button>
      </div>
      <p className="bz-notice" style={{ marginBottom: 28 }}>These starting values are <strong>editable examples</strong>, not local benchmarks. Unsaved inputs stay in this page's memory: no analytics events, CRM entries or referrals. They clear when you leave or reload.</p>
      {tool === 'break_even' ? <div className="bz-two">
        <div className="bz-form"><h2>Daily break-even</h2>
          {([['extraMonthlyCost','Extra monthly cost ($)'],['openDaysPerMonth','Open days per month'],['contributionPerOrder','Contribution per order ($)']] as const).map(([key,label]) => <div className="bz-field" key={key}><label htmlFor={`be-${key}`}>{label}</label><input id={`be-${key}`} className="bz-input" type="number" min={key === 'extraMonthlyCost' ? '0' : '0.01'} max={key === 'openDaysPerMonth' ? '31' : undefined} step={key === 'openDaysPerMonth' ? '1' : '0.01'} value={be[key]} onChange={e => { setBe(p => ({ ...p, [key]: e.target.value })); setNotice(''); }} aria-invalid={br.ok === false && !!br.errors[key]} />{br.ok === false && br.errors[key] && <p className="bz-error">{br.errors[key]}</p>}{key === 'contributionPerOrder' && <p className="bz-hint">What is left from one order after its variable costs, before fixed overhead. Not gross revenue.</p>}</div>)}
        </div>
        <div><div className="bz-result" role="status" aria-live="polite">
          <p>Extra orders needed per open day</p><div className="bz-big">{br.ok ? br.ordersPerDay : '—'}</div>
          {br.ok ? <><p>{br.ordersPerMonth.toLocaleString()} extra orders over {be.openDaysPerMonth} open days</p><p>{money(br.costPerOpenDay)} extra cost per open day</p></> : <p>Check your inputs to see the result.</p>}
        </div><p className="bz-hint" style={{ marginTop: 16 }}>Rounded up to a whole order. Extra monthly cost ÷ open days ÷ contribution per order. This is a simple planning model, not an earnings forecast.</p></div>
      </div> : <div className="bz-two">
        <div className="bz-form"><h2>Cash-flow scenario</h2>
          {([['startingCash','Cash on hand ($)'],['monthlyRevenue','Monthly revenue ($)'],['monthlyCosts','Monthly costs ($)'],['revenueChangePct','Revenue change in scenario (%)'],['addedMonthlyCost','Added monthly cost in scenario ($)'],['months','Months to model']] as const).map(([key,label]) => <div className="bz-field" key={key}><label htmlFor={`cf-${key}`}>{label}</label><input id={`cf-${key}`} className="bz-input" type="number" step={key === 'months' ? '1' : '0.01'} min={key === 'revenueChangePct' ? '-100' : key === 'startingCash' ? undefined : key === 'months' ? '1' : '0'} max={key === 'months' ? '36' : key === 'revenueChangePct' ? '500' : undefined} value={cf[key]} onChange={e => { setCf(p => ({ ...p, [key]: e.target.value })); setNotice(''); }} aria-invalid={cr.ok === false && !!cr.errors[key]} />{cr.ok === false && cr.errors[key] && <p className="bz-error">{cr.errors[key]}</p>}</div>)}
        </div>
        <div>{cr.ok ? <>
          <div className="bz-result" role="status" aria-live="polite"><p>Scenario cash at month {cf.months}</p><div className="bz-big" style={{ fontSize: 'clamp(40px,5vw,68px)' }}>{money(cr.rows[cr.rows.length - 1].scenario)}</div><p>{money(cr.scenarioNet)} monthly net cash flow</p><p>{cr.scenarioShortMonth ? `Cash falls below zero in month ${cr.scenarioShortMonth}.` : 'Cash stays above zero in this scenario.'}</p></div>
          <table className="bz-table"><caption className="bz-hint" style={{ textAlign: 'left', marginTop: 18 }}>Ending cash by month</caption><thead><tr><th>Month</th><th>Base</th><th>Scenario</th></tr></thead><tbody>{cr.rows.map(r => <tr key={r.month}><th scope="row">{r.month}</th><td className={r.base < 0 ? 'bz-neg' : ''}>{money(r.base)}</td><td className={r.scenario < 0 ? 'bz-neg' : ''}>{money(r.scenario)}</td></tr>)}</tbody></table>
          <p className="bz-hint" style={{ marginTop: 16 }}>Assumes revenue and costs repeat each month. Excludes taxes, financing, timing of receivables, capital purchases and seasonality unless included in your inputs.</p>
        </> : <div className="bz-result" role="status"><p>Check your inputs to see the scenario.</p></div>}</div>
      </div>}
      <div className="bz-actions" style={{ marginTop: 32 }}>{user ? <button type="button" className="bz-pill" disabled={!valid || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save my results'}</button> : <Link className="bz-pill bz-pill-line" to="/auth?redirect=%2Fowner-tools">Sign in to save my results</Link>}<p className="bz-hint">Saving is optional, private to your account and never initiates contact.</p></div>
      {notice && <p className="bz-notice" role="status">{notice}</p>}
      {user && saved.data && saved.data.length > 0 && <section style={{ marginTop: 44 }}><h2>Your saved results</h2><ul style={{ marginTop: 20 }}>{saved.data.map(s => <li className="bz-company" key={s.id}><h3>{s.label}</h3><p>{new Date(s.created_at).toLocaleDateString()}</p><div className="bz-actions" style={{ gridColumn: 2, gridRow: '1 / span 2' }}><button className="bz-pill bz-pill-line" onClick={() => { const i = s.inputs as Record<string, number>; if (s.tool === 'break_even') { setBe({ extraMonthlyCost: String(i.extraMonthlyCost), openDaysPerMonth: String(i.openDaysPerMonth), contributionPerOrder: String(i.contributionPerOrder) }); setTool('break_even'); } else { setCf({ startingCash: String(i.startingCash), monthlyRevenue: String(i.monthlyRevenue), monthlyCosts: String(i.monthlyCosts), revenueChangePct: String(i.revenueChangePct), addedMonthlyCost: String(i.addedMonthlyCost), months: String(i.months) }); setTool('cash_flow'); } }}>Load</button><button className="bz-pill bz-pill-line" disabled={remove.isPending} onClick={() => remove.mutate(s.id)}>Delete</button></div></li>)}</ul></section>}
    </div></section><AdvisoryCta />
  </BizShell>;
}
