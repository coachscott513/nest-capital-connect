import { describe, expect, it } from 'vitest';
import { blocksNewListing, classifyClaimMatches, normalizeName, normalizeStreet } from './claimMatching';

const records = [
  { id: '1', name: 'Perfect Blend Café, LLC', address: '376 Delaware Avenue', city: 'Delmar' },
  { id: '2', name: 'Perfect Blend Cafe', address: '9 Main St', city: 'Glenmont' },
  { id: '3', name: 'Delmar Opticians', address: '376 Delaware Ave, Suite 2', city: 'Delmar' },
  { id: '4', name: 'Blend Yoga', address: '1 Kenwood Ave', city: 'Delmar' },
];

describe('claim matching', () => {
  it('normalizes names and streets', () => {
    expect(normalizeName('The Perfect Blend Café, LLC')).toBe('perfect blend cafe');
    expect(normalizeStreet('376 Delaware Avenue, Suite 2')).toBe('376 delaware ave');
    expect(normalizeStreet('376 Delaware Ave Unit B')).toBe('376 delaware ave');
  });
  it('tells the same business from a branch and a shared address', () => {
    const m = classifyClaimMatches({ name: 'Perfect Blend Cafe', street: '376 Delaware Ave' }, records);
    expect(m.map(x => [x.record.id, x.kind])).toEqual([['1', 'same_business'], ['2', 'other_location'], ['3', 'shared_address'], ['4', 'similar_name']]);
  });
  it('blocks a new listing only for the same business at the same address', () => {
    const exact = classifyClaimMatches({ name: 'Perfect Blend Cafe', street: '376 Delaware Avenue' }, records);
    const branch = classifyClaimMatches({ name: 'Perfect Blend Cafe', street: '50 Elm Ave' }, records);
    expect(blocksNewListing(exact, '376 Delaware Avenue')).toBe(true);
    expect(blocksNewListing(branch, '50 Elm Ave')).toBe(false);
    expect(branch.every(x => x.kind !== 'same_business')).toBe(true);
  });
});
