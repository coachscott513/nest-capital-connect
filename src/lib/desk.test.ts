import { describe, expect, it } from 'vitest';
import { contactValueError, needsAuthorizedReview, PREMISES_SERVICES } from './desk';

describe('private desk rules', () => {
  it('offers exactly the four approved premises routes', () => {
    expect(PREMISES_SERVICES.map(s => s.key)).toEqual(['sell_business_or_building', 'lease_renewal', 'second_location', 'valuation']);
  });
  it('holds Yes or Unsure on representation or an accepted offer for authorized review', () => {
    expect(needsAuthorizedReview('no', 'no')).toBe(false);
    expect(needsAuthorizedReview('yes', 'no')).toBe(true);
    expect(needsAuthorizedReview('unsure', 'no')).toBe(true);
    expect(needsAuthorizedReview('no', 'yes')).toBe(true);
    expect(needsAuthorizedReview('no', 'unsure')).toBe(true);
  });
  it('requires a chosen channel and a matching contact detail', () => {
    expect(contactValueError('', 'a@b.co')).toBeTruthy();
    expect(contactValueError('email', 'not-an-email')).toBeTruthy();
    expect(contactValueError('email', 'owner@example.com')).toBeNull();
    expect(contactValueError('text', '518')).toBeTruthy();
    expect(contactValueError('call', '(518) 555-0100')).toBeNull();
  });
});
