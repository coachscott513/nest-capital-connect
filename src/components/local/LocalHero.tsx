import { Link, useSearchParams } from "react-router-dom";
import { Search, Building2 } from "lucide-react";
import heroImg from "@/assets/local-hero-mainstreet.jpg";
import { CAPITAL_DISTRICT_COUNTIES } from "@/data/capitalDistrictCounties";
import { normalizeLocalSearch } from "@/lib/redundantGeoSearch";

const CHIPS = [
  { label: "Restaurants & Taverns", q: "Restaurant" },
  { label: "Contractors", q: "Contractor" },
  { label: "Healthcare", q: "Healthcare" },
  { label: "Dental", q: "Dental" },
  { label: "Wellness", q: "Wellness" },
  { label: "Finance", q: "Financial Advisor" },
  { label: "Real Estate", q: "Real Estate" },
  { label: "Auto", q: "Auto" },
];

const track = (action: string, payload: Record<string, unknown> = {}) => {
  if (typeof window !== "undefined" && (window as any).gtag) {
    (window as any).gtag("event", action, {
      source_location: "local_hero",
      page_path: window.location.pathname,
      ...payload,
    });
  }
};

const scrollToDirectory = () => {
  const el = document.getElementById("directory");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
};

const ALL_TOWNS = CAPITAL_DISTRICT_COUNTIES.flatMap((c) => c.towns);

const titleize = (value: string) =>
  value
    .replace(/[-_]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/** Resolve a `town` query value (slug or display name) to its real label. */
const townLabel = (raw: string) => {
  const norm = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const match = ALL_TOWNS.find(
    (t) => t.slug === norm || t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") === norm,
  );
  return match?.name ?? titleize(raw);
};

const LocalHero = () => {
  const [params] = useSearchParams();
  const town = params.get("town")?.trim() ?? "";
  const category = params.get("category")?.trim() ?? "";
  const search = normalizeLocalSearch(params.get("search") ?? params.get("q") ?? "", Boolean(town));
  const isFiltered = Boolean(town || category || search);

  /* ── Filtered state: a compact, premium town/category header ──
     One eyebrow, one H1, one line of subcopy, then results.       */
  if (isFiltered) {
    const place = town ? townLabel(town) : "";
    const cat = category ? titleize(category) : "";
    const heading = cat
      ? `${cat} in ${place || "the Capital District"}`
      : place
        ? `Businesses & services in ${place}`
        : "Local businesses & services";

    return (
      <section className="bz-intro" style={{ paddingBottom: 8 }}>
        <div className="bz-wrap">
          <p className="bz-eyebrow">Local directory</p>
          <h1>{heading}</h1>
          <p className="bz-lede">Find local businesses, home services, professionals and everyday essentials.</p>
          {search && <p className="bz-status" style={{ marginTop: 10 }}>Matching “{search}”</p>}
        </div>
      </section>
    );
  }

  /* ── Unfiltered /local: centered title, actions and categories, then a shallow photo band ── */
  return (
    <>
      <section className="bz-intro">
        <div className="bz-wrap">
          <p className="bz-eyebrow">Local directory</p>
          <h1>Discover local businesses.</h1>
          <p className="bz-lede">
            Restaurants, contractors, healthcare, finance, real estate services,
            and local experts across the Capital District.
          </p>
          <div className="bz-actions">
            <button
              type="button"
              onClick={() => {
                track("local_hero_cta_click", { cta: "search_businesses" });
                scrollToDirectory();
              }}
              className="bz-pill"
            >
              <Search aria-hidden /> Search Businesses
            </button>
            <Link
              to="/claim-business"
              onClick={() => track("local_hero_cta_click", { cta: "claim_business" })}
              className="bz-pill bz-pill-line"
            >
              <Building2 aria-hidden /> Claim Your Business
            </Link>
          </div>
          <div className="bz-chips">
            {CHIPS.map((c) => (
              <Link
                key={c.label}
                to={`/local?category=${encodeURIComponent(c.q)}`}
                onClick={() => track("local_hero_chip_click", { category: c.label })}
                className="bz-chip"
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="bz-intro-media" aria-hidden="true">
          <img src={heroImg} alt="" width={1920} height={1080} decoding="async" style={{ objectPosition: "60% 72%" }} />
        </div>
      </section>

      {/* Owner strip */}
      <section className="bz-cool" aria-label="For business owners">
        <div className="bz-wrap bz-owner-strip">
          <div>
            <p className="bz-eyebrow">For owners</p>
            <p className="bz-owner-line">Own a local business? Claim, update, or feature your profile.</p>
          </div>
          <div className="bz-actions">
            <button
              type="button"
              onClick={() => {
                track("local_hero_cta_click", { cta: "find_my_business" });
                scrollToDirectory();
              }}
              className="bz-go"
            >
              Find My Business
            </button>
            <Link
              to="/claim-business"
              onClick={() => track("local_hero_cta_click", { cta: "claim_business_strip" })}
              className="bz-go"
            >
              Claim Profile
            </Link>
            <Link
              to="/pricing"
              onClick={() => track("local_hero_cta_click", { cta: "featured_placement" })}
              className="bz-go"
            >
              Request Featured Placement
            </Link>
          </div>
        </div>
      </section>
    </>
  );
};

export default LocalHero;
