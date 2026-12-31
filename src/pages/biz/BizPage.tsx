import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HUB_SELECT, MIN_CATEGORY_HUB, NEARBY_MIN, NEARBY_TOWN_WINDOW, PROTECTED_OVERRIDES, bizHead, bizStreet, categorySlug, hubSlugFor, hubTownSlugs, isHubListable, isSuppressed, nearbyHubLinks, pickNearby, type BizRecord } from "@/lib/bizRules";
import { dropStaticHead, staticSnapshotFor } from "@/lib/staticSnapshot";
import { categoryArtFor } from '@/lib/categoryArt';
import { useParams, Link } from "react-router-dom";
import "@/styles/business-surface.css";
import { Helmet } from "react-helmet-async";
import {
  Phone,
  Globe,
  MapPin,
  Share2,
  Star,
  Clock,
  Sparkles,
  Crown,
  ArrowRight,
  CheckCircle2,
  Instagram,
  Facebook,
  Linkedin,
  Building2,
  Mail,
  MessageSquare,
  Youtube,
  LogIn,
} from "lucide-react";
import { z } from "zod";
import CleanHeader from "@/components/CleanHeader";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { trackGAEvent } from "@/components/GARouteTracker";
import { toast } from "sonner";
import { businessSmsHref, businessTelHref, isValidBusinessPhone } from "@/lib/businessContact";
import SmsConsent from "@/components/SmsConsent";

const TEAL = "#5eead4";
const GOLD = "#c9a449";
const PLATINUM = "#e5e4e2";

type Business = {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  long_description?: string | null;
  category?: string | null;
  town_name?: string | null;
  town_slug?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  contact_status?: string | null;
  email?: string | null;
  website?: string | null;
  hours?: Record<string, string> | null;
  rating?: number | null;
  review_count?: number | null;
  photos?: string[] | null;
  hero_image_url?: string | null;
  logo_url?: string | null;
  video_url?: string | null;
  menu_url?: string | null;
  services?: Array<{ name: string; price?: string; description?: string }> | null;
  plan_tier: string;
  is_claimed?: boolean | null;
  is_active?: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
  facebook?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
  tiktok?: string | null;
  x_url?: string | null;
};

type Special = {
  id: string;
  headline: string;
  description?: string | null;
  image_url?: string | null;
  cta_url?: string | null;
  cta_label?: string | null;
  start_date?: string | null;
  end_date?: string | null;
};

// Routing tiers. DB stores `free_claimed | featured | spotlight | premium_partner`.
// We accept the shorter aliases (`free`, `anchor`) for forward-compat.
const PREMIUM_TIERS = new Set(["spotlight", "anchor", "premium_partner"]);
const FEATURED_TIERS = new Set(["featured"]);
const normalizeTier = (t?: string | null) => {
  const v = (t || "free_claimed").toLowerCase();
  if (v === "free" || v === "free_claimed" || v === "unclaimed") return "free_claimed";
  if (v === "anchor" || v === "premium_partner") return "anchor";
  if (v === "spotlight") return "spotlight";
  if (v === "featured") return "featured";
  return "free_claimed";
};

const leadSchema = z.object({
  name: z.string().trim().min(1, "Name required").max(100),
  email: z.string().trim().email("Valid email required").max(255),
  phone: z.string().trim().min(7, "Phone required").max(30),
  message: z.string().trim().min(1, "Message required").max(1000),
});

function getEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname === "youtu.be") return `https://www.youtube.com/embed${u.pathname}`;
    if (u.hostname.includes("vimeo.com")) return `https://player.vimeo.com/video${u.pathname}`;
    if (u.hostname.includes("tiktok.com")) return url;
    return url;
  } catch {
    return null;
  }
}

const TierBadge = ({ tier }: { tier: string }) => {
  if (tier === "anchor") {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] text-[#0B0F19]"
        style={{ background: PLATINUM }}
      >
        <Crown className="w-3 h-3" /> Anchor Partner
      </span>
    );
  }
  if (tier === "spotlight") {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] text-[#0B0F19]"
        style={{ background: GOLD }}
      >
        <Sparkles className="w-3 h-3" /> Spotlight Member
      </span>
    );
  }
  if (tier === "featured") {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] text-[#0B0F19]"
        style={{ background: TEAL }}
      >
        <Star className="w-3 h-3 fill-current" /> Featured
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70 border border-white/15 bg-white/[0.04]">
      <Building2 className="w-3 h-3" /> Listed
    </span>
  );
};

const fmtAddress = (b: Business) =>
  [b.address, b.city || b.town_name, b.state].filter(Boolean).join(", ");

const contactStatusOf = (biz: Business) => biz.contact_status ?? (biz as any).contactStatus ?? null;

