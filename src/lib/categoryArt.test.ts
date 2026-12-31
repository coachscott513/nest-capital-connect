import { describe, expect, it } from 'vitest';
import { assignCategoryArt, categoryArtFor, categoryArtOptions, CATEGORY_ART } from './categoryArt';

const keys = (c?: string | null, s?: string | null) => categoryArtOptions(c, s).map(a => a.key);

describe('category art mapping', () => {
  it('uses the subcategory before the broad category', () => {
    expect(keys('Home Service', 'Farm')[0]).toBe('rural-greenery');
    expect(keys('Coffee shop', 'Coffee roastery')[0]).toBe('coffee-beans-cup');
    expect(keys('Real estate agent', null)[0]).toBe('street-dusk');
  });
  it('keeps coffee and roastery imagery separate from smoothies and juice', () => {
    for (const subcategory of ['Coffee roastery', 'Coffee shop', 'Espresso bar']) {
      expect(keys('Food', subcategory)).toEqual(['coffee-beans-cup']);
    }
    for (const subcategory of ['Smoothie shop', 'Juice bar']) {
      expect(keys('Food', subcategory)).toEqual(['cafe-counter']);
    }
  });
  it('uses only rural greenery for farms, never housing or city views', () => {
    for (const subcategory of ['Farm', 'Orchard', 'Greenhouse']) {
      expect(keys('Home Service', subcategory)).toEqual(['rural-greenery']);
    }
  });
  it('never maps trades, law or auto to food imagery', () => {
    for (const [c, s] of [['Attorney', 'Law firm'], ['Auto', 'Auto repair shop'], ['Electrician', 'Electrician'], ['Dental', 'Dentist']]) {
      expect(keys(c, s)).not.toContain('bar-glassware');
      expect(keys(c, s)).not.toContain('patio-table');
    }
  });
  it('gives unclassified records a neutral regional image', () => {
    expect(keys(null, null)).toContain('rooftops-aerial');
    expect(keys('Other', '')).toContain('autumn-street');
    for (const [c, s] of [[null, null], ['Wholesaler', null], ['Education', 'Preschool'], ['Event venue', null]]) {
      expect(keys(c, s)).not.toContain('river-skyline');
      expect(keys(c, s)).not.toContain('valley-dusk');
    }
  });
  it('is stable for the same record', () => {
    const row = { id: 'a1b2', category: 'Retail', subcategory: 'Gift shop' };
    expect(categoryArtFor(row).key).toBe(categoryArtFor({ ...row }).key);
  });
  it('avoids the same image on neighbouring records when an alternative exists', () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ id: `id-${i}`, category: 'Home Service', subcategory: 'House cleaning service' }));
    const picked = assignCategoryArt(rows).map(a => a.key);
    for (let i = 1; i < picked.length; i++) expect(picked[i]).not.toBe(picked[i - 1]);
  });
  it('every image has a source and a stage colour', () => {
    for (const a of Object.values(CATEGORY_ART)) { expect(a.src).toMatch(/^\//); expect(a.stage).toMatch(/^#/); }
  });
});
