/** Pure purchase-cost math for the homepage calculator and its benchmark. */
export type PropertyKind = 'single' | 'multi' | 'condo' | 'land';

export interface PurchaseInput {
  price: number;
  downPct: number;
  ratePct: number;
  termYears: number;
  annualTaxes: number;
  annualInsurance: number;
  monthlyHoa?: number;
  monthlyRent?: number;
}

export interface PurchaseResult {
  downPayment: number;
  loanAmount: number;
  principalInterest: number;
  monthlyTaxes: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  totalMonthly: number;
  /** Combined rent minus the modeled monthly costs; only when rent is supplied. */
  cashFlow?: number;
}

/** Fixed-rate amortized payment; handles cash purchases and 0% rates. */
export function monthlyPrincipalInterest(loanAmount: number, ratePct: number, termYears: number): number {
  if (!(loanAmount > 0) || !(termYears > 0)) return 0;
  const months = Math.round(termYears * 12);
  const monthlyRate = ratePct / 100 / 12;
  if (monthlyRate === 0) return loanAmount / months;
  return (loanAmount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
}

export function calculatePurchase(input: PurchaseInput): PurchaseResult {
  const downPayment = (input.price * input.downPct) / 100;
  const loanAmount = Math.max(0, input.price - downPayment);
  const principalInterest = monthlyPrincipalInterest(loanAmount, input.ratePct, input.termYears);
  const monthlyTaxes = input.annualTaxes / 12;
  const monthlyInsurance = input.annualInsurance / 12;
  const monthlyHoa = input.monthlyHoa ?? 0;
  const totalMonthly = principalInterest + monthlyTaxes + monthlyInsurance + monthlyHoa;
  return {
    downPayment,
    loanAmount,
    principalInterest,
    monthlyTaxes,
    monthlyInsurance,
    monthlyHoa,
    totalMonthly,
    cashFlow: input.monthlyRent === undefined ? undefined : input.monthlyRent - totalMonthly,
  };
}

export interface FieldRule {
  label: string;
  min: number;
  max: number;
  optional?: boolean;
}

/** Parses a typed amount ("350,000", "$1,500", "7.0") and enforces its range. */
export function parseAmount(raw: string, rule: FieldRule): { value?: number; error?: string } {
  const cleaned = raw.replace(/[$,%\s]/g, '');
  if (cleaned === '') return rule.optional ? { value: 0 } : { error: `Enter ${rule.label.toLowerCase()}.` };
  if (!/^\d*\.?\d+$|^\d+\.$/.test(cleaned)) return { error: `${rule.label} must be a number.` };
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return { error: `${rule.label} must be a number.` };
  if (value < rule.min || value > rule.max) {
    const fmt = (n: number) => n.toLocaleString('en-US');
    return { error: `${rule.label} must be between ${fmt(rule.min)} and ${fmt(rule.max)}.` };
  }
  return { value };
}