const ActionChips = ({
  biz,
  directionsHref,
  onShare,
}: {
  biz: Business;
  directionsHref: string | null;
  onShare: () => void;
}) => {
  const telHref = businessTelHref(biz.phone, contactStatusOf(biz));
  const smsHref = businessSmsHref(biz.phone, contactStatusOf(biz));
  const quoteSubject = encodeURIComponent("Quote request from Capital District Nest");
  const quoteBody = encodeURIComponent(
    `Hi ${biz.name},\n\nI found your profile on Capital District Nest and would like to request a quote.\n\nDetails:\n- \n\nThanks!`
  );
  const quoteHref = biz.email
    ? `mailto:${biz.email}?subject=${quoteSubject}&body=${quoteBody}`
    : `/claim-business?slug=${biz.slug}&intent=quote`;
  const trackQuote = () => {
    try {
      // @ts-ignore
      window.gtag?.("event", "request_quote_click", { slug: biz.slug, has_email: !!biz.email });
      // @ts-ignore
      window.plausible?.("request_quote_click", { props: { slug: biz.slug, has_email: !!biz.email } });
    } catch {}
  };
  return (
    <div className="nb-scope mt-7 flex flex-wrap gap-2.5">
      {telHref && (
        <a href={telHref} className="nb-btn">
          <Phone className="w-4 h-4" /> Call Business
        </a>
      )}
      {!telHref && (
        <span className="nb-btn-quiet nb-btn-muted">
          <Phone className="w-4 h-4" /> Phone unavailable
        </span>
      )}
      {smsHref && (
        <a href={smsHref} className="nb-btn-quiet">
          <MessageSquare className="w-4 h-4" /> Text
        </a>
      )}
      {biz.email && (
        <a href={`mailto:${biz.email}`} className="nb-btn-quiet">
          <Mail className="w-4 h-4" /> Email
        </a>
      )}
      {(biz.email || isClaimable(biz)) && <a
        href={quoteHref}
        onClick={trackQuote}
        className="nb-btn-quiet"
      >
        <ArrowRight className="w-4 h-4" /> {biz.email ? 'Request a Quote' : claimLabel(biz)}
      </a>}
      {directionsHref && (
        <a href={directionsHref} target="_blank" rel="noreferrer" className="nb-btn-quiet">
          <MapPin className="w-4 h-4" /> Directions
        </a>
      )}
      {biz.website && (
        <a href={biz.website} target="_blank" rel="noreferrer" className="nb-btn-quiet">
          <Globe className="w-4 h-4" /> Website
        </a>
      )}
      {biz.menu_url && (
        <a href={biz.menu_url} target="_blank" rel="noreferrer" className="nb-btn-quiet">
          <ArrowRight className="w-4 h-4" /> Menu
        </a>
      )}
      <button type="button" onClick={onShare} className="nb-btn-quiet">
        <Share2 className="w-4 h-4" /> Share
      </button>
    </div>
  );
};

// Always-rendered Digital Channels block. Shows active icons when present,
// or a tasteful claim prompt when missing — never an empty section.
const DigitalChannels = ({ biz }: { biz: Business }) => {
  const channels = [
    { url: biz.instagram, Icon: Instagram, label: "Instagram" },
    { url: biz.facebook, Icon: Facebook, label: "Facebook" },
    { url: biz.linkedin, Icon: Linkedin, label: "LinkedIn" },
    { url: biz.tiktok, Icon: MessageSquare, label: "TikTok" },
    { url: biz.x_url, Icon: MessageSquare, label: "X" },
    { url: biz.video_url, Icon: Youtube, label: "YouTube" },
  ].filter((c) => c.url);

  return (
    <article>
      <p className="nb-eyebrow mb-4">
        Digital Channels
      </p>
      {channels.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {channels.map(({ url, Icon, label }) => (
            <a key={label} href={url as string} target="_blank" rel="noreferrer" aria-label={label}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/[0.04] text-white/80 hover:text-white hover:border-white/25 transition text-sm">
              <Icon className="w-4 h-4" /> {label}
            </a>
          ))}
        </div>
      ) : (
        <div className="nb-panel p-5 text-sm text-white/65 font-light leading-relaxed">
          Social links pending.
          {isClaimable(biz) && <>{" "}
          <Link to={`/claim-business?slug=${biz.slug}`} className="text-white font-semibold hover:opacity-70 underline underline-offset-4">
            {claimLabel(biz)}
          </Link>{" "}
          to add active channels.</>}
        </div>
      )}
    </article>
  );
};


const HoursBlock = ({ hours }: { hours: Record<string, string> }) => (
  <div className="nb-panel p-6">
    <p className="nb-eyebrow mb-4 inline-flex items-center gap-1.5">
      <Clock className="w-3.5 h-3.5" /> Hours
    </p>
    <ul className="space-y-1.5 text-sm">
      {Object.entries(hours).map(([day, h]) => (
        <li key={day} className="flex items-center justify-between text-white/70">
          <span className="capitalize">{day}</span>
          <span className="text-white/55">{h as string}</span>
        </li>
      ))}
    </ul>
  </div>
);

const claimLabel = (biz: Business) => (biz.is_claimed ? "Request access" : "Claim your free profile");
const isClaimable = (biz: Business) => (biz as { is_claimable?: boolean }).is_claimable !== false;

const ClaimCard = ({ biz }: { biz: Business }) => isClaimable(biz) ? (
  <div
    className="nb-panel p-6"
  >
    <p className="nb-eyebrow mb-3">
      Own or manage this business?
    </p>
    <h3 className="nb-card-title">
      {claimLabel(biz)}
    </h3>
    <p className="mt-2 text-sm text-white/65 font-light leading-relaxed">
      Profiles are free. Update your phone number, website, hours, photos, social links and contact details once your connection to the business is confirmed.
    </p>
    <Link
      to={`/claim-business?slug=${biz.slug}&tier=featured`}
      className="nb-btn nb-btn-block mt-5"
    >
      {claimLabel(biz)} <ArrowRight className="w-4 h-4" />
    </Link>
    <Link
      to={`/partner-auth?slug=${biz.slug}`}
      className="nb-btn-quiet nb-btn-block mt-2.5"
    >
      <LogIn className="w-4 h-4" /> Owner Login
    </Link>
  </div>
) : null;

