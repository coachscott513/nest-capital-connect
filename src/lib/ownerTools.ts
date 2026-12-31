/** Pure owner-tool math. Nothing here stores, logs or transmits what a visitor types. */
export interface BreakEvenInput { extraMonthlyCost: number; openDaysPerMonth: number; contributionPerOrder: number; }
export type BreakEvenResult =
  | { ok: true; ordersPerDay: number; ordersPerMonth: number; costPerOpenDay: number }
  | { ok: false; errors: Partial<Record<keyof BreakEvenInput, string>> };

const finite = (n: number) => typeof n === 'number' && Number.isFinite(n);

/** Extra orders needed per open day = ceil(extra monthly cost ÷ open days ÷ contribution per order). */
export function dailyBreakEven(input: BreakEvenInput): BreakEvenResult {
  const errors: Partial<Record<keyof BreakEvenInput, string>> = {};
  if (!finite(input.extraMonthlyCost) || input.extraMonthlyCost < 0) errors.extraMonthlyCost = 'Enter the extra monthly cost (0 or more).';
  if (!finite(input.openDaysPerMonth) || input.openDaysPerMonth <= 0) errors.openDaysPerMonth = 'Enter at least 1 open day per month.';
  else if (input.openDaysPerMonth > 31) errors.openDaysPerMonth = 'A month has at most 31 open days.';
  if (!finite(input.contributionPerOrder) || input.contributionPerOrder <= 0) errors.contributionPerOrder = 'Contribution per order must be more than 0.';
  if (Object.keys(errors).length) return { ok: false, errors };
  const costPerOpenDay = input.extraMonthlyCost / input.openDaysPerMonth;
  // Guard against binary rounding pushing an exact answer up by one.
  const ordersPerDay = Math.ceil(costPerOpenDay / input.contributionPerOrder - 1e-9) || 0;
  return { ok: true, ordersPerDay, ordersPerMonth: ordersPerDay * input.openDaysPerMonth, costPerOpenDay };
}

export interface CashFlowInput {
  startingCash: number; monthlyRevenue: number; monthlyCosts: number;
  /** Percent change applied to revenue in the scenario, e.g. -15. */
  revenueChangePct: number;
  /** Extra fixed cost added each month in the scenario. */
  addedMonthlyCost: number;
  months: number;
  /** Optional one-time scenario spend taken from cash at month 0. Absent in older saved records, where it is 0. */
  oneTimeInvestment?: number;
}
export interface CashFlowMonth { month: number; base: number; scenario: number }
export type CashFlowResult =
  | {
      ok: true; rows: CashFlowMonth[]; baseNet: number; scenarioNet: number; lowestScenario: number;
      /** First month (0 = today) in which cash is below zero, or null when it never is within the horizon. */
      scenarioShortMonth: number | null; baseShortMonth: number | null;
      /** Cash at month 0 after any one-time scenario spend. */
      scenarioStart: number; baseEnd: number; scenarioEnd: number; difference: number;
    }
  | { ok: false; errors: Partial<Record<keyof CashFlowInput, string>> };

export function cashFlowScenario(input: CashFlowInput): CashFlowResult {
  const errors: Partial<Record<keyof CashFlowInput, string>> = {};
  if (!finite(input.startingCash)) errors.startingCash = 'Enter cash on hand.';
  if (!finite(input.monthlyRevenue) || input.monthlyRevenue < 0) errors.monthlyRevenue = 'Enter monthly revenue (0 or more).';
  if (!finite(input.monthlyCosts) || input.monthlyCosts < 0) errors.monthlyCosts = 'Enter monthly costs (0 or more).';
  if (!finite(input.revenueChangePct) || input.revenueChangePct < -100 || input.revenueChangePct > 500) errors.revenueChangePct = 'Enter a change between -100% and 500%.';
  if (!finite(input.addedMonthlyCost) || input.addedMonthlyCost < 0) errors.addedMonthlyCost = 'Enter an added monthly cost (0 or more).';
  if (!Number.isInteger(input.months) || input.months < 1 || input.months > 36) errors.months = 'Choose 1 to 36 months.';
  const oneTime = input.oneTimeInvestment ?? 0;
  if (!finite(oneTime) || oneTime < 0) errors.oneTimeInvestment = 'Enter a one-time cost (0 or more).';
  if (Object.keys(errors).length) return { ok: false, errors };
  const scenarioStart = input.startingCash - oneTime;
  const baseNet = input.monthlyRevenue - input.monthlyCosts;
  const scenarioNet = input.monthlyRevenue * (1 + input.revenueChangePct / 100) - input.monthlyCosts - input.addedMonthlyCost;
  const rows: CashFlowMonth[] = [];
  let baseShortMonth: number | null = input.startingCash < 0 ? 0 : null, scenarioShortMonth: number | null = scenarioStart < 0 ? 0 : null;
  for (let m = 1; m <= input.months; m++) {
    const base = input.startingCash + baseNet * m, scenario = scenarioStart + scenarioNet * m;
    if (base < 0 && baseShortMonth === null) baseShortMonth = m;
    if (scenario < 0 && scenarioShortMonth === null) scenarioShortMonth = m;
    rows.push({ month: m, base, scenario });
  }
  const last = rows[rows.length - 1];
  return {
    ok: true, rows, baseNet, scenarioNet, lowestScenario: Math.min(scenarioStart, ...rows.map(r => r.scenario)), scenarioShortMonth, baseShortMonth,
    scenarioStart, baseEnd: last.base, scenarioEnd: last.scenario, difference: last.scenario - last.base,
  };
}

