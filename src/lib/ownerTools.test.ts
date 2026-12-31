import { describe, expect, it } from 'vitest';
import { cashFlowScenario, cashFormFromSaved, cashSeries, costFormFromSaved, costImpact, dailyBreakEven, describeCashRunway, niceTicks, planningView, revenueSensitivity, shortfallLabel, toCashInput, CASH_EXAMPLE } from './ownerTools';

describe('daily break-even', () => {
  it('needs 6 extra orders a day for $900 over 25 days at $6 per order', () => {
    const r = dailyBreakEven({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 6 });
    expect(r).toMatchObject({ ok: true, ordersPerDay: 6 });
  });
  it('needs 4 extra orders a day for $600 over 25 days at $6 per order', () => {
    const r = dailyBreakEven({ extraMonthlyCost: 600, openDaysPerMonth: 25, contributionPerOrder: 6 });
    expect(r).toMatchObject({ ok: true, ordersPerDay: 4 });
  });
  it('rounds a partial order up', () => {
    expect(dailyBreakEven({ extraMonthlyCost: 601, openDaysPerMonth: 25, contributionPerOrder: 6 })).toMatchObject({ ordersPerDay: 5 });
  });
  it('rejects zero open days and zero contribution', () => {
    const days = dailyBreakEven({ extraMonthlyCost: 900, openDaysPerMonth: 0, contributionPerOrder: 6 });
    const margin = dailyBreakEven({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 0 });
    expect(days.ok).toBe(false);
    expect(margin.ok).toBe(false);
    if (days.ok === false) expect(days.errors.openDaysPerMonth).toBeTruthy();
    if (margin.ok === false) expect(margin.errors.contributionPerOrder).toBeTruthy();
  });
});

describe('cash-flow scenario', () => {
  it('finds the first month cash runs short in the scenario', () => {
    const r = cashFlowScenario({ startingCash: 10000, monthlyRevenue: 20000, monthlyCosts: 19000, revenueChangePct: -20, addedMonthlyCost: 0, months: 6 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.baseNet).toBe(1000);
      expect(r.scenarioNet).toBe(-3000);
      expect(r.scenarioShortMonth).toBe(4);
      expect(r.baseShortMonth).toBeNull();
      expect(r.rows[5]).toEqual({ month: 6, base: 16000, scenario: -8000 });
    }
  });
  it('rejects an invalid horizon', () => {
    expect(cashFlowScenario({ startingCash: 0, monthlyRevenue: 0, monthlyCosts: 0, revenueChangePct: 0, addedMonthlyCost: 0, months: 0 }).ok).toBe(false);
  });
});

const base = { startingCash: 10000, monthlyRevenue: 20000, monthlyCosts: 19000, revenueChangePct: 0, addedMonthlyCost: 0, months: 6 };

