import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { calculatePurchase, parseAmount, type FieldRule, type PropertyKind } from '@/lib/purchaseCalculator';

type FieldKey = 'price' | 'downPct' | 'ratePct' | 'annualTaxes' | 'annualInsurance' | 'monthlyRent' | 'monthlyHoa';

interface FieldDef extends FieldRule {
  key: FieldKey;
  prefix?: string;
  suffix?: string;
  hint?: string;
}

const BASE_FIELDS: FieldDef[] = [
  { key: 'price', label: 'Purchase price', min: 1000, max: 100000000, prefix: '$' },
  { key: 'downPct', label: 'Down payment', min: 0, max: 100, suffix: '%', hint: 'Enter 100 for a cash purchase.' },
  { key: 'ratePct', label: 'Interest rate', min: 0, max: 25, suffix: '%' },
  { key: 'annualTaxes', label: 'Annual school & property taxes', min: 0, max: 1000000, prefix: '$', hint: 'Combined school, town/city and county bills.' },
  { key: 'annualInsurance', label: 'Annual insurance', min: 0, max: 250000, prefix: '$' },
];
const RENT_FIELD: FieldDef = { key: 'monthlyRent', label: 'Total monthly rent', min: 0, max: 1000000, prefix: '$', optional: true, hint: 'All units combined. Enter it to see cash flow; 0 is allowed.' };
const HOA_FIELD: FieldDef = { key: 'monthlyHoa', label: 'Monthly HOA', min: 0, max: 50000, prefix: '$', optional: true, hint: 'Optional.' };

interface TabDef {
  kind: PropertyKind;
  label: string;
  fields: FieldDef[];
  terms: number[];
  defaults: Record<string, string> & { term: string };
  note: string;
}

const TABS: TabDef[] = [
  {
    kind: 'single', label: 'Single Family', fields: BASE_FIELDS, terms: [30, 20, 15],
    defaults: { price: '350,000', downPct: '20', ratePct: '7', annualTaxes: '8,400', annualInsurance: '1,500', term: '30' },
    note: 'Principal, interest, taxes and insurance only. Utilities, maintenance and closing costs are not included.',
  },
  {
    kind: 'multi', label: '2–4 Unit Multifamily', fields: [...BASE_FIELDS, RENT_FIELD], terms: [30, 20, 15],
    defaults: { price: '350,000', downPct: '20', ratePct: '7', annualTaxes: '8,400', annualInsurance: '1,500', monthlyRent: '', term: '30' },
    note: 'Cash flow is combined rent minus principal, interest, taxes and insurance. It excludes repairs, vacancy, owner-paid utilities, water and sewer, management, capital reserves and closing costs.',
  },
  {
    kind: 'condo', label: 'Condo / Townhome', fields: [...BASE_FIELDS, HOA_FIELD], terms: [30, 20, 15],
    defaults: { price: '350,000', downPct: '20', ratePct: '7', annualTaxes: '8,400', annualInsurance: '1,500', monthlyHoa: '', term: '30' },
    note: 'HOA dues are added to the monthly total when entered. Special assessments, utilities and maintenance are not included.',
  },
  {
    kind: 'land', label: 'Rural Land',
    fields: BASE_FIELDS.map(f => f.key === 'annualInsurance' ? { ...f, optional: true, hint: 'Optional — liability coverage, if any.' } : f),
    terms: [30, 20, 15, 10, 5],
    defaults: { price: '350,000', downPct: '20', ratePct: '7', annualTaxes: '8,400', annualInsurance: '', term: '30' },
    note: 'Land financing varies by lender and is often shorter than a home mortgage. Set the loan term, down payment and rate to the terms you were quoted. Surveys, well, septic and site work are not included.',
  },
];

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

type TabState = Record<string, string>;

