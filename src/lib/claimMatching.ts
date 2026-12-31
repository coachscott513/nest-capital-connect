/** Duplicate and branch detection for the free claim lookup. Never decides ownership. */
export interface ClaimCandidate { id: string; name: string; address?: string | null; city?: string | null; }
export type MatchKind = 'same_business' | 'other_location' | 'shared_address' | 'similar_name';
export interface ClaimMatch<T extends ClaimCandidate = ClaimCandidate> { record: T; kind: MatchKind; }

const NAME_NOISE = new Set(['the', 'llc', 'inc', 'co', 'corp', 'company', 'ltd', 'pllc', 'pc', 'llp', 'and', 'of', 'ny', 'new', 'york']);
const STREET_WORDS: Record<string, string> = {
  street: 'st', avenue: 'ave', av: 'ave', road: 'rd', drive: 'dr', boulevard: 'blvd', lane: 'ln', court: 'ct', place: 'pl',
  highway: 'hwy', route: 'rt', rte: 'rt', north: 'n', south: 's', east: 'e', west: 'w', parkway: 'pkwy', circle: 'cir', terrace: 'ter',
};

const clean = (v: string) => v.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const nameTokens = (name: string) => clean(name).split(' ').filter(t => t && !NAME_NOISE.has(t));
export const normalizeName = (name: string) => nameTokens(name).join(' ');

/** "363 Delaware Avenue, Suite 2" → "363 delaware ave" (unit dropped, street words abbreviated). */
export function normalizeStreet(address?: string | null): string {
  if (!address) return '';
  const first = address.split(',')[0];
  const tokens = clean(first).split(' ').filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (/^(suite|ste|unit|apt|floor|fl|bldg|building|rm|room)$/.test(tokens[i])) break;
    out.push(STREET_WORDS[tokens[i]] || tokens[i]);
  }
  return out.join(' ');
}

function nameSimilarity(a: string, b: string): number {
  const A = new Set(nameTokens(a)), B = new Set(nameTokens(b));
  if (!A.size || !B.size) return 0;
  let shared = 0;
  A.forEach(t => { if (B.has(t)) shared++; });
  return shared / Math.min(A.size, B.size);
}

/** Classify directory records against what the person typed. An empty street never counts as an address match. */
export function classifyClaimMatches<T extends ClaimCandidate>(input: { name: string; street?: string }, candidates: T[]): ClaimMatch<T>[] {
  const street = normalizeStreet(input.street);
  const order: MatchKind[] = ['same_business', 'other_location', 'shared_address', 'similar_name'];
  const out: ClaimMatch<T>[] = [];
  for (const record of candidates) {
    const sim = nameSimilarity(input.name, record.name);
    const sameName = sim >= 0.99;
    const recStreet = normalizeStreet(record.address);
    const sameStreet = !!street && !!recStreet && street === recStreet;
    let kind: MatchKind | null = null;
    if (sameName && (sameStreet || !street)) kind = 'same_business';
    else if (sameName) kind = 'other_location';
    else if (sameStreet) kind = 'shared_address';
    else if (sim >= 0.5) kind = 'similar_name';
    if (kind) out.push({ record, kind });
  }
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.record.name.localeCompare(b.record.name));
}

/** A new listing is blocked when the same business already exists at the same address. */
export function blocksNewListing(matches: ClaimMatch[], street?: string): boolean {
  return !!normalizeStreet(street) && matches.some(m => m.kind === 'same_business');
}