describe('cash runway', () => {
  it('takes a one-time cost from scenario cash once, at month 0', () => {
    const r = cashFlowScenario({ ...base, oneTimeInvestment: 4000 });
    expect(r).toMatchObject({ ok: true, scenarioStart: 6000, baseEnd: 16000, scenarioEnd: 12000, difference: -4000, scenarioNet: 1000 });
    expect(cashSeries({ ...base, oneTimeInvestment: 4000 })[0]).toEqual({ month: 0, base: 10000, scenario: 6000 });
  });
  it('gives the same result for an older saved record with no one-time cost', () => {
    const saved = { startingCash: 10000, monthlyRevenue: 20000, monthlyCosts: 19000, revenueChangePct: -20, addedMonthlyCost: 0, months: 6 };
    const form = cashFormFromSaved(saved);
    expect(form.oneTimeInvestment).toBe('0');
    expect(cashFlowScenario(toCashInput(form))).toMatchObject({ ok: true, scenarioShortMonth: 4, scenarioEnd: -8000 });
    expect(costFormFromSaved({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 6 })).toEqual({ extraMonthlyCost: '900', openDaysPerMonth: '25', contributionPerOrder: '6' });
  });
  it('reports a shortfall at month 0 when starting cash is negative', () => {
    const r = cashFlowScenario({ ...base, startingCash: -500 });
    expect(r).toMatchObject({ ok: true, baseShortMonth: 0, scenarioShortMonth: 0 });
    expect(shortfallLabel(0)).toBe('Short at the start (month 0)');
  });
  it('reports no shortfall when net cash flow is zero or cash lasts to the horizon', () => {
    const flat = cashFlowScenario({ ...base, monthlyCosts: 20000 });
    expect(flat).toMatchObject({ ok: true, baseNet: 0, scenarioShortMonth: null, scenarioEnd: 10000 });
    // 10,000 falling 2,000 a month is exactly 0 at month 5: not below zero until month 6.
    expect(cashFlowScenario({ ...base, monthlyCosts: 22000, months: 5 })).toMatchObject({ scenarioShortMonth: null, scenarioEnd: 0 });
    expect(cashFlowScenario({ ...base, monthlyCosts: 22000, months: 6 })).toMatchObject({ scenarioShortMonth: 6 });
    expect(shortfallLabel(null)).toBe('No shortfall within the modeled period');
  });
  it('rejects blank, non-finite and out-of-range inputs', () => {
    const blank = cashFlowScenario(toCashInput({ ...CASH_EXAMPLE, monthlyRevenue: '', months: '2.5' }));
    expect(blank.ok).toBe(false);
    if (blank.ok === false) { expect(blank.errors.monthlyRevenue).toBeTruthy(); expect(blank.errors.months).toBeTruthy(); }
    expect(cashFlowScenario({ ...base, revenueChangePct: -101 }).ok).toBe(false);
    expect(cashFlowScenario({ ...base, revenueChangePct: Infinity }).ok).toBe(false);
    expect(cashFlowScenario({ ...base, oneTimeInvestment: -1 }).ok).toBe(false);
    expect(cashSeries({ ...base, months: 0 })).toEqual([]);
    expect(describeCashRunway({ ...base, months: 0 })).toBe('');
  });
  it('compares downside, entered and upside revenue scenarios and clamps at -100%', () => {
    const s = revenueSensitivity({ ...base, revenueChangePct: -15 }, 10);
    expect(s.map(c => c.revenueChangePct)).toEqual([-25, -15, -5]);
    expect(s.map(c => c.net)).toEqual([-4000, -2000, 0]);
    expect(s.map(c => c.shortMonth)).toEqual([3, 6, null]);
    expect(revenueSensitivity({ ...base, revenueChangePct: -95 }, 10)[0].revenueChangePct).toBe(-100);
    expect(revenueSensitivity(base, NaN)).toEqual([]);
  });
  it('describes the calculated change in plain words', () => {
    expect(describeCashRunway({ ...base, revenueChangePct: -20 })).toBe('With these changes, the scenario ends $24,000 below the baseline after 6 months. Cash first falls below zero in month 4. The baseline does not run short.');
    expect(describeCashRunway(base)).toContain('ends at the same cash as the baseline');
  });
});

describe('cost impact', () => {
  it('shows monthly and per-day orders together for 900 / 25 / 6', () => {
    const r = costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 6 });
    expect(r).toMatchObject({ ok: true, ordersPerMonth: 150, ordersPerDay: 6, costPerOpenDay: 36 });
    if (r.ok) expect(r.sensitivity).toEqual([
      { contributionPerOrder: 4.5, ordersPerMonth: 200, ordersPerDay: 8 },
      { contributionPerOrder: 6, ordersPerMonth: 150, ordersPerDay: 6 },
      { contributionPerOrder: 7.5, ordersPerMonth: 120, ordersPerDay: 5 },
    ]);
  });
  it('rejects zero contribution, zero days and fractional days without dividing by zero', () => {
    expect(costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 0 }).ok).toBe(false);
    expect(costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 0, contributionPerOrder: 6 }).ok).toBe(false);
    const frac = costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 22.5, contributionPerOrder: 6 });
    expect(frac.ok).toBe(false);
    if (frac.ok === false) expect(frac.errors.openDaysPerMonth).toBe('Enter a whole number of open days.');
    expect(costImpact({ extraMonthlyCost: NaN, openDaysPerMonth: 25, contributionPerOrder: 6 }).ok).toBe(false);
  });
  it('needs no extra orders when the added cost is zero', () => {
    expect(costImpact({ extraMonthlyCost: 0, openDaysPerMonth: 25, contributionPerOrder: 6 })).toMatchObject({ ordersPerMonth: 0, ordersPerDay: 0 });
  });
});