export default function PurchaseCalculator() {
  const uid = useId();
  const [active, setActive] = useState(0);
  const [values, setValues] = useState<TabState[]>(() => TABS.map(t => ({ ...t.defaults })));
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = TABS[active];
  const state = values[active];

  const set = (key: string, value: string) =>
    setValues(prev => prev.map((v, i) => (i === active ? { ...v, [key]: value } : v)));

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = TABS.length - 1;
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = active === last ? 0 : active + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = active === 0 ? last : active - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    if (next < 0) return;
    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const parsed = Object.fromEntries(tab.fields.map(f => [f.key, parseAmount(state[f.key] ?? '', f)])) as Record<FieldKey, { value?: number; error?: string }>;
  const valid = tab.fields.every(f => parsed[f.key].error === undefined);
  const termYears = Number(state.term);
  const rentEntered = tab.kind === 'multi' && (state.monthlyRent ?? '').trim() !== '';
  const result = valid
    ? calculatePurchase({
        price: parsed.price.value!, downPct: parsed.downPct.value!, ratePct: parsed.ratePct.value!, termYears,
        annualTaxes: parsed.annualTaxes.value!, annualInsurance: parsed.annualInsurance.value!,
        monthlyHoa: tab.kind === 'condo' ? parsed.monthlyHoa.value : undefined,
        monthlyRent: rentEntered ? parsed.monthlyRent.value : undefined,
      })
    : null;
  const show = (n: number | undefined) => (result && n !== undefined ? money(n) : '—');
  const isCash = !!result && result.loanAmount === 0;
  const panelId = `${uid}-panel`;

  return (
    <div className="hp-calc">
      <div className="hp-calc-tabs" role="tablist" aria-label="Property type">
        {TABS.map((t, i) => (
          <button key={t.kind} ref={node => { tabRefs.current[i] = node; }} type="button" role="tab" id={`${uid}-tab-${t.kind}`}
            aria-selected={i === active} aria-controls={panelId} tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)} onKeyDown={onTabKey}>{t.label}</button>
        ))}
      </div>
      <div className="hp-calc-panel" role="tabpanel" id={panelId} aria-labelledby={`${uid}-tab-${tab.kind}`}>
        <form className="hp-calc-form" noValidate onSubmit={event => event.preventDefault()}>
          {tab.fields.map(f => {
            const id = `${uid}-${tab.kind}-${f.key}`;
            const error = parsed[f.key].error;
            const describedBy = [f.hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
            return (
              <div className="hp-field" key={id}>
                <label htmlFor={id}>{f.label}</label>
                <div className="hp-input" data-invalid={error ? 'true' : undefined}>
                  {f.prefix && <span aria-hidden>{f.prefix}</span>}
                  <input id={id} type="text" inputMode="decimal" autoComplete="off" value={state[f.key] ?? ''}
                    onChange={event => set(f.key, event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy}/>
                  {f.suffix && <span aria-hidden>{f.suffix}</span>}
                </div>
                {f.hint && <p className="hp-hint" id={`${id}-hint`}>{f.hint}</p>}
                {error && <p className="hp-error" id={`${id}-error`}>{error}</p>}
              </div>
            );
          })}
          <div className="hp-field">
            <label htmlFor={`${uid}-${tab.kind}-term`}>Loan term</label>
            <div className="hp-input">
              <select id={`${uid}-${tab.kind}-term`} value={state.term} onChange={event => set('term', event.target.value)}>
                {tab.terms.map(years => <option key={years} value={years}>{years}-year amortization</option>)}
              </select>
            </div>
          </div>
        </form>
        <div className="hp-calc-result" aria-live="polite">
          <p className="hp-calc-kicker">Estimated monthly cost</p>
          <p className="hp-calc-total">{show(result?.totalMonthly)}<span>/mo</span></p>
          {!valid && <p className="hp-error" role="status">Fix the highlighted fields to see an estimate.</p>}
          <dl>
            <div><dt>Down payment</dt><dd>{show(result?.downPayment)}</dd></div>
            <div><dt>Loan amount</dt><dd>{isCash ? 'Cash purchase' : show(result?.loanAmount)}</dd></div>
            <div><dt>Principal &amp; interest</dt><dd>{show(result?.principalInterest)}</dd></div>
            <div><dt>Taxes</dt><dd>{show(result?.monthlyTaxes)}</dd></div>
            <div><dt>Insurance</dt><dd>{show(result?.monthlyInsurance)}</dd></div>
            {tab.kind === 'condo' && <div><dt>HOA</dt><dd>{show(result?.monthlyHoa)}</dd></div>}
            {tab.kind === 'multi' && <div><dt>Total monthly rent</dt><dd>{rentEntered ? show(parsed.monthlyRent.value) : '—'}</dd></div>}
            {tab.kind === 'multi' && rentEntered && (
              <div className="hp-calc-flow" data-negative={result && result.cashFlow! < 0 ? 'true' : undefined}>
                <dt>Monthly cash flow</dt>
                <dd>{result ? `${result.cashFlow! < 0 ? '−' : ''}${money(Math.abs(result.cashFlow!))}` : '—'}</dd>
              </div>
            )}
            {tab.kind === 'multi' && !rentEntered && (
              <div className="hp-calc-prompt"><dt>Monthly cash flow</dt><dd>Enter total monthly rent to see cash flow.</dd></div>
            )}
          </dl>
          <p className="hp-calc-note">{tab.note}</p>
          <p className="hp-calc-note">An estimate for planning — not a loan offer, tax assessment or insurance quote.</p>
        </div>
      </div>
    </div>
  );
}
