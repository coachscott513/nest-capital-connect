// Tier B: deterministic, data-backed static HTML.
//
//   /biz/:slug                         one page per publicly eligible business
//   /companies/towns                   index of every town hub
//   /companies/:town[/all/:page]       every listable profile in a town, numbered pages
//   /companies/:town/:category[/:page] populated town + category hubs
//
// No browser: pure string templating from one paginated read, so thousands of
// pages cost seconds. Titles, descriptions, canonicals, structured data and
// nearby links come from scripts/biz-rules.mjs — the SAME module the app's
// BizPage and CompanyHub import — so the initial HTML and the settled page agree.
// Head tags carry data-biz-static; the app removes them once its own identical
// tags are in place, so a document never ends up with two competing sets.
//
// Hubs use ordinary <a href> links, so every listable profile is reachable from
// the homepage with JavaScript disabled. Discovery flags (is_directory_visible)
// decide hub and nearby membership only; they never change a profile's robots.
//
// Run AFTER `vite build` (dist must exist).

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createClient } from "@supabase/supabase-js";
import { fetchEligibleBusinesses, loadProtectedOverrides } from "./biz-eligibility.mjs";
import {
  ORIGIN, SITE, bizHead, bizKind, bizLocality, bizPhone, bizStreet, buildHubs, categorySlug, clean, hubPath,
  hubSlugFor, hubNameFor, isDirectoryVisible, nearbyHubLinks, pageCount, pageSlice, pickNearby, townWindow,
} from "./biz-rules.mjs";

const DIST = path.resolve("dist");
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://hstoxhgsvzlnwmagxfho.supabase.co";
const SUPABASE_ANON =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  "sb_publishable_8GViBuUBocJtx9Mic94Ubw_335EUqus";

const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ld = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

function assetTags() {
  const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script[^>]+type="module"[^>]*src="\/assets\/[^"]+"[^>]*><\/script>/g)].map((m) => m[0]).join("\n    ");
  const styles = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="\/assets\/[^"]+"[^>]*>/g)].map((m) => m[0]).join("\n    ");
  if (!scripts) throw new Error("no hashed module script found in dist/index.html");
  return { scripts, styles };
}

const S = "data-biz-static";
function page({ title, description, canonical, robots, ogType, image, schemas, body }, { scripts, styles }) {
  return `<!DOCTYPE html>
<html lang="en" class="dark" style="background-color: #0B0B0B;">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" href="/favicon.png" type="image/png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta ${S} name="description" content="${esc(description)}" />
    <meta ${S} name="robots" content="${robots}" />
    <link ${S} rel="canonical" href="${canonical}" />
    <meta ${S} property="og:type" content="${ogType}" />
    <meta ${S} property="og:site_name" content="${SITE}" />
    <meta ${S} property="og:title" content="${esc(title)}" />
    <meta ${S} property="og:description" content="${esc(description)}" />
    <meta ${S} property="og:url" content="${canonical}" />
    <meta ${S} property="og:image" content="${esc(image || `${ORIGIN}/og-image-capital-district.jpg`)}" />
    ${schemas.map((s) => `<script ${S} type="application/ld+json">${ld(s)}</script>`).join("\n    ")}
    ${styles}
    ${scripts}
  </head>
  <body style="background-color: #0B0B0B; color: #FFFFFF; margin: 0;">
    <div id="root"><main ${S} style="min-height:100vh;background:#fff;padding:72px max(22px,calc(50% - 380px));font:17px/1.5 -apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1d1d1f"><style>[data-biz-static] a{color:#111;text-decoration:underline}</style>
${body}
    </main></div>
  </body>
</html>
`;
}

