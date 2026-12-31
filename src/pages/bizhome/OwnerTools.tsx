import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/integrations/supabase/types';
import {
  CASH_EXAMPLE, COST_EXAMPLE, cashFlowScenario, cashFormFromSaved, cashSeries, costFormFromSaved, costImpact, describeCashRunway, money, niceTicks,
  parseAmount, planningView, revenueSensitivity, shortfallLabel, toCashInput, toCostInput, type CashForm, type CostForm, type PlanningView,
} from '@/lib/ownerTools';
import BizShell, { AdvisoryCta, PageIntro } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';
import { DEFAULT_MARKET } from '@/markets/config';

const VIEWS: { id: PlanningView; label: string }[] = [{ id: 'cash-runway', label: 'Cash runway' }, { id: 'cost-impact', label: 'Cost impact' }];
const HORIZONS = [6, 12, 18, 24, 36];
const CASH_BLANK: CashForm = { startingCash: '', monthlyRevenue: '', monthlyCosts: '', revenueChangePct: '0', addedMonthlyCost: '0', oneTimeInvestment: '0', months: '12' };
const COST_BLANK: CostForm = { extraMonthlyCost: '', openDaysPerMonth: '', contributionPerOrder: '' };
const same = (a: Record<string, string>, b: Record<string, string>) => Object.keys(b).every(k => a[k] === b[k]);
const compact = (n: number) => { const a = Math.abs(n); return `${n < 0 ? '−' : ''}$${a >= 1e6 ? `${+(a / 1e6).toFixed(2)}M` : a >= 1000 ? `${+(a / 1000).toFixed(1)}k` : +a.toFixed(0)}`; };
const usd = (n: number) => n < 0 ? `−${money(-n)}` : money(n);
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n))}`;
const pct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;

type FieldDef<K extends string> = { key: K; label: string; hint?: string; wide?: boolean; step?: string; min?: string; max?: string };
function Fields<K extends string>({ prefix, defs, values, errors, onChange }: { prefix: string; defs: FieldDef<K>[]; values: Record<K, string>; errors: Partial<Record<K, string>>; onChange: (k: K, v: string) => void }) {
  return <>{defs.map(d => (
    <div className={`bz-field${d.wide ? ' bz-wide' : ''}`} key={d.key}>
      <label htmlFor={`${prefix}-${d.key}`}>{d.label}</label>
      <input id={`${prefix}-${d.key}`} className="bz-input" type="number" inputMode="decimal" step={d.step || 'any'} min={d.min} max={d.max} value={values[d.key]}
        onChange={e => onChange(d.key, e.target.value)} aria-invalid={!!errors[d.key]} aria-describedby={errors[d.key] ? `${prefix}-${d.key}-e` : d.hint ? `${prefix}-${d.key}-h` : undefined} />
      {errors[d.key] ? <p className="bz-error" id={`${prefix}-${d.key}-e`}>{errors[d.key]}</p> : d.hint && <p className="bz-hint" id={`${prefix}-${d.key}-h`}>{d.hint}</p>}
    </div>
  ))}</>;
}

export default function OwnerTools() {
  const market = DEFAULT_MARKET;
  const { user } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const view = planningView(params.get('view'));
  const setView = (v: PlanningView) => { setNotice(''); setParams(prev => { const n = new URLSearchParams(prev); n.set('view', v); return n; }); };
  const [cf, setCf] = useState<CashForm>(CASH_EXAMPLE);
  const [be, setBe] = useState<CostForm>(COST_EXAMPLE);
  const [spread, setSpread] = useState('10');
  const [notice, setNotice] = useState('');

  const cfInput = toCashInput(cf), beInput = toCostInput(be);
  const cr = cashFlowScenario(cfInput), ci = costImpact(beInput);
  const cfErrors = cr.ok === false ? cr.errors : {}, beErrors = ci.ok === false ? ci.errors : {};
  const series = cashSeries(cfInput);
  const ticks = niceTicks(series.flatMap(r => [r.base, r.scenario]));
  const spreadPts = parseAmount(spread);
  const spreadValid = Number.isFinite(spreadPts) && spreadPts >= 0 && spreadPts <= 100;
  const cases = cr.ok && spreadValid ? revenueSensitivity(cfInput, spreadPts) : [];
  const valid = view === 'cash-runway' ? cr.ok : ci.ok;
  const isExample = view === 'cash-runway' ? same(cf, CASH_EXAMPLE) : same(be, COST_EXAMPLE);
  const horizons = HORIZONS.includes(Number(cf.months)) || cf.months === '' ? HORIZONS : [...HORIZONS, Number(cf.months)].filter(Number.isFinite).sort((a, b) => a - b);

  const saved = useQuery({ queryKey: ['owner-tool-saves', user?.id], enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.from('owner_tool_results').select('id,tool,label,inputs,results,created_at').order('created_at', { ascending: false }).limit(20);
    if (error) throw error; return data || [];
  } });
  const save = useMutation({ mutationFn: async () => {
    if (!user || !valid) throw new Error('Sign in and check your inputs first.');
    const cash = view === 'cash-runway';
    const { error } = await supabase.from('owner_tool_results').insert({
      user_id: user.id, tool: cash ? 'cash_flow' : 'break_even', label: cash ? 'Cash runway' : 'Cost impact',
      inputs: (cash ? cfInput : beInput) as unknown as Json, results: (cash ? cr : ci) as unknown as Json,
    });
    if (error) throw error;
  }, onSuccess: () => { setNotice('Saved to your account. Only you can see it.'); qc.invalidateQueries({ queryKey: ['owner-tool-saves'] }); }, onError: () => setNotice('This could not be saved. Your inputs are still on this page.') });
  const remove = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from('owner_tool_results').delete().eq('id', id); if (error) throw error; }, onSuccess: () => qc.invalidateQueries({ queryKey: ['owner-tool-saves'] }) });
  const load = (s: { tool: string; inputs: Json }) => {
    if (s.tool === 'break_even') { setBe(costFormFromSaved(s.inputs)); setView('cost-impact'); }
    else { setCf(cashFormFromSaved(s.inputs)); setView('cash-runway'); }
  };

  return <BizShell market={market}>
    <SEOHead title={`Business Planning — Cash Runway & Cost Impact | ${market.brand.siteName}`} description="See how a change affects cash, costs and the sales you need. Compare a baseline with a scenario month by month. No sign-in needed; your inputs stay on the page unless you choose to save." canonical="https://www.capitaldistrictnest.com/owner-tools" />
    <PageIntro eyebrow="Planning" title="Business Planning" lede="See how a change affects cash, costs and the sales you need." />
    <section className="bz-section" style={{ paddingTop: 8 }}><div className="bz-wrap">
      <div className="bz-seg" role="group" aria-label="Planning view">
        {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
      </div>

      <div className="bz-work">
        <form className="bz-panel bz-assume" aria-labelledby="bz-assume-h" onSubmit={e => e.preventDefault()} noValidate>
          <div>
            <h2 id="bz-assume-h">Assumptions</h2>
            {isExample && <p className="bz-badge" style={{ marginTop: 8 }}>Example scenario — replace with your numbers</p>}
          </div>
          {view === 'cash-runway' ? <>
            <div className="bz-assume-grid">
              <Fields prefix="cf" values={cf} errors={cfErrors} onChange={(k, v) => { setCf(p => ({ ...p, [k]: v })); setNotice(''); }} defs={[
                { key: 'startingCash', label: 'Cash on hand ($)', wide: true },
                { key: 'monthlyRevenue', label: 'Monthly revenue ($)', min: '0' },
                { key: 'monthlyCosts', label: 'Monthly costs ($)', min: '0' },
              ]} />
            </div>
            <p className="bz-assume-sub">What changes in the scenario</p>
            <div className="bz-assume-grid">
              <Fields prefix="cf" values={cf} errors={cfErrors} onChange={(k, v) => { setCf(p => ({ ...p, [k]: v })); setNotice(''); }} defs={[
                { key: 'revenueChangePct', label: 'Revenue change (%)', min: '-100', max: '500' },
              ]} />
              <div className="bz-field"><label htmlFor="cf-months">Months to model</label>
                <select id="cf-months" className="bz-input" value={cf.months} onChange={e => { setCf(p => ({ ...p, months: e.target.value })); setNotice(''); }} aria-invalid={!!cfErrors.months}>
                  {horizons.map(m => <option key={m} value={String(m)}>{m} months</option>)}
                </select>
                {cfErrors.months && <p className="bz-error">{cfErrors.months}</p>}
              </div>
              <Fields prefix="cf" values={cf} errors={cfErrors} onChange={(k, v) => { setCf(p => ({ ...p, [k]: v })); setNotice(''); }} defs={[
                { key: 'addedMonthlyCost', label: 'Added monthly cost ($)', min: '0', wide: true },
                { key: 'oneTimeInvestment', label: 'One-time cost ($)', min: '0', wide: true, hint: 'Optional. Taken from cash once, at the start.' },
              ]} />
            </div>
          </> : <div className="bz-assume-grid">
            <Fields prefix="be" values={be} errors={beErrors} onChange={(k, v) => { setBe(p => ({ ...p, [k]: v })); setNotice(''); }} defs={[
              { key: 'extraMonthlyCost', label: 'Added monthly cost ($)', min: '0', wide: true },
              { key: 'openDaysPerMonth', label: 'Open days per month', min: '1', max: '31', step: '1' },
              { key: 'contributionPerOrder', label: 'Contribution per order ($)', min: '0.01', step: '0.01' },
            ]} />
            <p className="bz-hint bz-wide" style={{ gridColumn: '1 / -1' }}>Contribution per order is what one order leaves after its own variable costs, such as ingredients or materials. It is not the price.</p>
          </div>}
          <div className="bz-actions" style={{ gap: 4 }}>
            <button type="button" className="bz-linkbtn" disabled={isExample} onClick={() => { view === 'cash-runway' ? setCf(CASH_EXAMPLE) : setBe(COST_EXAMPLE); setNotice(''); }}>Reset to example</button>
            <button type="button" className="bz-linkbtn" onClick={() => { view === 'cash-runway' ? setCf(CASH_BLANK) : setBe(COST_BLANK); setNotice(''); }}>Clear</button>
          </div>
          <p className="bz-hint">Your inputs stay on this page unless you choose to save.</p>
        </form>

        <div className="bz-out" aria-live="polite">
          {view === 'cash-runway' ? (cr.ok ? <>
            <dl className="bz-kpis">
              <div className="bz-kpi"><dt>Scenario cash at month {cfInput.months}</dt><dd className={cr.scenarioEnd < 0 ? 'bz-neg' : undefined}>{usd(cr.scenarioEnd)}</dd><small>Baseline {usd(cr.baseEnd)}</small></div>
              <div className="bz-kpi"><dt>Difference from baseline</dt><dd className={cr.difference < 0 ? 'bz-neg' : undefined}>{signed(cr.difference)}</dd><small>at month {cfInput.months}</small></div>
              <div className="bz-kpi"><dt>Monthly net cash flow</dt><dd className={cr.scenarioNet < 0 ? 'bz-neg' : undefined}>{signed(cr.scenarioNet)}</dd><small>Baseline {signed(cr.baseNet)}</small></div>
              <div className="bz-kpi"><dt>First cash shortfall</dt><dd className={`bz-kpi-text${cr.scenarioShortMonth !== null ? ' bz-neg' : ''}`}>{shortfallLabel(cr.scenarioShortMonth)}</dd><small>Baseline: {shortfallLabel(cr.baseShortMonth).toLowerCase()}</small></div>
            </dl>
            <p className="bz-read">{describeCashRunway(cfInput)}</p>
            <section className="bz-panel" aria-labelledby="bz-chart-h">
              <h2 id="bz-chart-h">Cash by month</h2>
              <div className="bz-legend-row" aria-hidden="true"><span><i className="bz-l-base" />Baseline</span><span><i />Scenario</span><span><i className="bz-l-zero" />Zero cash</span></div>
              <div className="bz-chart" role="img" aria-label={`Line chart of baseline and scenario cash from month 0 to month ${cfInput.months}. ${describeCashRunway(cfInput)} The same figures are in the data table below.`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 8, right: 12, bottom: 18, left: 4 }}>
                    <CartesianGrid stroke="#ececee" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#c7c7cc' }} tick={{ fill: '#6e6e73' }} interval="preserveStartEnd" minTickGap={18} label={{ value: 'Month', position: 'insideBottom', offset: -10, fill: '#6e6e73' }} />
                    <YAxis width={60} tickLine={false} axisLine={false} tick={{ fill: '#6e6e73' }} tickFormatter={compact} ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]} />
                    <ReferenceLine y={0} stroke="#b3261e" strokeWidth={1} />
                    <Tooltip formatter={(v: number, name: string) => [usd(v), name]} labelFormatter={m => `Month ${m}`} contentStyle={{ borderRadius: 10, border: '1px solid #e3e3e6', fontSize: 13, boxShadow: '0 8px 24px rgba(0,0,0,.08)' }} />
                    <Line type="linear" dataKey="base" name="Baseline" stroke="#8a8a8f" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="scenario" name="Scenario" stroke="#111111" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="bz-more"><summary>View data table</summary><div className="bz-scroll">
                <table className="bz-table"><caption className="bz-sr">Cash at the end of each month, baseline and scenario</caption><thead><tr><th scope="col">Month</th><th scope="col">Baseline</th><th scope="col">Scenario</th><th scope="col">Difference</th></tr></thead>
                  <tbody>{series.map(r => <tr key={r.month}><th scope="row">{r.month === 0 ? '0 (start)' : r.month}</th><td className={r.base < 0 ? 'bz-neg' : ''}>{usd(r.base)}</td><td className={r.scenario < 0 ? 'bz-neg' : ''}>{usd(r.scenario)}</td><td>{signed(r.scenario - r.base)}</td></tr>)}</tbody></table>
              </div></details>
            </section>
            <section className="bz-panel" aria-labelledby="bz-sens-h">
              <div className="bz-section-head" style={{ marginBottom: 6, alignItems: 'center' }}>
                <div><h2 id="bz-sens-h">If revenue lands differently</h2><p className="bz-hint" style={{ marginTop: 4 }}>The same scenario with the revenue change moved down and up. These are scenarios you set, not forecasts or local benchmarks.</p></div>
                <div className="bz-field" style={{ width: 150 }}><label htmlFor="cf-spread">Range (± points)</label><input id="cf-spread" className="bz-input" type="number" inputMode="decimal" min="0" max="100" step="1" value={spread} onChange={e => setSpread(e.target.value)} aria-invalid={!spreadValid} /></div>
              </div>
              {cases.length ? <div className="bz-scroll"><table className="bz-table"><thead><tr><th scope="col">Scenario</th><th scope="col">Revenue change</th><th scope="col">Monthly net</th><th scope="col">Cash at month {cfInput.months}</th><th scope="col">First shortfall</th></tr></thead>
                <tbody>{cases.map(c => <tr key={c.key} data-entered={c.key === 'entered' || undefined}><th scope="row">{c.label}</th><td>{pct(c.revenueChangePct)}</td><td className={c.net < 0 ? 'bz-neg' : ''}>{signed(c.net)}</td><td className={c.endingCash < 0 ? 'bz-neg' : ''}>{usd(c.endingCash)}</td><td>{c.shortMonth === null ? 'None' : c.shortMonth === 0 ? 'At start' : `Month ${c.shortMonth}`}</td></tr>)}</tbody></table></div>
                : <p className="bz-error">Enter a range between 0 and 100 points.</p>}
              <details className="bz-more"><summary>How this is calculated</summary><div>
                <p>Baseline: cash on hand plus (monthly revenue − monthly costs) for each month.</p>
                <p>Scenario: cash on hand minus any one-time cost, plus (monthly revenue × (1 + revenue change) − monthly costs − added monthly cost) for each month.</p>
                <p>Monthly costs are held constant except for the change you enter. Seasonal swings, costs that rise or fall with sales, taxes, loan payments and the timing of payments are not modeled unless they are already in your numbers.</p>
              </div></details>
            </section>
          </> : <div className="bz-empty" role="status"><h3>Add your numbers to see the comparison.</h3><p>Check the highlighted fields in Assumptions.</p></div>)
          : (ci.ok ? <>
            <dl className="bz-kpis bz-kpis-3">
              <div className="bz-kpi"><dt>Extra orders needed a month</dt><dd>{ci.ordersPerMonth.toLocaleString('en-US')}</dd><small>to cover {money(beInput.extraMonthlyCost)}</small></div>
              <div className="bz-kpi"><dt>Extra orders per open day</dt><dd>{ci.ordersPerDay.toLocaleString('en-US')}</dd><small>rounded up, over {beInput.openDaysPerMonth} days</small></div>
              <div className="bz-kpi"><dt>Added cost per open day</dt><dd>{ci.costPerOpenDay.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</dd><small>before any extra orders</small></div>
            </dl>
            <p className="bz-read">{beInput.extraMonthlyCost === 0 ? 'With no added cost, no extra orders are needed.' : `To cover ${money(beInput.extraMonthlyCost)} a month at ${beInput.contributionPerOrder.toLocaleString('en-US', { style: 'currency', currency: 'USD' })} contribution per order, you need at least ${ci.ordersPerMonth.toLocaleString('en-US')} extra orders a month — about ${ci.ordersPerDay.toLocaleString('en-US')} on each of ${beInput.openDaysPerMonth} open days.`}</p>
            <section className="bz-panel" aria-labelledby="bz-csens-h">
              <h2 id="bz-csens-h">If each order contributes more or less</h2>
              <p className="bz-hint" style={{ marginTop: 4 }}>The same added cost with contribution per order 25% lower and 25% higher. Scenarios, not benchmarks.</p>
              <div className="bz-scroll"><table className="bz-table"><thead><tr><th scope="col">Contribution per order</th><th scope="col">Extra orders a month</th><th scope="col">Per open day</th></tr></thead>
                <tbody>{ci.sensitivity.map((r, i) => <tr key={i} data-entered={i === 1 || undefined}><th scope="row">{r.contributionPerOrder.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 })}{i === 1 ? ' (as entered)' : ''}</th><td>{r.ordersPerMonth.toLocaleString('en-US')}</td><td>{r.ordersPerDay.toLocaleString('en-US')}</td></tr>)}</tbody></table></div>
              <details className="bz-more"><summary>How this is calculated</summary><div>
                <p>Extra orders a month = added monthly cost ÷ contribution per order, rounded up to a whole order.</p>
                <p>Extra orders per open day = added monthly cost ÷ open days ÷ contribution per order, rounded up. Because each day is rounded up, the daily figure times open days can be a little more than the monthly figure.</p>
                <p>This shows orders, not sales dollars: turning orders into revenue would need your price per order, which this tool does not ask for.</p>
              </div></details>
            </section>
          </> : <div className="bz-empty" role="status"><h3>Add your numbers to see the result.</h3><p>Check the highlighted fields in Assumptions.</p></div>)}

          <div className="bz-actions">
            {user ? <button type="button" className="bz-pill bz-pill-line" disabled={!valid || save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save my results'}</button>
              : <Link className="bz-pill bz-pill-line" to={`/auth?redirect=${encodeURIComponent(`/owner-tools?view=${view}`)}`}>Sign in to save my results</Link>}
            <p className="bz-hint">Saving is optional and private to your account.</p>
          </div>
          {notice && <p className="bz-notice" role="status" style={{ marginTop: 0 }}>{notice}</p>}
          <p className="bz-hint">A planning aid based only on the numbers you enter. It is not financial, tax or accounting advice.</p>
        </div>
      </div>

      {user && saved.data && saved.data.length > 0 && <section style={{ marginTop: 44 }} aria-labelledby="bz-saved-h"><h2 id="bz-saved-h">Your saved results</h2><ul style={{ marginTop: 16, borderTop: '1px solid var(--bz-line)' }}>{saved.data.map(s => <li className="bz-company" key={s.id}><h3>{s.tool === 'break_even' ? 'Cost impact' : 'Cash runway'}</h3><p>Saved {new Date(s.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p><div className="bz-actions" style={{ gridColumn: 2, gridRow: '1 / span 2' }}><button type="button" className="bz-pill bz-pill-line" onClick={() => load(s)}>Load</button><button type="button" className="bz-pill bz-pill-line" disabled={remove.isPending} onClick={() => remove.mutate(s.id)}>Delete</button></div></li>)}</ul></section>}
    </div></section><AdvisoryCta />
  </BizShell>;
}
