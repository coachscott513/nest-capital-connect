import { describe, expect, it } from 'vitest';
import { cashFlowScenario, dailyBreakEven } from './ownerTools';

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
