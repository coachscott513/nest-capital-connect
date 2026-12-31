import fs from "node:fs";
// Shared public-eligibility contract (pure rules live in ./biz-rules.mjs so the app uses the same ones).
// Shared public-eligibility contract for DB-backed business pages.
// Used by BOTH the sitemap generator and the Tier B static HTML generator so
// sitemap membership and crawler-facing HTML can never drift apart.
//
// A business is publicly eligible when its identity is real and canonical and
// it carries enough verifiable public facts to justify an indexable page:
//   - active, not quarantined, canonical slug present
//   - a real name
//   - a real locality (town_slug or city)
//   - a category
//   - at least one hard contact fact (address, phone or website)
// Thin/synthetic rows fail the floor and stay out of the sitemap and out of
// Tier B output (they remain client-rendered and self-govern their robots).

import { BIZ_SELECT, clean, isSuppressed, hasCanonicalSlug, isEligible } from "./biz-rules.mjs";
export { BIZ_SELECT, isSuppressed, hasCanonicalSlug, isEligible };

// All active rows, paginated, de-duplicated by canonical slug.
async function fetchActiveBusinesses(sb) {
  const pageSize = 1000;
  const seen = new Set();
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await sb
      .from("businesses")
      .select(BIZ_SELECT)
      .eq("is_active", true)
      .order("slug", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`businesses fetch failed: ${error.message}`);
    if (!data || data.length === 0) break;
    for (const b of data) {
      const slug = clean(b.slug).toLowerCase();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      rows.push({ ...b, slug });
    }
    if (data.length < pageSize) break;
  }
  return rows;
}

// SEO-protected /biz/* slugs that must keep their indexable contract.
// Sourced from a repo manifest generated from seo_protected_urls (the table is
// not anon-readable at build time, and only the failing delta matters).
export function loadProtectedOverrides() {
  const file = new URL("./seo-protected-overrides.json", import.meta.url);
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  return {
    overrides: new Set((raw.overrides || []).map((s) => String(s).toLowerCase())),
    hold: raw.resolution_hold || [],
  };
}

// The single source of truth for BOTH sitemap membership and Tier B HTML:
// every publicly-eligible business, plus every SEO-protected /biz/* URL that
// maps to a real, active, non-suppressed record (protected-record override),
// unless a founder-locked override explicitly allows noindex.
export async function fetchEligibleBusinesses(sb, opts = {}) {
  const { includeProtected = true } = opts;
  const active = await fetchActiveBusinesses(sb);
  const { overrides: protectedSlugs, hold } = includeProtected
    ? loadProtectedOverrides()
    : { overrides: new Set(), hold: [] };
  const rows = [];
  const overrides = [];
  const heldProtected = [];
  for (const b of active) {
    if (isSuppressed(b) || !hasCanonicalSlug(b)) continue;
    if (isEligible(b)) {
      rows.push(b);
      continue;
    }
    if (protectedSlugs.has(b.slug) && clean(b.name).length >= 2) {
      rows.push({ ...b, protectedOverride: true });
      overrides.push(b.slug);
    }
  }
  const bySlug = new Set(rows.map((r) => r.slug));
  // Staleness guard: an override slug MUST resolve to a real, active,
  // non-suppressed record. If it stops resolving (deleted, suppressed,
  // re-slugged) we fail the build rather than emit a synthetic identity or
  // silently drop a historically-indexed page.
  const unresolved = [...protectedSlugs].filter((s) => !bySlug.has(s));
  if (unresolved.length) {
    throw new Error(
      `seo-protected-overrides.json is stale — these slugs no longer resolve to a real active business: ${unresolved.join(", ")}. ` +
        `Re-derive the manifest from seo_protected_urls, or remove/relocate the slug. No synthetic page will be generated.`,
    );
  }
  for (const h of hold) heldProtected.push(h.slug);
  rows.stats = { eligible: rows.length - overrides.length, overrides, heldProtected };
  return rows;

}

