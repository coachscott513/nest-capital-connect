// Pure, browser-safe rules shared by the sitemap generator, the static HTML
// generator (scripts/prerender-biz.mjs) and the app (BizPage, company hubs).
// One source for: public eligibility, directory visibility, hub grouping, and
// each profile's title, description, canonical, structured data and nearby links,
// so the initial HTML and the settled page can never disagree.
//
// No Node-only imports here: this file is bundled into the browser app.

export const ORIGIN = "https://www.capitaldistrictnest.com";
export const SITE = "Capital District Nest";
export const HUB_PAGE_SIZE = 100;
/** A town/category hub needs at least this many profiles; smaller groups stay reachable through the town's full list. */
export const MIN_CATEGORY_HUB = 3;
export const NEARBY_LIMIT = 6;

export const BIZ_SELECT =
  "id, slug, name, category, subcategory, town_slug, town_name, city, state, zipcode, address, phone, website, email, description, long_description, plan_tier, is_claimed, is_verified, is_active, quarantine_status, record_status, eligibility_state, verification_status, contact_status, latitude, longitude, hero_image_url, logo_url, rating, review_count, facebook, instagram, linkedin, is_directory_visible, is_claimable, updated_at";

/** Light columns for hub lists and nearby links. */
export const HUB_SELECT =
  "id, slug, name, category, subcategory, town_slug, town_name, city, address, phone, website, is_verified, is_active, quarantine_status, record_status, is_directory_visible";

export const clean = (v) => (typeof v === "string" ? v.trim() : "");

export const isSuppressed = (b) =>
  b.is_active === false ||
  (clean(b.record_status) && clean(b.record_status) !== "active") ||
  (clean(b.quarantine_status) && clean(b.quarantine_status) !== "none");

const BAD_SLUG = /^(undefined|null|test|example|new|edit|admin|index)$/i;

export const hasCanonicalSlug = (b) => {
  const s = clean(b.slug).toLowerCase();
  return !!s && s.length >= 2 && s.length <= 120 && !BAD_SLUG.test(s) && !s.includes("/");
};

// Public eligibility floor. A missing website, phone or description alone never
// excludes a record: any ONE hard contact fact is enough.
export function isEligible(b) {
  if (!b || isSuppressed(b) || !hasCanonicalSlug(b)) return false;
  if (clean(b.name).length < 2) return false;
  if (!clean(b.town_slug) && !clean(b.city)) return false;
  if (!clean(b.category)) return false;
  return !!(clean(b.address) || clean(b.phone) || clean(b.website));
}

/** Discovery flag only. Never read by robots, canonical or sitemap rules. */
export const isDirectoryVisible = (b) => b.is_directory_visible !== false;

export const slugify = (s) =>
  String(s ?? "")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

// ── Hub grouping: verified municipality mapping by town slug (never postal-city text) ──
export const HUB_GROUPS = {
  bethlehem: { name: "Bethlehem", towns: ["delmar", "bethlehem", "delmar-bethlehem", "slingerlands"] },
  "location-pending": { name: "Municipality pending", towns: ["unknown", "capital-district"] },
};
const TOWN_TO_GROUP = Object.fromEntries(
  Object.entries(HUB_GROUPS).flatMap(([hub, g]) => g.towns.map((t) => [t, hub])),
);
const RESERVED_HUBS = new Set(["towns", "all", "unknown", "capital-district"]);

export function hubSlugFor(b) {
  const town = clean(b.town_slug).toLowerCase();
  // Missing municipality is explicitly labelled, never assigned to Bethlehem or a postal city.
  if (!town || town === "unknown" || town === "capital-district") return "location-pending";
  if (RESERVED_HUBS.has(town) || !/^[a-z0-9-]{2,80}$/.test(town)) return null;
  return TOWN_TO_GROUP[town] || town;
}
export const hubTownSlugs = (hub) => HUB_GROUPS[hub]?.towns || [hub];
const titleCase = (s) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const hubNameFor = (hub, sample) => HUB_GROUPS[hub]?.name || clean(sample?.town_name) || titleCase(hub);

export const categorySlug = (b) => slugify(clean(b.category));
export const hubPath = (hub, category, page) => {
  const p = Number(page) > 1 ? Number(page) : 0;
  if (category) return `/companies/${hub}/${category}${p ? `/${p}` : ""}`;
  return `/companies/${hub}${p ? `/all/${p}` : ""}`;
};

const byName = (a, b) =>
  clean(a.name).localeCompare(clean(b.name), "en", { sensitivity: "base" }) || clean(a.slug).localeCompare(clean(b.slug));

/** A record that gets its own static page: the eligibility floor, or a reviewed SEO-protected override. */
export const hasPublicPage = (b, overrides) =>
  isEligible(b) ||
  (!!overrides && overrides.has(clean(b.slug).toLowerCase()) && !isSuppressed(b) && hasCanonicalSlug(b) && clean(b.name).length >= 2);