/** Ordinary links to other public profiles in the same town and category, plus the town and category hubs. */
const NearbyCompanies = ({ biz }: { biz: Business }) => {
  const rec = biz as unknown as BizRecord;
  const hub = hubSlugFor(rec);
  const category = (biz.category || "").trim();
  const { data } = useQuery({
    queryKey: ["biz-nearby", hub, category.toLowerCase()],
    enabled: !!hub && !!category,
    staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      const { data, error } = await supabase.from("businesses").select(HUB_SELECT).eq("is_active", true)
        .in("town_slug", hubTownSlugs(hub!)).ilike("category", category.replace(/[%_\\]/g, m => `\\${m}`)).order("slug").limit(1000);
      if (error) throw error;
      return (data ?? []) as unknown as BizRecord[];
    },
  });
  const group = (data ?? []).filter(r => isHubListable(r, PROTECTED_OVERRIDES) && categorySlug(r) === categorySlug(rec));
  const sameCategory = data ? pickNearby(rec, data, undefined, PROTECTED_OVERRIDES) : [];
  // Too few in the category: the next companies in the same town, in directory order, wrapping round.
  const town = useQuery({
    queryKey: ["biz-nearby-town", hub, biz.slug],
    enabled: !!hub && !!data && sameCategory.length < NEARBY_MIN,
    staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      const q = () => supabase.from("businesses").select(HUB_SELECT).eq("is_active", true).in("town_slug", hubTownSlugs(hub!)).order("slug").limit(NEARBY_TOWN_WINDOW);
      const [after, first] = await Promise.all([q().gt("slug", biz.slug), q().lt("slug", biz.slug)]);
      if (after.error) throw after.error;
      if (first.error) throw first.error;
      return [...(after.data ?? []), ...(first.data ?? [])] as unknown as BizRecord[];
    },
  });
  const nearby = data ? pickNearby(rec, data, undefined, PROTECTED_OVERRIDES, town.data ?? []) : [];
  const links = nearbyHubLinks(rec, group.length >= MIN_CATEGORY_HUB);
  return (
    <section className="nb-profile nb-nearby px-6 md:px-10 py-12" aria-labelledby="nb-nearby-h">
      <div className="max-w-4xl mx-auto">
        <h2 id="nb-nearby-h" className="nb-card-title">Nearby companies</h2>
        {nearby.length > 0 && (
          <ul className="nb-nearby-list">
            {nearby.map(n => (
              <li key={n.slug}>
                <Link to={`/biz/${n.slug}`}>{n.name}</Link>
                {n.is_verified === true && <span className="nb-nearby-note"> Verified</span>}
                {bizStreet(n) && <span className="nb-nearby-note"> {bizStreet(n)}</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="nb-nearby-hubs">
          {links.map(l => <Link key={l.href} to={l.href}>{l.label}</Link>)}
        </p>
      </div>
    </section>
  );
};

// ──────────────────────────────────────────────────────────────
//  FREE / UNCLAIMED PROFILE
// ──────────────────────────────────────────────────────────────
const FreeProfile = ({ biz }: { biz: Business }) => {
  const fullAddress = fmtAddress(biz);
  const telHref = businessTelHref(biz.phone, contactStatusOf(biz));
  const directionsHref = fullAddress
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress)}`
    : null;
  const profileArt = categoryArtFor({ id: biz.slug, category: biz.category, subcategory: (biz as { subcategory?: string | null }).subcategory });
  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: biz.name, url }); } catch {}
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    }
  };

  return (
    <>
      <section className="nb-profile-head px-6 md:px-10 pt-12 md:pt-16 pb-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <TierBadge tier={biz.plan_tier} />
            {!biz.is_claimed && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70 border border-white/15 bg-white/[0.04]">
                Unclaimed
              </span>
            )}
            {biz.category && (
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/55">
                {biz.category}
              </span>
            )}
          </div>
          <h1 className="nb-display">
            {biz.name}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-white/65">
            {biz.rating && (
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-current" style={{ color: GOLD }} />
                <span className="text-white font-semibold">{biz.rating.toFixed(1)}</span>
                {biz.review_count ? <span className="text-white/45">({biz.review_count})</span> : null}
              </span>
            )}
            {biz.town_name && <span>{biz.town_name}, NY</span>}
          </div>
          <ActionChips biz={biz} directionsHref={directionsHref} onShare={handleShare} />
        </div>
      </section>

      {/* Category art only: decorative, never offered as this business's own photo or used in page metadata. */}
      <div className="nb-profile-band" aria-hidden="true">
        <img src={profileArt.src} alt="" width={1200} height={675} decoding="async" style={{ objectPosition: profileArt.focus }} />
      </div>
      <p className="nb-art-note" style={{ marginTop: 8 }}>Image illustrates this business category. It is not a photo of {biz.name}.</p>

      <section className="px-6 md:px-10 pt-8 pb-20">
        <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
          <div className="space-y-6">
            <div className="nb-panel p-6 space-y-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45 mb-1">Business contact information</p>
                {!biz.is_claimed && (
                  <p className="text-sm text-white/60">This profile has not been claimed by the business owner.</p>
                )}
              </div>
              {fullAddress && (
                <div className="flex items-start gap-3 text-sm">
                  <MapPin className="w-4 h-4 mt-0.5 text-white/45 shrink-0" />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45 mb-1">Address</p>
                    <p className="text-white/85">{fullAddress}</p>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3 text-sm">
                <Phone className="w-4 h-4 mt-0.5 text-white/45 shrink-0" />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45 mb-1">Phone</p>
                  {telHref ? (
                    <a href={telHref} className="text-white/85 hover:text-white">{biz.phone}</a>
                  ) : (
                    <p className="text-white/55">Not available yet</p>
                  )}
                </div>
              </div>
              {biz.website && (
                <div className="flex items-start gap-3 text-sm">
                  <Globe className="w-4 h-4 mt-0.5 text-white/45 shrink-0" />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45 mb-1">Website</p>
                    <a href={biz.website} target="_blank" rel="noreferrer" className="text-white/85 hover:text-white break-all">{biz.website.replace(/^https?:\/\//, "")}</a>
                  </div>
                </div>
              )}
            </div>
            {!biz.is_claimed && (
              <p className="text-xs text-white/45 leading-relaxed">
                This profile is part of the Capital District Nest local directory and may be incomplete or pending verification. Capital District Nest is not the listed business.
              </p>
            )}

            {biz.description ? (
              <div className="nb-panel p-6">
                <p className="nb-eyebrow mb-3">About</p>
                <p className="text-[15px] text-white/75 font-light leading-relaxed">{biz.description}</p>
              </div>
            ) : (
              <div className="nb-panel p-6">
                <p className="nb-eyebrow mb-3">About</p>
                <p className="text-[15px] text-white/75 font-light leading-relaxed">
                  {biz.name} is listed in the Capital District Nest local business index for {biz.town_name || biz.city || "the Capital District"}, NY. This profile includes available contact details, business category information, and local discovery tools. Business owners can claim this profile to add photos, social links, hours, specials, and updates.
                </p>
              </div>
            )}

            <DigitalChannels biz={biz} />
          </div>

          <aside className="space-y-5">
            {biz.hours && Object.keys(biz.hours).length > 0 && <HoursBlock hours={biz.hours} />}
            <ClaimCard biz={biz} />
          </aside>
        </div>
      </section>
    </>
  );
};

// ──────────────────────────────────────────────────────────────
//  FEATURED PROFILE
// ──────────────────────────────────────────────────────────────
const FeaturedProfile = ({ biz }: { biz: Business }) => {
  const fullAddress = fmtAddress(biz);
  const directionsHref = fullAddress
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress)}`
    : null;
  const gallery = (biz.photos || []).slice(0, 10);
  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: biz.name, url }); } catch {} }
    else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
  };

  return (
    <>
      {gallery[0] && (
        <section className="relative w-full">
          <div className="relative w-full aspect-[21/9] md:aspect-[21/8] overflow-hidden bg-black">
            <img src={gallery[0]} alt={biz.name} className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F19] via-[#0B0F19]/40 to-transparent" />
          </div>
        </section>
      )}

      <section className={`px-6 md:px-10 ${gallery[0] ? "-mt-24 md:-mt-28 relative z-10" : "pt-28"}`}>
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-5">
            <TierBadge tier={biz.plan_tier} />
            {!biz.is_claimed && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70 border border-white/15 bg-white/[0.04]">
                Unclaimed
              </span>
            )}
            {biz.category && (
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/55">{biz.category}</span>
            )}
          </div>
          <h1 className="nb-display">{biz.name}</h1>
          {biz.tagline && <p className="mt-3 text-lg text-white/65 font-light">{biz.tagline}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-white/65">
            {biz.rating && (
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-current" style={{ color: GOLD }} />
                <span className="text-white font-semibold">{biz.rating.toFixed(1)}</span>
                {biz.review_count ? <span className="text-white/45">({biz.review_count})</span> : null}
              </span>
            )}
            {fullAddress && <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {fullAddress}</span>}
          </div>
          <ActionChips biz={biz} directionsHref={directionsHref} onShare={handleShare} />
        </div>
      </section>

      <section className="px-6 md:px-10 py-14 md:py-16">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10">
          <div className="space-y-10">
            {(biz.long_description || biz.description) && (
              <article>
                <p className="nb-eyebrow mb-4">About</p>
                <div className="text-[15px] text-white/75 font-light leading-[1.75] whitespace-pre-wrap">
                  {biz.long_description || biz.description}
                </div>
              </article>
            )}

            {gallery.length > 1 && (
              <article>
                <p className="nb-eyebrow mb-5">Gallery</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {gallery.slice(1).map((src, i) => (
                    <div key={i} className="aspect-square overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                      <img src={src} alt={`${biz.name} ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                    </div>
                  ))}
                </div>
              </article>
            )}

            <DigitalChannels biz={biz} />
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="nb-panel p-6 space-y-3">
              <p className="nb-eyebrow">Business contact information</p>
              {!biz.is_claimed && <p className="text-sm text-white/60">This profile has not been claimed by the business owner.</p>}
              <p className="text-sm text-white/75"><span className="text-white/45">Phone:</span> {isValidBusinessPhone(biz.phone, contactStatusOf(biz)) ? biz.phone : "Not available yet"}</p>
              {biz.website && <p className="text-sm text-white/75 break-all"><span className="text-white/45">Website:</span> {biz.website.replace(/^https?:\/\//, "")}</p>}
              {!biz.is_claimed && <p className="text-xs text-white/45 leading-relaxed">This profile is part of the Capital District Nest local directory and may be incomplete or pending verification. Capital District Nest is not the listed business.</p>}
            </div>
            {biz.hours && Object.keys(biz.hours).length > 0 && <HoursBlock hours={biz.hours} />}
          </aside>
        </div>
      </section>
    </>
  );
};

// ──────────────────────────────────────────────────────────────
//  SPOTLIGHT / ANCHOR PREMIUM MICROSITE
// ──────────────────────────────────────────────────────────────
const PremiumMicrosite = ({ biz, specials }: { biz: Business; specials: Special[] }) => {
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);

  const heroMedia = getEmbedUrl(biz.video_url);
  const heroImage = biz.hero_image_url || biz.photos?.[0];
  const gallery = (biz.photos || []).slice(0, 24);
  const fullAddress = fmtAddress(biz);
  const directionsHref = fullAddress
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress)}`
    : null;
  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: biz.name, url }); } catch {} }
    else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = leadSchema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setSubmitting(true);
    const { error } = await supabase.from("leads").insert([{
      full_name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      message: `[${biz.name}] ${parsed.data.message}`,
      type: "business_inquiry",
      lead_type: "business_inquiry",
      origin_town: biz.town_name || biz.town_slug || null,
      location: fullAddress || null,
      sms_consent: smsConsent,
    }]);
    setSubmitting(false);
    if (error) { toast.error("Could not send. Please try again."); return; }
    setSubmitted(true);
    setForm({ name: "", email: "", phone: "", message: "" });
    setSmsConsent(false);
    toast.success("Message sent — we'll be in touch.");
  };


  return (
    <>
      <section className="relative w-full">
        <div className="relative w-full aspect-[21/9] md:aspect-[21/8] overflow-hidden bg-black">
          {heroMedia ? (
            <iframe src={heroMedia} className="absolute inset-0 w-full h-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen title={`${biz.name} video`} />
          ) : heroImage ? (
            <img src={heroImage} alt={biz.name} className="absolute inset-0 w-full h-full object-cover" loading="eager" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#101422] to-[#0B0F19]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F19] via-[#0B0F19]/40 to-transparent" />
        </div>
      </section>

      <section className="px-6 md:px-10 -mt-24 md:-mt-28 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-5">
            <TierBadge tier={biz.plan_tier} />
            {biz.category && <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/55">{biz.category}</span>}
          </div>
          <h1 className="text-4xl md:text-6xl font-semibold tracking-[-0.03em] text-white leading-[1.02]">{biz.name}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-5 text-sm text-white/65">
            {biz.rating && (
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-current" style={{ color: GOLD }} />
                <span className="text-white font-semibold">{biz.rating.toFixed(1)}</span>
                {biz.review_count ? <span className="text-white/45">({biz.review_count})</span> : null}
              </span>
            )}
            {fullAddress && <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {fullAddress}</span>}
          </div>
          <ActionChips biz={biz} directionsHref={directionsHref} onShare={handleShare} />
        </div>
      </section>

      <section className="px-6 md:px-10 py-16 md:py-20">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10 lg:gap-14">
          <div className="space-y-14">
            {(biz.long_description || biz.description) && (
              <article>
                <p className="text-[10px] font-semibold tracking-[0.26em] uppercase mb-4" style={{ color: TEAL }}>Our Story</p>
                <div className="text-[15px] md:text-base text-white/75 font-light leading-[1.75] whitespace-pre-wrap">{biz.long_description || biz.description}</div>
              </article>
            )}

            {gallery.length > 0 && (
              <article>
                <p className="text-[10px] font-semibold tracking-[0.26em] uppercase mb-5" style={{ color: TEAL }}>Gallery</p>
                <div className="columns-2 md:columns-3 gap-3 [column-fill:_balance]">
                  {gallery.map((src, i) => (
                    <div key={i} className="mb-3 break-inside-avoid overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                      <img src={src} alt={`${biz.name} ${i + 1}`} className="w-full h-auto object-cover" loading="lazy" />
                    </div>
                  ))}
                </div>
              </article>
            )}

            {specials.length > 0 && (
              <article>
                <p className="text-[10px] font-semibold tracking-[0.26em] uppercase mb-5" style={{ color: GOLD }}>Current Specials</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {specials.map((s) => (
                    <div key={s.id} className="nb-panel overflow-hidden">
                      {s.image_url && (
                        <div className="aspect-[16/10] overflow-hidden bg-black">
                          <img src={s.image_url} alt={s.headline} className="w-full h-full object-cover" loading="lazy" />
                        </div>
                      )}
                      <div className="p-5">
                        <h3 className="text-base font-semibold text-white">{s.headline}</h3>
                        {s.description && <p className="mt-2 text-sm text-white/65 font-light leading-relaxed">{s.description}</p>}
                        {s.cta_url && (
                          <a href={s.cta_url} target="_blank" rel="noreferrer"
                            className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.18em] hover:opacity-70 transition" style={{ color: GOLD }}>
                            {s.cta_label || "View Special"} <ArrowRight className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            )}

            {((biz.services && biz.services.length > 0) || biz.menu_url) && (
              <article>
                <p className="text-[10px] font-semibold tracking-[0.26em] uppercase mb-5" style={{ color: TEAL }}>Services & Menu</p>
                {biz.services && biz.services.length > 0 && (
                  <div className="nb-panel divide-y divide-white/[0.06]">
                    {biz.services.map((srv, i) => (
                      <div key={i} className="flex items-start justify-between gap-6 p-5">
                        <div>
                          <h4 className="text-[15px] font-semibold text-white">{srv.name}</h4>
                          {srv.description && <p className="mt-1 text-sm text-white/55 font-light">{srv.description}</p>}
                        </div>
                        {srv.price && <span className="text-base font-semibold text-white whitespace-nowrap">{srv.price}</span>}
                      </div>
                    ))}
                  </div>
                )}
                {biz.menu_url && (
                  <a href={biz.menu_url} target="_blank" rel="noreferrer"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold hover:opacity-70 transition" style={{ color: TEAL }}>
                    View full menu <ArrowRight className="w-4 h-4" />
                  </a>
                )}
              </article>
            )}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start space-y-5">
            <div className="nb-panel p-6 space-y-3">
              <p className="text-[10px] font-semibold tracking-[0.26em] uppercase" style={{ color: TEAL }}>Business contact information</p>
              {!biz.is_claimed && <p className="text-sm text-white/60">This profile has not been claimed by the business owner.</p>}
              <p className="text-sm text-white/75"><span className="text-white/45">Phone:</span> {isValidBusinessPhone(biz.phone, contactStatusOf(biz)) ? biz.phone : "Not available yet"}</p>
              {biz.website && <p className="text-sm text-white/75 break-all"><span className="text-white/45">Website:</span> {biz.website.replace(/^https?:\/\//, "")}</p>}
              {!biz.is_claimed && <p className="text-xs text-white/45 leading-relaxed">This profile is part of the Capital District Nest local directory and may be incomplete or pending verification. Capital District Nest is not the listed business.</p>}
            </div>
            <div className="nb-panel p-6">
              <p className="text-[10px] font-semibold tracking-[0.26em] uppercase mb-3" style={{ color: TEAL }}>Contact & Inquire</p>
              <h3 className="text-xl font-semibold text-white tracking-[-0.01em]">Get in touch with {biz.name.split(" ")[0]}</h3>
              {submitted ? (
                <div className="mt-6 flex items-start gap-3 text-sm text-white/75">
                  <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: TEAL }} />
                  <p>Message sent. They'll be in touch shortly.</p>
                </div>
              ) : (
                <form className="mt-5 space-y-3" onSubmit={handleSubmit}>
                  <input type="text" required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/30 transition" />
                  <input type="tel" required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/30 transition" />
                  <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/30 transition" />
                  <textarea required rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/30 transition resize-none" />
                  <SmsConsent checked={smsConsent} onCheckedChange={setSmsConsent} id="bizpage-inquiry" />
                  <button type="submit" disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-white text-[#0B0F19] text-sm font-semibold hover:opacity-90 transition disabled:opacity-50">
                    {submitting ? "Sending…" : "Send Inquiry"} <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>

            {biz.hours && Object.keys(biz.hours).length > 0 && <HoursBlock hours={biz.hours} />}

            {biz.latitude && biz.longitude && (
              <div className="nb-panel overflow-hidden">
                <iframe title={`${biz.name} map`}
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${biz.longitude - 0.01}%2C${biz.latitude - 0.005}%2C${biz.longitude + 0.01}%2C${biz.latitude + 0.005}&layer=mapnik&marker=${biz.latitude}%2C${biz.longitude}`}
                  className="w-full h-48" loading="lazy" />
              </div>
            )}

            <DigitalChannels biz={biz} />
          </aside>
        </div>
      </section>
    </>
  );
};