/** Month 0 (today) plus every modeled month, for charts and tables. */
export function cashSeries(input: CashFlowInput): CashFlowMonth[] {
  const r = cashFlowScenario(input);
  return r.ok ? [{ month: 0, base: input.startingCash, scenario: r.scenarioStart }, ...r.rows] : [];
}

export interface SensitivityCase { key: 'downside' | 'entered' | 'upside'; label: string; revenueChangePct: number; net: number; endingCash: number; shortMonth: number | null }

/** The entered scenario re-run with the revenue change moved down and up by `spreadPts` percentage points. Scenarios, not forecasts. */
export function revenueSensitivity(input: CashFlowInput, spreadPts: number): SensitivityCase[] {
  if (!finite(spreadPts) || spreadPts < 0 || spreadPts > 100) return [];
  const clamp = (n: number) => Math.min(500, Math.max(-100, n));
  const cases: [SensitivityCase['key'], string, number][] = [
    ['downside', 'Downside', clamp(input.revenueChangePct - spreadPts)],
    ['entered', 'As entered', input.revenueChangePct],
    ['upside', 'Upside', clamp(input.revenueChangePct + spreadPts)],
  ];
  const out: SensitivityCase[] = [];
  for (const [key, label, pct] of cases) {
    const r = cashFlowScenario({ ...input, revenueChangePct: pct });
    if (!r.ok) return [];
    out.push({ key, label, revenueChangePct: pct, net: r.scenarioNet, endingCash: r.scenarioEnd, shortMonth: r.scenarioShortMonth });
  }
  return out;
}

export const shortfallLabel = (month: number | null) => month === null ? 'No shortfall within the modeled period' : month === 0 ? 'Short at the start (month 0)' : `Month ${month}`;

/** One plain sentence describing what the entered change does. States only what the model calculates. */
export function describeCashRunway(input: CashFlowInput): string {
  const r = cashFlowScenario(input);
  if (!r.ok) return '';
  const months = `${input.months} month${input.months === 1 ? '' : 's'}`;
  const diff = r.difference === 0
    ? `ends at the same cash as the baseline after ${months}`
    : `ends ${money(Math.abs(r.difference))} ${r.difference < 0 ? 'below' : 'above'} the baseline after ${months}`;
  const short = r.scenarioShortMonth === null ? 'Cash stays at or above zero for the whole modeled period.'
    : r.scenarioShortMonth === 0 ? 'Cash is below zero from the start.'
    : `Cash first falls below zero in month ${r.scenarioShortMonth}.`;
  const base = r.baseShortMonth !== null && r.scenarioShortMonth === null ? ' The baseline runs short; this scenario does not.'
    : r.baseShortMonth === null && r.scenarioShortMonth !== null ? ' The baseline does not run short.' : '';
  return `With these changes, the scenario ${diff}. ${short}${base}`;
}

export interface CostImpactRow { contributionPerOrder: number; ordersPerMonth: number; ordersPerDay: number }
export type CostImpactResult =
  | { ok: true; ordersPerMonth: number; ordersPerDay: number; costPerOpenDay: number; sensitivity: CostImpactRow[] }
  | { ok: false; errors: Partial<Record<keyof BreakEvenInput, string>> };

const wholeUp = (n: number) => Math.ceil(n - 1e-9) || 0;

/**
 * Extra orders needed to cover an added monthly cost: for the month, and per open day (the
 * existing daily break-even). Open days must be a whole number. Sensitivity re-runs the same
 * math with contribution per order 25% lower and higher.
 */