/** Rows a hub may list: has a public page AND is directory-visible AND maps to a town hub. */
export const isHubListable = (b, overrides) => hasPublicPage(b, overrides) && isDirectoryVisible(b) && !!hubSlugFor(b);

/** Group listable rows into town hubs and populated category hubs. Deterministic order. */
export function buildHubs(rows, overrides) {
  const hubs = new Map();
  for (const b of rows) {
    if (!isHubListable(b, overrides)) continue;
    const slug = hubSlugFor(b);
    let h = hubs.get(slug);
    if (!h) { h = { slug, name: hubNameFor(slug, b), rows: [], cats: new Map() }; hubs.set(slug, h); }
    h.rows.push(b);
    const cs = categorySlug(b);
    if (cs && cs !== "all") {
      let c = h.cats.get(cs);
      if (!c) { c = { slug: cs, name: clean(b.category), rows: [] }; h.cats.set(cs, c); }
      c.rows.push(b);
    }
  }
  const out = [];
  for (const h of hubs.values()) {
    h.rows.sort(byName);
    const categories = [...h.cats.values()].filter((c) => c.rows.length >= MIN_CATEGORY_HUB)
      .sort((a, b) => a.name.localeCompare(b.name));
    categories.forEach((c) => c.rows.sort(byName));
    out.push({ slug: h.slug, name: h.name, rows: h.rows, categories });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
export const pageCount = (n) => Math.max(1, Math.ceil(n / HUB_PAGE_SIZE));
export const pageSlice = (rows, page) => rows.slice((page - 1) * HUB_PAGE_SIZE, page * HUB_PAGE_SIZE);

// ── Profile facts ────────────────────────────────────────────────────────────
const GENERIC_KIND = /^(other|service|home service|local business|business)$/i;
/** The most specific honest label on the record; never a guess. */
export function bizKind(b) {
  const sub = clean(b.subcategory), cat = clean(b.category);
  if (sub && !GENERIC_KIND.test(sub)) return sub;
  if (cat && !GENERIC_KIND.test(cat)) return cat;
  return "";
}
export const bizStreet = (b) => clean(b.address).split(",")[0].trim();
export const bizTown = (b) => clean(b.town_name) || clean(b.city);
export function bizLocality(b) {
  const city = clean(b.city), town = clean(b.town_name);
  const place = city && town && city.toLowerCase() !== town.toLowerCase() ? `${city} (${town})` : city || town;
  return [place, clean(b.state) || "NY"].filter(Boolean).join(", ");
}
export const bizCanonical = (b) => `${ORIGIN}/biz/${clean(b.slug).toLowerCase()}`;

/** Name, then the street that tells branches apart, then the place. */
export function bizTitle(b) {
  const street = bizStreet(b);
  const where = [street, clean(b.city) || clean(b.town_name), clean(b.state) || "NY"].filter(Boolean).join(", ");
  return `${clean(b.name)} — ${where} | ${SITE}`;
}

const digits = (p) => String(p ?? "").replace(/\D/g, "");
export function bizPhone(b) {
  const d = digits(b.phone);
  if (!d) return "";
  const status = clean(b.contact_status);
  if (status === "missing" || status === "needs_verification") return "";
  const n = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  if (n.length !== 10 || /^(\d)\1{9}$/.test(n) || n.startsWith("555")) return "";
  return clean(b.phone);
}

export function bizDescription(b) {
  const own = clean(b.description) || clean(b.long_description);
  if (own.length > 60) return own.replace(/\s+/g, " ").slice(0, 300);
  const kind = bizKind(b);
  const street = bizStreet(b);
  const zip = clean(b.zipcode);
  const lead = `${clean(b.name)} is ${kind ? `listed as ${/^[aeiou]/i.test(kind) ? "an" : "a"} ${kind.toLowerCase()}` : "a local business"}${street ? ` at ${street}` : ""} in ${bizLocality(b)}${zip ? ` ${zip}` : ""}.`;
  const phone = bizPhone(b);
  const town = bizTown(b);
  return `${lead}${phone ? ` Phone ${phone}.` : ""} See the address, contact details and other ${town || "local"} companies on ${SITE}.`;
}

const canAssertRichClaims = (b) => {
  const e = clean(b.eligibility_state) || "registry_only";
  const v = clean(b.verification_status) || "registry_candidate";
  return e !== "registry_only" || v === "owner_verified" || v === "editorially_verified";
};
const absUrl = (u) => (/^https?:\/\//i.test(u) ? u : `${ORIGIN}${u.startsWith("/") ? "" : "/"}${u}`);
/** A real image on the record only; category art and the site share image are never asserted as the business. */
export const bizImage = (b) => {
  const raw = clean(b.hero_image_url) || clean(b.logo_url);
  return raw ? absUrl(raw) : "";
};

/** LocalBusiness built only from facts on the record and shown on the page. */
export function bizSchema(b) {
  const url = bizCanonical(b);
  const rich = canAssertRichClaims(b);
  const phone = bizPhone(b);
  const image = bizImage(b);
  const lat = Number(b.latitude), lng = Number(b.longitude);
  const same = [b.website, b.facebook, b.instagram, b.linkedin].map(clean).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: clean(b.name),
    url,
    ...(image && { image }),
    ...(clean(b.description).length > 60 && { description: clean(b.description).slice(0, 300) }),
    ...(phone && { telephone: phone }),
    address: {
      "@type": "PostalAddress",
      ...(bizStreet(b) && { streetAddress: bizStreet(b) }),
      ...((clean(b.city) || clean(b.town_name)) && { addressLocality: clean(b.city) || clean(b.town_name) }),
      addressRegion: clean(b.state) || "NY",
      ...(clean(b.zipcode) && { postalCode: clean(b.zipcode) }),
      addressCountry: "US",
    },
    ...(Number.isFinite(lat) && Number.isFinite(lng) && lat && lng && { geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng } }),
    ...(rich && same.length && { sameAs: same }),
    ...(rich && Number(b.rating) > 0 && Number(b.review_count) > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: Number(b.rating), reviewCount: Number(b.review_count) },
    }),
    ...(bizKind(b) && { additionalType: bizKind(b) }),
  };
}