const MAX_STATIC_PAGES = Math.min(Number(process.env.NEST_MAX_STATIC_PAGES) || 20000, 20000);
let generatedPages = 0;
const write = (route, html) => {
  if (++generatedPages > MAX_STATIC_PAGES) throw new Error(`Static page limit ${MAX_STATIC_PAGES} exceeded; stop rather than produce an oversized deployment.`);
  const dir = path.join(DIST, route.replace(/^\//, ""));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html, "utf8");
};

function bizDoc(b, ctx, tags) {
  const head = bizHead(b);
  const hub = hubSlugFor(b);
  const key = hub ? `${hub}|${categorySlug(b)}` : "";
  const nearby = hub ? pickNearby(b, ctx.byHubCat.get(key) || [], undefined, ctx.overrides, townWindow(b, ctx.byHubSlug.get(hub) || [])) : [];
  const links = nearbyHubLinks(b, ctx.categoryHubs.has(key));
  const kind = bizKind(b), phone = bizPhone(b), street = bizStreet(b);
  const facts = [
    kind && `<li>Type: ${esc(kind)}</li>`,
    (street || bizLocality(b)) && `<li>Address: ${esc([street, bizLocality(b), clean(b.zipcode)].filter(Boolean).join(", "))}</li>`,
    phone && `<li>Phone: ${esc(phone)}</li>`,
    clean(b.website) && `<li>Website: ${esc(b.website)}</li>`,
  ].filter(Boolean).join("\n        ");
  const body = `      <p><a href="/">${SITE}</a> › <a href="/local">Companies</a>${hub ? ` › <a href="${hubPath(hub)}">${esc(hubNameFor(hub, b))}</a>` : ""}</p>
      <h1>${esc(b.name)}</h1>
      <p>${esc(head.description)}</p>
      <ul>
        ${facts}
      </ul>
      <h2>Nearby companies</h2>
      ${nearby.length ? `<ul>\n${nearby.map((n) => `        <li><a href="/biz/${esc(n.slug)}">${esc(n.name)}</a>${n.is_verified === true ? " (verified)" : ""}${bizStreet(n) ? ` — ${esc(bizStreet(n))}` : ""}</li>`).join("\n")}\n      </ul>` : ""}
      <p>${links.map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join(" · ")}</p>
      ${b.is_claimable === false ? "" : `<p><a href="/claim-business?slug=${encodeURIComponent(b.slug)}">${b.is_claimed ? "Request access" : "Claim your free profile"}</a></p>`}`;
  return page({ ...head, ogType: "business.business", schemas: [head.schema, head.breadcrumb], body }, tags);
}

const crumbs = (items) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: `${ORIGIN}${x[1]}` })),
});
const pager = (base, total, current) => {
  const n = pageCount(total);
  if (n < 2) return "";
  const links = [];
  for (let p = 1; p <= n; p++) links.push(p === current ? `<strong>${p}</strong>` : `<a href="${base(p)}">${p}</a>`);
  return `      <nav aria-label="Pages"><p>Pages: ${links.join(" ")}</p></nav>`;
};
const profileList = (rows) =>
  `      <ul>\n${rows.map((r) => `        <li><a href="/biz/${esc(r.slug)}">${esc(r.name)}</a>${bizStreet(r) ? ` — ${esc(bizStreet(r))}` : ""}</li>`).join("\n")}\n      </ul>`;