describe('planning view from the URL', () => {
  it('defaults to cash runway and selects cost impact only when asked', () => {
    expect(planningView(null)).toBe('cash-runway');
    expect(planningView('anything')).toBe('cash-runway');
    expect(planningView('cost-impact')).toBe('cost-impact');
  });
});

describe('chart axis ticks', () => {
  it('uses round steps that include zero and cover the data', () => {
    expect(niceTicks([10000, 22000, -14000])).toEqual([-20000, -10000, 0, 10000, 20000, 30000]);
    expect(niceTicks([10000, 16000])).toEqual([0, 5000, 10000, 15000, 20000]);
    expect(niceTicks([0, 0])).toEqual([0, 1]);
    expect(niceTicks([NaN, 500])).toEqual([0, 100, 200, 300, 400, 500]);
  });
});

describe('cost impact contribution precision', () => {
  const finiteResult = (r: ReturnType<typeof costImpact>) => r.ok === false || [r.ordersPerMonth, r.ordersPerDay, r.costPerOpenDay, ...r.sensitivity.flatMap(x => [x.contributionPerOrder, x.ordersPerMonth, x.ordersPerDay])].every(Number.isFinite);
  it('rejects a contribution below one cent or in fractional cents', () => {
    for (const c of [0.001, 0.005, 0.015, 6.005]) {
      const r = costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: c });
      expect(r.ok).toBe(false);
      if (r.ok === false) expect(r.errors.contributionPerOrder).toBe('Enter a contribution of at least $0.01, in whole cents.');
    }
  });
  it('divides by the exact scaled contribution at $0.01', () => {
    const r = costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 0.01 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.sensitivity.map(x => x.contributionPerOrder)).toEqual([0.0075, 0.01, 0.0125]);
      expect(r.sensitivity.map(x => x.ordersPerMonth)).toEqual([120000, 90000, 72000]);
      expect(r.sensitivity.map(x => x.ordersPerDay)).toEqual([4800, 3600, 2880]);
    }
  });
  it('keeps the default $6 example unchanged', () => {
    const r = costImpact({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 6 });
    expect(r).toMatchObject({ ok: true, ordersPerMonth: 150, ordersPerDay: 6 });
    if (r.ok) expect(r.sensitivity.map(x => [x.contributionPerOrder, x.ordersPerMonth, x.ordersPerDay])).toEqual([[4.5, 200, 8], [6, 150, 6], [7.5, 120, 5]]);
  });
  it('never returns a non-finite figure', () => {
    for (const c of [0.001, 0.004, 0.01, 0.03, 6, 1e-320, Number.MAX_VALUE, Infinity, NaN])
      for (const cost of [0, 900, Number.MAX_VALUE])
        expect(finiteResult(costImpact({ extraMonthlyCost: cost, openDaysPerMonth: 25, contributionPerOrder: c }))).toBe(true);
  });
  it('leaves the legacy daily break-even contract alone', () => {
    expect(dailyBreakEven({ extraMonthlyCost: 900, openDaysPerMonth: 25, contributionPerOrder: 0.001 })).toMatchObject({ ok: true, ordersPerDay: 36000 });
  });
});
