// Read-only address regression check. Compares the generated sitemap set and the build output
// with the owner's URL baseline (scripts/fixtures/nest-url-baseline.csv) plus the extra paths
// Google reported as indexed. Never writes the sitemap and never contacts a search engine.
//
// Usage: node scripts/check-url-baseline.mjs [distDir] [previousSitemap.xml]
import fs from "node:fs";
import path from "node:path";

const ORIGIN = "https://www.capitaldistrictnest.com";
const dist = process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : null;
const before = process.argv[3];
const norm = (u) => (u.replace(ORIGIN, "").replace(/\/+$/, "") || "/");
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

const EXTRA_INDEXED = [
  "/living-in/albany/downtown-albany", "/homes/search/albany", "/businesses", "/reviews", "/towns/clifton-park-new",
  "/listings/137a-elsmere-ave-delmar-ny", "/investment-analyzer", "/living-in/wilton", "/investor/saratoga-multi-unit-market",
  "/living-in/berne", "/living-in/fort-plain", "/markets/clifton-park-single-family-homes", "/living-in/albany/warehouse-district",
  "/cash-flow-report", "/listings/22-lavery-drive-delmar",
];
const INDEXED_OUTSIDE_BUILD = ["/biz/wrow-am-albany-sozfkw3o", "/biz/csx-car-shop-vdvdu1ws", "/biz/princetown-xl97r5gk"];
const PROTECTED_EXAMPLES = ["/biz/central-park-deli-and-grocery-gdfbqatw", "/biz/lighthouse-liquor-troy-518-235-4702", "/biz/leckonby-s-plumbing-and-drain-cleaning-ygmr9tbq", "/biz/the-merriam-insurance-agency-sllz5w9e"];

const csv = fs.readFileSync(new URL("./fixtures/nest-url-baseline.csv", import.meta.url), "utf8").trim().split(/\r?\n/);
const head = csv[0].split(",");
const baseline = csv.slice(1).map((l) => { const c = l.split(","); return Object.fromEntries(head.map((h, i) => [h, c[i] ?? ""])); });
const basePaths = new Map(baseline.map((r) => [norm(r.url), r]));

const dir = dist || path.resolve("public");
const index = fs.readFileSync(path.join(dir, "sitemap.xml"), "utf8");
const files = locs(index).map((u) => path.basename(u));
const sets = Object.fromEntries(files.map((f) => [f, locs(fs.readFileSync(path.join(dir, f), "utf8")).map(norm)]));
const all = Object.values(sets).flat();
const now = new Set(all);
const dupes = all.filter((p, i) => all.indexOf(p) !== i);
const prev = before && fs.existsSync(before) ? new Set(locs(fs.readFileSync(before, "utf8")).map(norm)) : null;

const group = (rows) => rows.reduce((m, r) => ((m[r] = (m[r] || 0) + 1), m), {});
const missing = [...basePaths.keys()].filter((p) => !now.has(p));
const missingRows = missing.map((p) => basePaths.get(p));
const distinct = new Set([...basePaths.keys(), ...EXTRA_INDEXED]);
const html = (p) => dist && fs.existsSync(path.join(dist, p === "/" ? "" : p.slice(1), "index.html"));

const report = {
  baseline: { urls: basePaths.size, byGroup: group(baseline.map((r) => r.route_group)), protected: baseline.filter((r) => r.seo_protected === "yes").length, byBuildStatus: group(baseline.map((r) => r.business_build_status || "n/a")) },
  distinctAddressesCompared: distinct.size,
  sitemap: { files: Object.fromEntries(Object.entries(sets).map(([f, s]) => [f, s.length])), total: all.length, unique: now.size, duplicates: dupes.length },
  baselineMissingFromSitemap: { count: missing.length, byGroup: group(missingRows.map((r) => r.route_group)), byBuildStatus: group(missingRows.map((r) => r.business_build_status || "n/a")), protectedMissing: missingRows.filter((r) => r.seo_protected === "yes").map((r) => norm(r.url)), sample: missing.slice(0, 60) },
  newSinceBaseline: { count: [...now].filter((p) => !basePaths.has(p)).length, biz: [...now].filter((p) => !basePaths.has(p) && p.startsWith("/biz/")).length, hubs: [...now].filter((p) => !basePaths.has(p) && p.startsWith("/companies/")).length },
  ...(prev && { previousSitemap: { urls: prev.size, lostNow: [...prev].filter((p) => !now.has(p)), addedNow: [...now].filter((p) => !prev.has(p)).length } }),
  extraIndexedPaths: EXTRA_INDEXED.map((p) => ({ path: p, inSitemap: now.has(p), ...(dist && { staticHtml: html(p) }) })),
  indexedOutsideStaticBuild: INDEXED_OUTSIDE_BUILD.map((p) => ({ path: p, inSitemap: now.has(p), ...(dist && { staticHtml: html(p) }) })),
  protectedExamples: PROTECTED_EXAMPLES.map((p) => ({ path: p, inSitemap: now.has(p), ...(dist && { staticHtml: html(p) }) })),
};
console.log(JSON.stringify(report, null, 2));
if (dupes.length) { console.error("duplicate sitemap URLs"); process.exit(1); }