export function bizBreadcrumb(b) {
  const hub = hubSlugFor(b);
  const items = [
    { name: "Home", item: `${ORIGIN}/` },
    { name: "Capital District companies", item: `${ORIGIN}/local` },
    ...(hub ? [{ name: `${hubNameFor(hub, b)} companies`, item: `${ORIGIN}${hubPath(hub)}` }] : []),
    { name: clean(b.name), item: bizCanonical(b) },
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, ...x })),
  };
}

/** Everything both renderers need for one profile head. */
export function bizHead(b) {
  return {
    title: bizTitle(b),
    description: bizDescription(b),
    canonical: bizCanonical(b),
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    image: bizImage(b),
    schema: bizSchema(b),
    breadcrumb: bizBreadcrumb(b),
  };
}

const normName = (n) => clean(n).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Nearby companies for a profile: same town hub and same category, verified first, then a
 * rotating window after the current slug so links spread across the whole group. Excludes the
 * current business, hidden records and same-name duplicates. `rows` are candidates from the
 * same hub + category (any order). Verification is never implied: callers label only
 * `is_verified === true` rows as verified.
 */
export function pickNearby(b, rows, limit = NEARBY_LIMIT, overrides, townRows = []) {
  const hub = hubSlugFor(b);
  const cat = categorySlug(b);
  if (!hub) return [];
  const self = clean(b.slug).toLowerCase();
  const seen = new Set([normName(b.name)]);
  const usable = (r) => clean(r.slug).toLowerCase() !== self && isHubListable(r, overrides) && hubSlugFor(r) === hub;
  const pool = rows.filter((r) => usable(r) && categorySlug(r) === cat).sort((x, y) => clean(x.slug).localeCompare(clean(y.slug)));
  const start = pool.findIndex((r) => clean(r.slug).toLowerCase() > self);
  const rotated = start <= 0 ? pool : [...pool.slice(start), ...pool.slice(0, start)];
  const ordered = [...rotated.filter((r) => r.is_verified === true), ...rotated.filter((r) => r.is_verified !== true)];
  const out = [];
  const take = (list, cap) => {
    for (const r of list) {
      if (out.length >= cap) break;
      const k = normName(r.name);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(r);
    }
  };
  take(ordered, limit);
  // Too few in the same category: fill from the same town, in the order given by townWindow().
  if (out.length < NEARBY_MIN) take(townRows.filter(usable), NEARBY_MIN);
  return out;
}

/** Below this many same-category neighbours, other companies from the same town fill the list. */
export const NEARBY_MIN = 3;
export const NEARBY_TOWN_WINDOW = 30;
/** The same-town fallback window: the next slugs after the current one, wrapping to the start of the town. */
export function townWindow(b, sortedHubRows) {
  const self = clean(b.slug).toLowerCase();
  let i = sortedHubRows.findIndex((r) => clean(r.slug).toLowerCase() > self);
  if (i < 0) i = sortedHubRows.length;
  return [...sortedHubRows.slice(i, i + NEARBY_TOWN_WINDOW), ...sortedHubRows.slice(0, Math.min(i, NEARBY_TOWN_WINDOW))];
}

/** Town and category links shown with (or instead of) nearby companies. */
export function nearbyHubLinks(b, categoryHubExists) {
  const hub = hubSlugFor(b);
  if (!hub) return [{ href: "/local", label: "All Capital District companies" }];
  const name = hubNameFor(hub, b);
  const links = [{ href: hubPath(hub), label: `All ${name} companies` }];
  const cs = categorySlug(b);
  if (cs && categoryHubExists) links.unshift({ href: hubPath(hub, cs), label: `${clean(b.category)} in ${name}` });
  return links;
}
