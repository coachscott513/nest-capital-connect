import { describe, expect, it } from 'vitest';
import { calculatePurchase, monthlyPrincipalInterest, parseAmount } from './purchaseCalculator';

describe('purchase calculator', () => {
  it('matches the published benchmark: $350,000, 20% down, 7.0%, 30 years', () => {
    const r = calculatePurchase({ price: 350000, downPct: 20, ratePct: 7, termYears: 30, annualTaxes: 8400, annualInsurance: 1500 });
    expect(r.loanAmount).toBe(280000);
    expect(Math.round(r.principalInterest)).toBe(1863);
    expect(r.monthlyTaxes).toBe(700);
    expect(r.monthlyInsurance).toBe(125);
    expect(Math.round(r.totalMonthly)).toBe(2688);
  });

  it('divides the loan evenly at a 0% rate', () => {
    expect(monthlyPrincipalInterest(120000, 0, 10)).toBe(1000);
  });

  it('has no loan payment on a cash purchase', () => {
    const r = calculatePurchase({ price: 200000, downPct: 100, ratePct: 7, termYears: 30, annualTaxes: 6000, annualInsurance: 1200 });
    expect(r.loanAmount).toBe(0);
    expect(r.principalInterest).toBe(0);
    expect(r.totalMonthly).toBe(600);
  });

  it('adds condo HOA dues to the monthly total', () => {
    const base = { price: 350000, downPct: 20, ratePct: 7, termYears: 30, annualTaxes: 8400, annualInsurance: 1500 };
    expect(calculatePurchase({ ...base, monthlyHoa: 300 }).totalMonthly - calculatePurchase(base).totalMonthly).toBeCloseTo(300);
  });

  it('reports multifamily cash flow as combined rent minus modeled costs', () => {
    const r = calculatePurchase({ price: 350000, downPct: 20, ratePct: 7, termYears: 30, annualTaxes: 8400, annualInsurance: 1500, monthlyRent: 3000 });
    expect(Math.round(r.cashFlow!)).toBe(312);
  });

  it('rejects out-of-range and non-numeric entries, accepts formatted amounts', () => {
    const rule = { label: 'Down payment', min: 0, max: 100 };
    expect(parseAmount('120', rule).error).toBeTruthy();
    expect(parseAmount('-5', rule).error).toBeTruthy();
    expect(parseAmount('abc', rule).error).toBeTruthy();
    expect(parseAmount('', rule).error).toBeTruthy();
    expect(parseAmount('', { ...rule, optional: true }).value).toBe(0);
    expect(parseAmount('$350,000', { label: 'Price', min: 1000, max: 100000000 }).value).toBe(350000);
  });
});

describe('multifamily rent entry', () => {
  const base = { price: 350000, downPct: 20, ratePct: 7, termYears: 30, annualTaxes: 8400, annualInsurance: 1500 };
  it('shows no cash flow until rent is supplied', () => {
    expect(calculatePurchase(base).cashFlow).toBeUndefined();
  });
  it('treats an explicit zero rent as a valid entry', () => {
    expect(Math.round(calculatePurchase({ ...base, monthlyRent: 0 }).cashFlow!)).toBe(-2688);
  });
});