function hubDocs(hubs, tags) {
  let n = 0;
  const robots = "index, follow, max-image-preview:large, max-snippet:-1";
  const total = hubs.reduce((s, h) => s + h.rows.length, 0);
  write("/companies/towns", page({
    title: `Capital District companies by town | ${SITE}`,
    description: `Browse ${total.toLocaleString("en-US")} company profiles across ${hubs.length} Capital District towns and cities, including Albany, Schenectady, Troy, Saratoga Springs and Bethlehem.`,
    canonical: `${ORIGIN}/companies/towns`, robots, ogType: "website",
    schemas: [crumbs([["Home", "/"], ["Companies by town", "/companies/towns"]])],
    body: `      <p><a href="/">${SITE}</a> › <a href="/local">Companies</a></p>
      <h1>Capital District companies by town</h1>
      <p>Every town and city with company profiles. Profiles are free to claim.</p>
      <ul>\n${hubs.map((h) => `        <li><a href="${hubPath(h.slug)}">${esc(h.name)}</a> (${h.rows.length})</li>`).join("\n")}\n      </ul>
      <p><a href="/local">Search all Capital District companies</a> · <a href="/claim-business">Claim your free profile</a></p>`,
  }, tags)); n++;
  for (const h of hubs) {
    const pages = pageCount(h.rows.length);
    for (let p = 1; p <= pages; p++) {
      const route = hubPath(h.slug, null, p);
      write(route, page({
        title: `${h.name} companies${p > 1 ? ` — page ${p}` : ""} | ${SITE}`,
        description: `${h.rows.length.toLocaleString("en-US")} company profiles in ${h.name}, NY with addresses and contact details${p > 1 ? ` (page ${p} of ${pages})` : ""}. Browse by category or claim a free profile.`,
        canonical: `${ORIGIN}${route}`, robots, ogType: "website",
        schemas: [crumbs([["Home", "/"], ["Companies by town", "/companies/towns"], [`${h.name} companies`, hubPath(h.slug)]])],
        body: `      <p><a href="/">${SITE}</a> › <a href="/companies/towns">Companies by town</a></p>
      <h1>${esc(h.name)} companies</h1>
      <p>${h.rows.length.toLocaleString("en-US")} profiles in ${esc(h.name)}, New York.</p>
${h.categories.length ? `      <h2>By category</h2>\n      <ul>\n${h.categories.map((c) => `        <li><a href="${hubPath(h.slug, c.slug)}">${esc(c.name)}</a> (${c.rows.length})</li>`).join("\n")}\n      </ul>\n` : ""}      <h2>All ${esc(h.name)} companies${pages > 1 ? ` — page ${p} of ${pages}` : ""}</h2>
${profileList(pageSlice(h.rows, p))}
${pager((x) => hubPath(h.slug, null, x), h.rows.length, p)}
      <p><a href="/claim-business">Claim your free profile</a> · <a href="/local">Search all Capital District companies</a></p>`,
      }, tags)); n++;
    }
    for (const c of h.categories) {
      const cp = pageCount(c.rows.length);
      for (let p = 1; p <= cp; p++) {
        const route = hubPath(h.slug, c.slug, p);
        write(route, page({
          title: `${c.name} in ${h.name}, NY${p > 1 ? ` — page ${p}` : ""} | ${SITE}`,
          description: `${c.rows.length} ${c.name.toLowerCase()} company profiles in ${h.name}, NY with addresses and contact details${p > 1 ? ` (page ${p} of ${cp})` : ""}.`,
          canonical: `${ORIGIN}${route}`, robots, ogType: "website",
          schemas: [crumbs([["Home", "/"], ["Companies by town", "/companies/towns"], [`${h.name} companies`, hubPath(h.slug)], [c.name, hubPath(h.slug, c.slug)]])],
          body: `      <p><a href="/">${SITE}</a> › <a href="/companies/towns">Companies by town</a> › <a href="${hubPath(h.slug)}">${esc(h.name)}</a></p>
      <h1>${esc(c.name)} in ${esc(h.name)}</h1>
      <p>${c.rows.length} profiles${cp > 1 ? ` — page ${p} of ${cp}` : ""}.</p>
${profileList(pageSlice(c.rows, p))}
${pager((x) => hubPath(h.slug, c.slug, x), c.rows.length, p)}
      <p><a href="${hubPath(h.slug)}">All ${esc(h.name)} companies</a> · <a href="/claim-business">Claim your free profile</a></p>`,
        }, tags)); n++;
      }
    }
  }
  return n;
}

const started = Date.now();
const sb = createClient(SUPABASE_URL, SUPABASE_ANON);
const rows = await fetchEligibleBusinesses(sb);
const { overrides } = loadProtectedOverrides();
const tags = assetTags();
const hubs = buildHubs(rows, overrides);
const byHubCat = new Map();
const categoryHubs = new Set();
for (const h of hubs) {
  for (const b of h.rows) {
    const k = `${h.slug}|${categorySlug(b)}`;
    if (!byHubCat.has(k)) byHubCat.set(k, []);
    byHubCat.get(k).push(b);
  }
  for (const c of h.categories) categoryHubs.add(`${h.slug}|${c.slug}`);
}
const byHubSlug = new Map(hubs.map((h) => [h.slug, [...h.rows].sort((x, y) => x.slug.localeCompare(y.slug))]));
const ctx = { byHubCat, byHubSlug, categoryHubs, overrides };
for (const b of rows) write(`/biz/${b.slug}`, bizDoc(b, ctx, tags));
const hubPages = hubDocs(hubs, tags);

// Reachability report: every page written here that is directory-visible must be linked from a hub.
const linked = new Set(hubs.flatMap((h) => h.rows.map((r) => r.slug)));
const hidden = rows.filter((b) => !isDirectoryVisible(b)).map((b) => b.slug);
const orphans = rows.filter((b) => isDirectoryVisible(b) && !linked.has(b.slug)).map((b) => b.slug);
const REPORT = path.join(process.env.NEST_REPORT_DIR || os.tmpdir(), "nest-hub-report.json");
fs.writeFileSync(REPORT, JSON.stringify({
  generatedAt: new Date().toISOString(), bizPages: rows.length, hubs: hubs.length, hubPages,
  linkedProfiles: linked.size, hiddenFromDirectory: hidden, orphans,
}, null, 2));
console.log(`[prerender-biz] wrote ${rows.length} eligible /biz pages and ${hubPages} hub pages (${hubs.length} towns) in ${((Date.now() - started) / 1000).toFixed(1)}s; linked ${linked.size}, hidden ${hidden.length}, orphans ${orphans.length}${orphans.length ? " -> " + orphans.join(", ") : ""}`);