// ──────────────────────────────────────────────────────────────
//  ROUTER COMPONENT
// ──────────────────────────────────────────────────────────────
// NOTE: slug titleizing / town inference helpers were removed deliberately.
// An unresolved /biz/:slug must never synthesize a business identity.



const SLUG_ALIASES: Record<string, string> = {
  "the-perfect-blend-cafe": "perfect-blend-cafe-bakery-delmar",
  "perfect-blend": "perfect-blend-cafe-bakery-delmar",
  "mccarrolls-the-village-butcher": "mccarrolls-village-butcher-delmar",
};

const canonicalizeRequestedSlug = (value?: string) => {
  const clean = (value || "").trim().toLowerCase();
  return SLUG_ALIASES[clean] || clean;
};

const slugFromBizPath = () => {
  if (typeof window === "undefined") return "business";
  const match = window.location.pathname.match(/^\/biz\/([^/?#]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]).toLowerCase() : "business";
};


// Unknown / unresolvable slug.
//
// Hard rules (engagement-integrity remediation):
//   - never titleize the slug into a synthetic business name
//   - no LocalBusiness structured data
//   - no self-canonical for a profile that does not exist
//   - exactly one robots directive: noindex, follow
//   - no business-attributed engagement event is emitted from this state
const ProfileNotFound = () => {
  const title = "Business profile not found | Capital District Nest";
  const description =
    "We could not find a current profile for this business. Search local businesses or suggest a correction.";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="robots" content="noindex, follow" />
        <meta name="googlebot" content="noindex, follow" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
      </Helmet>
      <CleanHeader />
      <section className="px-6 md:px-10 pt-28 md:pt-32 pb-20 max-w-3xl mx-auto">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70 border border-white/15 bg-white/[0.04]">
          <Building2 className="w-3 h-3" /> Not Found
        </span>
        <h1 className="mt-5 text-4xl md:text-5xl font-semibold tracking-[-0.03em] text-white leading-[1.05]">
          Business profile not found
        </h1>
        <p className="mt-5 text-[15px] text-white/70 font-light leading-relaxed">
          We could not find a current profile for this business. Search local
          businesses or suggest a correction.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/local"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-[#0B0F19] text-sm font-semibold hover:opacity-90 transition"
            style={{ backgroundColor: TEAL }}
          >
            Search Local Businesses <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/claim-business"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/15 bg-white/[0.04] text-white text-sm font-semibold hover:bg-white/[0.08] transition"
          >
            Suggest a Correction
          </Link>
        </div>
      </section>
      <Footer />
    </div>
  );
};


type LoadStatus = "loading" | "resolved" | "missing" | "suppressed" | "error";
const LOOKUP_TIMEOUT_MS = 12000;

/** Server-written facts for this exact URL (direct requests only), shown while loading or after a transient failure. */
const StaticFacts = ({ html }: { html: string }) => (
  <div data-biz-static-view className="nb-static-facts" dangerouslySetInnerHTML={{ __html: html }} />
);

// Loading: never a robots directive, never a "not found" title. A direct request keeps the server's own head and
// facts; a client navigation gets a neutral title so the previous profile's title cannot linger.
const ProfileLoading = ({ snapshot }: { snapshot: string | null }) => (
  <div className="min-h-screen bg-background text-foreground">
    {!snapshot && <Helmet><title>Loading business profile | Capital District Nest</title></Helmet>}
    <CleanHeader />
    {snapshot ? <StaticFacts html={snapshot} /> : (
      <section className="px-6 md:px-10 pt-28 md:pt-32 pb-20 max-w-3xl mx-auto animate-pulse" aria-hidden="true">
        <div className="h-4 w-28 rounded-full bg-white/10" />
        <div className="mt-6 h-10 w-2/3 rounded-lg bg-white/10" />
        <div className="mt-4 h-4 w-1/3 rounded bg-white/10" />
        <div className="mt-10 space-y-3">
          <div className="h-3 w-full rounded bg-white/[0.07]" />
          <div className="h-3 w-11/12 rounded bg-white/[0.07]" />
          <div className="h-3 w-9/12 rounded bg-white/[0.07]" />
        </div>
      </section>
    )}
    <p className="sr-only" role="status">Loading business profile…</p>
  </div>
);

// Transient failure (timeout, network, permission): retryable, never "not found", never noindex.
const ProfileUnavailable = ({ snapshot, onRetry }: { snapshot: string | null; onRetry: () => void }) => (
  <div className="min-h-screen bg-background text-foreground">
    {!snapshot && <Helmet><title>Business profile temporarily unavailable | Capital District Nest</title></Helmet>}
    <CleanHeader />
    <section className="nb-profile px-6 md:px-10 pt-28 md:pt-32 pb-6 max-w-3xl mx-auto" role="alert">
      <h1 className="nb-card-title">This profile could not be loaded right now.</h1>
      <p className="mt-3 text-sm text-white/70">The connection was interrupted. The profile has not been removed.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="nb-btn" onClick={onRetry}>Try again</button>
        <Link to="/local" className="nb-btn-quiet">Search companies</Link>
      </div>
    </section>
    {snapshot && <StaticFacts html={snapshot} />}
    <Footer />
  </div>
);

const BizPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const requestedSlug = (slug || slugFromBizPath()).toLowerCase();
  const [result, setResult] = useState<{ slug: string; status: LoadStatus; biz: Business | null }>({ slug: requestedSlug, status: "loading", biz: null });
  const [specials, setSpecials] = useState<Special[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!requestedSlug) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
    const settle = (status: LoadStatus, biz: Business | null = null) => { if (!cancelled) setResult({ slug: requestedSlug, status, biz }); };
    setResult({ slug: requestedSlug, status: "loading", biz: null });
    setSpecials([]);
    (async () => {
      try {
        const canonicalSlug = canonicalizeRequestedSlug(requestedSlug);
        const requestedSlugs = Array.from(new Set([requestedSlug, canonicalSlug].filter(Boolean)));
        const { data, error } = await supabase
          .from("businesses").select("*").in("slug", requestedSlugs).eq("is_active", true).limit(2).abortSignal(controller.signal);
        // A late answer for a slug the visitor already left is ignored.
        if (cancelled) return;
        // Timeout, network or permission failure: retryable, never "not found".
        if (error || !Array.isArray(data)) { settle("error"); return; }
        const row = data.find((item: any) => item.slug === canonicalSlug) || data[0];
        // Only an authoritative, successful lookup with no row after alias resolution is "missing".
        if (!row) { settle("missing"); return; }
        if (isSuppressed(row as unknown as BizRecord)) { settle("suppressed"); return; }
        const raw = row as unknown as Business;
        const b: Business = { ...raw, plan_tier: normalizeTier(raw.plan_tier) };
        settle("resolved", b);
        if (PREMIUM_TIERS.has(b.plan_tier)) {
          const { data: sp } = await supabase
            .from("business_specials")
            .select("id, headline, description, image_url, cta_url, cta_label, start_date, end_date")
            .eq("business_id", b.id).eq("is_active", true)
            .order("display_order", { ascending: true });
          if (cancelled) return;
          setSpecials((sp as Special[]) ?? []);
        }
      } catch {
        settle("error");
      } finally {
        window.clearTimeout(timer);
      }
    })();
    return () => { cancelled = true; window.clearTimeout(timer); controller.abort(); };
  }, [requestedSlug, attempt]);

  // A result for another slug is stale: treat the page as loading until this slug settles.
  const status: LoadStatus = result.slug === requestedSlug ? result.status : "loading";
  const biz = status === "resolved" ? result.biz : null;
  const pathname = typeof window === "undefined" ? "" : window.location.pathname;
  const snapshot = staticSnapshotFor(pathname);

  // The server's head tags stay until this page has an authoritative answer; then the app's own tags take over.
  // On a client navigation they belong to an earlier document and are removed at once.
  useEffect(() => {
    if (!snapshot || status === "resolved" || status === "missing" || status === "suppressed") dropStaticHead();
  }, [snapshot, status, requestedSlug]);

  // business_profile_view fires ONLY after a real database row has resolved,
  // and always carries the real business_id. Loading states, unknown slugs and
  // synthetic identities never produce a view event. The engagement writer
  // de-duplicates this per navigation, so React Strict Mode cannot double-write.
  useEffect(() => {
    if (!biz?.id) return;
    trackGAEvent.businessProfileView({
      business_id: biz.id,
      business_slug: biz.slug,
      business_name: biz.name,
      category: (biz as { category?: string }).category,
      town: biz.town_name || biz.city || undefined,
      tier: biz.plan_tier,
      source_location: "biz_profile",
    });
  }, [biz?.id]);

  if (status === "loading") return <ProfileLoading snapshot={snapshot} />;
  if (status === "error") return <ProfileUnavailable snapshot={snapshot} onRetry={() => setAttempt(n => n + 1)} />;
  // Confirmed missing or genuinely suppressed: generic not-found, never a synthesized business identity.
  if (status === "missing" || status === "suppressed" || !biz) return <ProfileNotFound />;

  const activeBiz: Business = biz;

  const tier = activeBiz.plan_tier;
  const isPremium = PREMIUM_TIERS.has(tier);
  const isFeatured = FEATURED_TIERS.has(tier);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {(() => {
        const biz = activeBiz;
        // One source for the title, description, canonical and business entity: the same rules module the
        // build-time HTML generator uses, so the initial document and the settled page agree.
        const head = bizHead(biz as unknown as BizRecord);
        const url = head.canonical;
        const image = head.image || "https://www.capitaldistrictnest.com/og-image-capital-district.jpg";
        const ldEvents = specials.length
          ? specials.slice(0, 5).map((s) => ({
              "@context": "https://schema.org",
              "@type": "Event",
              name: s.headline,
              ...(s.description && { description: s.description }),
              ...(s.image_url && { image: s.image_url }),
              ...(s.start_date && { startDate: s.start_date }),
              ...(s.end_date && { endDate: s.end_date }),
              eventStatus: "https://schema.org/EventScheduled",
              location: {
                "@type": "Place",
                name: biz.name,
                address: {
                  "@type": "PostalAddress",
                  ...(biz.address && { streetAddress: biz.address }),
                  addressLocality: biz.city || biz.town_name || undefined,
                  addressRegion: biz.state || "NY",
                  addressCountry: "US",
                },
              },
              organizer: { "@type": "Organization", name: biz.name, url },
            }))
          : [];
        return (
          <Helmet>
            <title>{head.title}</title>
            <meta name="description" content={head.description} />
            <meta name="robots" content={head.robots} />
            <link rel="canonical" href={url} />
            <meta property="og:type" content="business.business" />
            <meta property="og:site_name" content="Capital District Nest" />
            <meta property="og:title" content={head.title} />
            <meta property="og:description" content={head.description} />
            <meta property="og:url" content={url} />
            <meta property="og:image" content={image} />
            <meta property="og:image:alt" content={`${biz.name} — Capital District Nest`} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={head.title} />
            <meta name="twitter:description" content={head.description} />
            <meta name="twitter:image" content={image} />
            <script type="application/ld+json">{JSON.stringify(head.schema)}</script>
            <script type="application/ld+json">{JSON.stringify(head.breadcrumb)}</script>
            {ldEvents.map((e, i) => (
              <script key={i} type="application/ld+json">{JSON.stringify(e)}</script>
            ))}
          </Helmet>
        );
      })()}

      <CleanHeader />

      {isPremium ? (
        <PremiumMicrosite biz={activeBiz} specials={specials} />
      ) : (
        <div className="nb-profile">
          {isFeatured ? <FeaturedProfile biz={activeBiz} /> : <FreeProfile biz={activeBiz} />}
        </div>
      )}

      <NearbyCompanies biz={activeBiz} />

      <section className="border-t border-white/[0.06] px-6 md:px-10 py-16 text-center">
        <p className="text-xs text-white/45">
          {isClaimable(activeBiz) && <>
            Own this business?{" "}
            <Link to={`/claim-business?slug=${activeBiz.slug}`} className="text-white hover:opacity-70 transition underline underline-offset-4">
              {claimLabel(activeBiz)}
            </Link>
            {" · "}
          </>}
          <Link to={`/partner-auth?slug=${activeBiz.slug}`} className="text-white hover:opacity-70 transition underline underline-offset-4">
            Owner login
          </Link>
        </p>
      </section>


      <Footer />
    </div>
  );
};

export default BizPage;
