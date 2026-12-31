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
  const ordersPerDay = Math.ceil(costPerOpenDay / input.contributionPerOrder - 1e-9);
  return { ok: true, ordersPerDay, ordersPerMonth: ordersPerDay * input.openDaysPerMonth, costPerOpenDay };
}

export interface CashFlowInput {
  startingCash: number; monthlyRevenue: number; monthlyCosts: number;
  /** Percent change applied to revenue in the scenario, e.g. -15. */
  revenueChangePct: number;
  /** Extra fixed cost added each month in the scenario. */
  addedMonthlyCost: number;
  months: number;
}
export interface CashFlowMonth { month: number; base: number; scenario: number }
export type CashFlowResult =
  | { ok: true; rows: CashFlowMonth[]; baseNet: number; scenarioNet: number; lowestScenario: number; scenarioShortMonth: number | null; baseShortMonth: number | null }
  | { ok: false; errors: Partial<Record<keyof CashFlowInput, string>> };

export function cashFlowScenario(input: CashFlowInput): CashFlowResult {
  const errors: Partial<Record<keyof CashFlowInput, string>> = {};
  if (!finite(input.startingCash)) errors.startingCash = 'Enter cash on hand.';
  if (!finite(input.monthlyRevenue) || input.monthlyRevenue < 0) errors.monthlyRevenue = 'Enter monthly revenue (0 or more).';
  if (!finite(input.monthlyCosts) || input.monthlyCosts < 0) errors.monthlyCosts = 'Enter monthly costs (0 or more).';
  if (!finite(input.revenueChangePct) || input.revenueChangePct < -100 || input.revenueChangePct > 500) errors.revenueChangePct = 'Enter a change between -100% and 500%.';
  if (!finite(input.addedMonthlyCost) || input.addedMonthlyCost < 0) errors.addedMonthlyCost = 'Enter an added monthly cost (0 or more).';
  if (!Number.isInteger(input.months) || input.months < 1 || input.months > 36) errors.months = 'Choose 1 to 36 months.';
  if (Object.keys(errors).length) return { ok: false, errors };
  const baseNet = input.monthlyRevenue - input.monthlyCosts;
  const scenarioNet = input.monthlyRevenue * (1 + input.revenueChangePct / 100) - input.monthlyCosts - input.addedMonthlyCost;
  const rows: CashFlowMonth[] = [];
  let baseShortMonth: number | null = null, scenarioShortMonth: number | null = null;
  for (let m = 1; m <= input.months; m++) {
    const base = input.startingCash + baseNet * m, scenario = input.startingCash + scenarioNet * m;
    if (base < 0 && baseShortMonth === null) baseShortMonth = m;
    if (scenario < 0 && scenarioShortMonth === null) scenarioShortMonth = m;
    rows.push({ month: m, base, scenario });
  }
  return { ok: true, rows, baseNet, scenarioNet, lowestScenario: Math.min(input.startingCash, ...rows.map(r => r.scenario)), scenarioShortMonth, baseShortMonth };
}

export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