export function costImpact(input: BreakEvenInput): CostImpactResult {
  const r = dailyBreakEven(input);
  if (r.ok === false) return r;
  if (!Number.isInteger(input.openDaysPerMonth)) return { ok: false, errors: { openDaysPerMonth: 'Enter a whole number of open days.' } };
  const c = input.contributionPerOrder, cents = c * 100;
  if (c < 0.01 || Math.abs(cents - Math.round(cents)) > 1e-6) return { ok: false, errors: { contributionPerOrder: 'Enter a contribution of at least $0.01, in whole cents.' } };
  // Sensitivity divides by the exact scaled contribution; only the label is formatted, never the denominator.
  const row = (per: number): CostImpactRow => ({
    contributionPerOrder: per,
    ordersPerMonth: wholeUp(input.extraMonthlyCost / per),
    ordersPerDay: wholeUp(input.extraMonthlyCost / input.openDaysPerMonth / per),
  });
  const sensitivity = [0.75, 1, 1.25].map(f => row(+(c * f).toPrecision(12)));
  const ordersPerMonth = wholeUp(input.extraMonthlyCost / c);
  if (![ordersPerMonth, r.ordersPerDay, r.costPerOpenDay, ...sensitivity.flatMap(x => [x.contributionPerOrder, x.ordersPerMonth, x.ordersPerDay])].every(Number.isFinite))
    return { ok: false, errors: { contributionPerOrder: 'These numbers are too large or too small to calculate.' } };
  return { ok: true, ordersPerMonth, ordersPerDay: r.ordersPerDay, costPerOpenDay: r.costPerOpenDay, sensitivity };
}

/** Form values (strings) from a saved record. Older records have no one-time cost; it loads as 0. */
const str = (v: unknown, fallback = '') => typeof v === 'number' && Number.isFinite(v) ? String(v) : fallback;
export const CASH_EXAMPLE = { startingCash: '10000', monthlyRevenue: '20000', monthlyCosts: '19000', revenueChangePct: '-15', addedMonthlyCost: '0', oneTimeInvestment: '0', months: '12' };
export const COST_EXAMPLE = { extraMonthlyCost: '900', openDaysPerMonth: '25', contributionPerOrder: '6' };
export type CashForm = typeof CASH_EXAMPLE;
export type CostForm = typeof COST_EXAMPLE;
export function cashFormFromSaved(inputs: unknown): CashForm {
  const i = (inputs && typeof inputs === 'object' ? inputs : {}) as Record<string, unknown>;
  return {
    startingCash: str(i.startingCash), monthlyRevenue: str(i.monthlyRevenue), monthlyCosts: str(i.monthlyCosts), revenueChangePct: str(i.revenueChangePct),
    addedMonthlyCost: str(i.addedMonthlyCost), oneTimeInvestment: str(i.oneTimeInvestment, '0'), months: str(i.months),
  };
}
export function costFormFromSaved(inputs: unknown): CostForm {
  const i = (inputs && typeof inputs === 'object' ? inputs : {}) as Record<string, unknown>;
  return { extraMonthlyCost: str(i.extraMonthlyCost), openDaysPerMonth: str(i.openDaysPerMonth), contributionPerOrder: str(i.contributionPerOrder) };
}
/** Blank or non-numeric text becomes NaN so validation reports it instead of treating it as 0. */
export const parseAmount = (v: string) => v.trim() === '' ? NaN : Number(v);
export const toCashInput = (f: CashForm): CashFlowInput => ({
  startingCash: parseAmount(f.startingCash), monthlyRevenue: parseAmount(f.monthlyRevenue), monthlyCosts: parseAmount(f.monthlyCosts), revenueChangePct: parseAmount(f.revenueChangePct),
  addedMonthlyCost: parseAmount(f.addedMonthlyCost), oneTimeInvestment: parseAmount(f.oneTimeInvestment), months: parseAmount(f.months),
});
export const toCostInput = (f: CostForm): BreakEvenInput => ({ extraMonthlyCost: parseAmount(f.extraMonthlyCost), openDaysPerMonth: parseAmount(f.openDaysPerMonth), contributionPerOrder: parseAmount(f.contributionPerOrder) });
export type PlanningView = 'cash-runway' | 'cost-impact';
export const planningView = (value?: string | null): PlanningView => value === 'cost-impact' ? 'cost-impact' : 'cash-runway';


export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** Round axis ticks (1, 2, 2.5 or 5 × a power of ten) that always include zero and cover every value. */
export function niceTicks(values: number[], target = 5): number[] {
  const vals = values.filter(v => Number.isFinite(v));
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  if (min === max) return [0, 1];
  const raw = (max - min) / target, pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * pow).find(st => st >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let i = Math.floor(min / step); i <= Math.ceil(max / step); i++) out.push(+(i * step).toPrecision(12) || 0);
  return out;
}
