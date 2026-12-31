import { describe, expect, it } from 'vitest';
import { DEFAULT_MARKET, findSubmarket, marketDirectoryFilter, resolveMarket } from './config';

describe('Bethlehem market geography', () => {
 it('scopes Delmar by its mailing city, not the combined town filter',()=>{
  expect(marketDirectoryFilter(DEFAULT_MARKET,'delmar')).toEqual({townSlugs:['delmar','bethlehem','delmar-bethlehem','slingerlands'],cities:['Delmar'],street:undefined});
 });
 it('uses postal cities for Glenmont, Selkirk and Slingerlands',()=>{
  for(const name of ['Glenmont','Selkirk','Slingerlands']) expect(marketDirectoryFilter(DEFAULT_MARKET,name.toLowerCase()).cities).toEqual([name]);
 });
 it('explains the narrower Elsmere Avenue postal-city match',()=>{
  expect(marketDirectoryFilter(DEFAULT_MARKET,'elsmere').street).toBe('Elsmere');
  expect(findSubmarket(DEFAULT_MARKET,'elsmere')?.note).toContain('Delmar mailing address');
 });
 it('defaults to the existing market without inventing another region',()=>{
  expect(resolveMarket('/companies').regionSlug).toBe('capital-district');
  expect(DEFAULT_MARKET.features.radarDelivery).toBe(false);
 });
});

describe('editorial editions', () => {
 it('keeps Bethlehem live and the four cities upcoming, each opening live directory results',()=>{
  expect(DEFAULT_MARKET.editions.map(e=>[e.slug,e.status,e.path])).toEqual([
   ['bethlehem','live','/companies'],['albany','upcoming','/companies/albany'],['schenectady','upcoming','/companies/schenectady'],
   ['troy','upcoming','/companies/troy'],['saratoga-springs','upcoming','/companies/saratoga-springs'],
  ]);
 });
});
