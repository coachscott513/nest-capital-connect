import { describe, expect, it } from 'vitest';
import { milesBetween, withinRadius } from './geo';

describe('radar radius', () => {
  const delmar = { lat: 42.622, lng: -73.8326 };
  it('measures Delmar to Glenmont at about three miles', () => {
    const d = milesBetween(delmar, { lat: 42.5959, lng: -73.7743 });
    expect(d).toBeGreaterThan(3);
    expect(d).toBeLessThan(4);
  });
  it('keeps only items with valid coordinates inside 3 miles', () => {
    const items = [
      { id: 'near', latitude: 42.63, longitude: -73.82 },
      { id: 'far', latitude: 42.8, longitude: -73.9 },
      { id: 'missing', latitude: null, longitude: null },
      { id: 'zero', latitude: 0, longitude: 0 },
    ];
    expect(withinRadius(items, delmar).map(i => i.id)).toEqual(['near']);
  });
});
