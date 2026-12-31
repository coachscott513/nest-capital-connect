-- ───────── Markets ─────────
ALTER TABLE public.regions
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'America/New_York',
  ADD COLUMN IF NOT EXISTS feature_flags jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS canonical_path text NOT NULL DEFAULT '/',
  ADD COLUMN IF NOT EXISTS alias_paths text[] NOT NULL DEFAULT '{}';

CREATE TABLE public.market_submarkets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_slug text NOT NULL REFERENCES public.regions(slug) ON UPDATE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'hamlet' CHECK (kind IN ('municipality','hamlet','district')),
  parent_slug text,
  state text NOT NULL DEFAULT 'NY',
  match_town_slugs text[] NOT NULL DEFAULT '{}',
  match_cities text[] NOT NULL DEFAULT '{}',
  match_street text,
  coverage_note text,
  center_lat numeric,
  center_lng numeric,
  timezone text,
  canonical_path text,
  alias_paths text[] NOT NULL DEFAULT '{}',
  feature_flags jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (region_slug, slug)
);
GRANT SELECT ON public.market_submarkets TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.market_submarkets TO authenticated;
GRANT ALL ON public.market_submarkets TO service_role;
ALTER TABLE public.market_submarkets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Submarkets are public" ON public.market_submarkets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins insert submarkets" ON public.market_submarkets FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update submarkets" ON public.market_submarkets FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete submarkets" ON public.market_submarkets FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE TRIGGER trg_market_submarkets_updated BEFORE UPDATE ON public.market_submarkets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.market_submarkets (region_slug, slug, name, kind, parent_slug, match_town_slugs, match_cities, match_street, coverage_note, center_lat, center_lng, canonical_path, sort_order) VALUES
 ('capital-district','bethlehem','Bethlehem','municipality',NULL,'{delmar,bethlehem,delmar-bethlehem,slingerlands}','{}',NULL,NULL,42.6220,-73.8326,'/',0),
 ('capital-district','delmar','Delmar','hamlet','bethlehem','{}','{Delmar}',NULL,NULL,42.6220,-73.8326,NULL,1),
 ('capital-district','elsmere','Elsmere','hamlet','bethlehem','{}','{}','Elsmere','Elsmere businesses are filed under a Delmar mailing address. These are the records on Elsmere Avenue; others appear under Delmar.',42.6262,-73.8129,NULL,2),
 ('capital-district','glenmont','Glenmont','hamlet','bethlehem','{}','{Glenmont}',NULL,NULL,42.5959,-73.7743,NULL,3),
 ('capital-district','slingerlands','Slingerlands','hamlet','bethlehem','{}','{Slingerlands}',NULL,NULL,42.6298,-73.8651,NULL,4),
 ('capital-district','selkirk','Selkirk','hamlet','bethlehem','{}','{Selkirk}',NULL,NULL,42.5373,-73.8043,NULL,5);

-- ───────── Free profile claims ─────────
CREATE TABLE public.business_claim_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_slug text NOT NULL DEFAULT 'capital-district',
  submarket_slug text,
  request_type text NOT NULL CHECK (request_type IN ('claim','access','new')),
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  business_name text NOT NULL,
  street_address text,
  city text,
  location_note text,
  category text,
  website text,
  role_at_business text NOT NULL,
  authority_statement text NOT NULL,
  contact_name text NOT NULL,
  contact_email text NOT NULL,
  contact_phone text,
  attested_authority boolean NOT NULL DEFAULT false,
  submitted_by uuid,
  submission_key uuid NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','needs_info','approved','rejected','withdrawn')),
  reviewer_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX business_claim_requests_business_idx ON public.business_claim_requests (business_id);
CREATE INDEX business_claim_requests_submitter_idx ON public.business_claim_requests (submitted_by, created_at DESC);
CREATE INDEX business_claim_requests_status_idx ON public.business_claim_requests (status, created_at DESC);
GRANT INSERT ON public.business_claim_requests TO anon, authenticated;
GRANT SELECT, UPDATE ON public.business_claim_requests TO authenticated;
GRANT ALL ON public.business_claim_requests TO service_role;
ALTER TABLE public.business_claim_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Validated public claim requests" ON public.business_claim_requests FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.is_valid_public_text(business_name, 2, 200)
    AND public.is_valid_public_text(street_address, 0, 200)
    AND public.is_valid_public_text(city, 0, 80)
    AND public.is_valid_public_text(location_note, 0, 200)
    AND public.is_valid_public_text(category, 0, 120)
    AND public.is_valid_public_text(website, 0, 300)
    AND public.is_valid_public_text(role_at_business, 2, 120)
    AND public.is_valid_public_text(authority_statement, 10, 1000)
    AND public.is_valid_public_text(contact_name, 2, 120)
    AND public.is_valid_public_email(contact_email)
    AND public.is_valid_public_text(contact_phone, 0, 40)
    AND attested_authority = true
    AND status = 'pending_review'
    AND reviewer_notes IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL
    AND (submitted_by IS NULL OR submitted_by = (select auth.uid()))
    AND ((request_type = 'new' AND business_id IS NULL) OR (request_type IN ('claim','access') AND business_id IS NOT NULL))
  );
CREATE POLICY "Submitters and admins read claim requests" ON public.business_claim_requests FOR SELECT TO authenticated
  USING (submitted_by = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins review claim requests" ON public.business_claim_requests FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE TRIGGER trg_business_claim_requests_updated BEFORE UPDATE ON public.business_claim_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ───────── Owner Tools saved results ─────────
CREATE TABLE public.owner_tool_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  tool text NOT NULL CHECK (tool IN ('break_even','cash_flow')),
  label text NOT NULL DEFAULT '' CHECK (length(label) <= 120),
  inputs jsonb NOT NULL,
  results jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(inputs::text) <= 4000 AND length(results::text) <= 4000)
);
CREATE INDEX owner_tool_results_user_idx ON public.owner_tool_results (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.owner_tool_results TO authenticated;
GRANT ALL ON public.owner_tool_results TO service_role;
ALTER TABLE public.owner_tool_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own tool results" ON public.owner_tool_results FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users save own tool results" ON public.owner_tool_results FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own tool results" ON public.owner_tool_results FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- ───────── Founder Stories ─────────
CREATE TABLE public.founder_story_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  region_slug text NOT NULL DEFAULT 'capital-district',
  submarket_slug text,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  business_name text NOT NULL CHECK (length(business_name) BETWEEN 1 AND 200),
  founder_name text NOT NULL DEFAULT '' CHECK (length(founder_name) <= 120),
  founder_role text NOT NULL DEFAULT '' CHECK (length(founder_role) <= 120),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers) = 'object' AND length(answers::text) <= 12000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','in_review','changes_requested','approved_for_publication','declined','withdrawn')),
  owner_final_approval boolean NOT NULL DEFAULT false,
  owner_final_approved_at timestamptz,
  photo_rights_confirmed boolean NOT NULL DEFAULT false,
  photo_note text CHECK (photo_note IS NULL OR length(photo_note) <= 500),
  editor_notes text,
  draft_for_owner text,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_story_submissions_user_idx ON public.founder_story_submissions (user_id, updated_at DESC);
CREATE INDEX founder_story_submissions_status_idx ON public.founder_story_submissions (status, updated_at DESC);
CREATE INDEX founder_story_submissions_business_idx ON public.founder_story_submissions (business_id);
GRANT SELECT, INSERT, UPDATE ON public.founder_story_submissions TO authenticated;
GRANT ALL ON public.founder_story_submissions TO service_role;
ALTER TABLE public.founder_story_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authors and admins read story submissions" ON public.founder_story_submissions FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Authors start story submissions" ON public.founder_story_submissions FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND status IN ('draft','submitted') AND editor_notes IS NULL AND draft_for_owner IS NULL AND reviewed_by IS NULL AND owner_final_approval = false);
CREATE POLICY "Authors and admins update story submissions" ON public.founder_story_submissions FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.protect_founder_story_review()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('postgres','service_role') OR public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.editor_notes IS DISTINCT FROM OLD.editor_notes
     OR NEW.draft_for_owner IS DISTINCT FROM OLD.draft_for_owner
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by THEN
    RAISE EXCEPTION 'Only editors can change review fields' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status IN ('draft','changes_requested') AND NEW.status IN ('draft','submitted','withdrawn'))
         OR (OLD.status = 'submitted' AND NEW.status IN ('draft','withdrawn'))) THEN
      RAISE EXCEPTION 'That status change needs an editor' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF OLD.status IN ('in_review','declined','withdrawn') AND
     ROW(NEW.business_name, NEW.founder_name, NEW.founder_role, NEW.answers) IS DISTINCT FROM ROW(OLD.business_name, OLD.founder_name, OLD.founder_role, OLD.answers) THEN
    RAISE EXCEPTION 'This submission is locked while it is with the editors' USING ERRCODE = '42501';
  END IF;
  IF NEW.owner_final_approval IS DISTINCT FROM OLD.owner_final_approval THEN
    IF NEW.owner_final_approval AND (OLD.status <> 'approved_for_publication' OR OLD.draft_for_owner IS NULL) THEN
      RAISE EXCEPTION 'Final approval is available once the editors share a draft' USING ERRCODE = '42501';
    END IF;
    NEW.owner_final_approved_at := CASE WHEN NEW.owner_final_approval THEN now() ELSE NULL END;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_protect_founder_story_review BEFORE UPDATE ON public.founder_story_submissions FOR EACH ROW EXECUTE FUNCTION public.protect_founder_story_review();
CREATE TRIGGER trg_founder_story_submissions_updated BEFORE UPDATE ON public.founder_story_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.founder_story_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL UNIQUE REFERENCES public.founder_story_submissions(id) ON DELETE RESTRICT,
  region_slug text NOT NULL DEFAULT 'capital-district',
  submarket_slug text,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  headline text NOT NULL,
  dek text,
  body text NOT NULL,
  business_name text NOT NULL,
  founder_name text,
  photo_url text,
  photo_credit text,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_story_publications_market_idx ON public.founder_story_publications (region_slug, is_published, published_at DESC);
GRANT SELECT ON public.founder_story_publications TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.founder_story_publications TO authenticated;
GRANT ALL ON public.founder_story_publications TO service_role;
ALTER TABLE public.founder_story_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published founder stories are public" ON public.founder_story_publications FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "Signed-in read published or admin all" ON public.founder_story_publications FOR SELECT TO authenticated
  USING (is_published = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins insert founder stories" ON public.founder_story_publications FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update founder stories" ON public.founder_story_publications FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete founder stories" ON public.founder_story_publications FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.validate_founder_story_publication()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE s public.founder_story_submissions%ROWTYPE;
BEGIN
  IF NEW.is_published THEN
    SELECT * INTO s FROM public.founder_story_submissions WHERE id = NEW.submission_id;
    IF NOT FOUND OR s.status <> 'approved_for_publication' OR NOT s.owner_final_approval THEN
      RAISE EXCEPTION 'A founder story can be published only after editorial approval and the owner''s final approval';
    END IF;
    IF NEW.photo_url IS NOT NULL AND NOT s.photo_rights_confirmed THEN
      RAISE EXCEPTION 'A photo can be published only after the owner confirms photo rights';
    END IF;
    NEW.published_at := COALESCE(NEW.published_at, now());
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_validate_founder_story_publication BEFORE INSERT OR UPDATE ON public.founder_story_publications FOR EACH ROW EXECUTE FUNCTION public.validate_founder_story_publication();
CREATE TRIGGER trg_founder_story_publications_updated BEFORE UPDATE ON public.founder_story_publications FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ───────── Storefront & Building Radar ─────────
CREATE TABLE public.radar_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_slug text NOT NULL DEFAULT 'capital-district',
  item_type text NOT NULL CHECK (item_type IN ('storefront','building','public_notice')),
  title text NOT NULL CHECK (length(title) BETWEEN 3 AND 200),
  summary text CHECK (summary IS NULL OR length(summary) <= 600),
  address text,
  latitude numeric NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  source_name text NOT NULL,
  source_url text NOT NULL CHECK (source_url ~* '^https://'),
  source_date date NOT NULL,
  source_authorized boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  approved_by uuid,
  approved_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX radar_items_public_idx ON public.radar_items (region_slug, status, source_date DESC);
GRANT SELECT ON public.radar_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.radar_items TO authenticated;
GRANT ALL ON public.radar_items TO service_role;
ALTER TABLE public.radar_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved radar items are public" ON public.radar_items FOR SELECT TO anon USING (status = 'approved' AND source_authorized = true);
CREATE POLICY "Signed-in read approved radar or admin all" ON public.radar_items FOR SELECT TO authenticated
  USING ((status = 'approved' AND source_authorized = true) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins insert radar items" ON public.radar_items FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update radar items" ON public.radar_items FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete radar items" ON public.radar_items FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE TRIGGER trg_radar_items_updated BEFORE UPDATE ON public.radar_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.radar_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE,
  region_slug text NOT NULL DEFAULT 'capital-district',
  center_label text NOT NULL CHECK (length(center_label) BETWEEN 1 AND 120),
  center_lat numeric NOT NULL CHECK (center_lat BETWEEN -90 AND 90),
  center_lng numeric NOT NULL CHECK (center_lng BETWEEN -180 AND 180),
  radius_miles numeric NOT NULL DEFAULT 3 CHECK (radius_miles > 0 AND radius_miles <= 3),
  timezone text NOT NULL DEFAULT 'America/New_York',
  delivery_day text NOT NULL DEFAULT 'monday' CHECK (delivery_day = 'monday'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','unsubscribed')),
  consented_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.radar_subscriptions TO authenticated;
GRANT ALL ON public.radar_subscriptions TO service_role;
ALTER TABLE public.radar_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own radar subscription" ON public.radar_subscriptions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own radar subscription" ON public.radar_subscriptions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own radar subscription" ON public.radar_subscriptions FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own radar subscription" ON public.radar_subscriptions FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER trg_radar_subscriptions_updated BEFORE UPDATE ON public.radar_subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ───────── Advisors, routes, disclosures (admin only; no rows seeded) ─────────
CREATE TABLE public.advisory_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_type text NOT NULL CHECK (provider_type IN ('real_estate','media','technology','tools')),
  display_name text NOT NULL,
  firm_name text NOT NULL,
  license_number text,
  license_state text,
  license_verified_at timestamptz,
  license_expires_on date,
  broker_approved_at timestamptz,
  agreement_signed_at timestamptz,
  agreement_valid_until date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','suspended')),
  approved_by uuid,
  approved_at timestamptz,
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.advisory_disclosures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_slug text NOT NULL REFERENCES public.regions(slug) ON UPDATE CASCADE,
  placement text NOT NULL CHECK (placement IN ('footer','intake')),
  version integer NOT NULL CHECK (version > 0),
  body text NOT NULL CHECK (length(btrim(body)) > 0),
  approved_by uuid,
  approved_at timestamptz,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (region_slug, placement, version)
);
CREATE TABLE public.advisory_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.advisory_providers(id) ON DELETE CASCADE,
  service_key text NOT NULL CHECK (service_key IN ('sell_business_or_building','lease_renewal','second_location','valuation')),
  destination_region_slug text NOT NULL REFERENCES public.regions(slug) ON UPDATE CASCADE,
  intake_disclosure_id uuid REFERENCES public.advisory_disclosures(id) ON DELETE SET NULL,
  shared_fields text[] NOT NULL DEFAULT '{}',
  demo_only boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT false,
  valid_from date,
  valid_until date,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX advisory_routes_lookup_idx ON public.advisory_routes (service_key, destination_region_slug, is_active);
CREATE INDEX advisory_routes_provider_idx ON public.advisory_routes (provider_id);
CREATE INDEX advisory_routes_disclosure_idx ON public.advisory_routes (intake_disclosure_id);
CREATE INDEX advisory_disclosures_region_idx ON public.advisory_disclosures (region_slug, placement, is_active);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.advisory_providers, public.advisory_disclosures, public.advisory_routes TO authenticated;
GRANT ALL ON public.advisory_providers, public.advisory_disclosures, public.advisory_routes TO service_role;
ALTER TABLE public.advisory_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advisory_disclosures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advisory_routes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage advisory providers" ON public.advisory_providers FOR ALL TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins manage advisory disclosures" ON public.advisory_disclosures FOR ALL TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins manage advisory routes" ON public.advisory_routes FOR ALL TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE TRIGGER trg_advisory_providers_updated BEFORE UPDATE ON public.advisory_providers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_advisory_disclosures_updated BEFORE UPDATE ON public.advisory_disclosures FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_advisory_routes_updated BEFORE UPDATE ON public.advisory_routes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Only fully approved, licensed, in-date routes are ever returned. Demo routes are visible to admins only.
CREATE OR REPLACE FUNCTION public.advisory_route_options(_service_key text, _destination_region text)
RETURNS TABLE (route_id uuid, provider_id uuid, provider_name text, firm_name text, license_number text, license_state text,
               disclosure_id uuid, disclosure_version integer, disclosure_body text, shared_fields text[], is_demo boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT r.id, p.id, p.display_name, p.firm_name, p.license_number, p.license_state, d.id, d.version, d.body, r.shared_fields, r.demo_only
  FROM public.advisory_routes r
  JOIN public.advisory_providers p ON p.id = r.provider_id
  JOIN public.advisory_disclosures d ON d.id = r.intake_disclosure_id
  JOIN public.regions g ON g.slug = r.destination_region_slug
  WHERE r.service_key = _service_key
    AND r.destination_region_slug = _destination_region
    AND r.is_active AND r.approved_at IS NOT NULL
    AND cardinality(r.shared_fields) > 0
    AND (r.valid_from IS NULL OR r.valid_from <= current_date)
    AND (r.valid_until IS NULL OR r.valid_until >= current_date)
    AND p.provider_type = 'real_estate'
    AND p.status = 'approved' AND p.approved_at IS NOT NULL
    AND NULLIF(btrim(p.license_number), '') IS NOT NULL AND NULLIF(btrim(p.license_state), '') IS NOT NULL
    AND p.license_verified_at IS NOT NULL
    AND (p.license_expires_on IS NULL OR p.license_expires_on >= current_date)
    AND p.broker_approved_at IS NOT NULL
    AND p.agreement_signed_at IS NOT NULL
    AND (p.agreement_valid_until IS NULL OR p.agreement_valid_until >= current_date)
    AND d.placement = 'intake' AND d.is_active AND d.approved_at IS NOT NULL
    AND d.region_slug = r.destination_region_slug
    AND (
      (r.demo_only AND public.has_role(auth.uid(), 'admin'::public.app_role))
      OR (NOT r.demo_only
          AND g.feature_flags -> 'advisory_real_estate' = 'true'::jsonb
          AND EXISTS (SELECT 1 FROM public.advisory_disclosures f
                      WHERE f.region_slug = r.destination_region_slug AND f.placement = 'footer' AND f.is_active AND f.approved_at IS NOT NULL))
    )
$$;
REVOKE EXECUTE ON FUNCTION public.advisory_route_options(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.advisory_route_options(text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.advisory_footer_disclosure(_region text)
RETURNS TABLE (version integer, body text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT f.version, f.body FROM public.advisory_disclosures f
  JOIN public.regions g ON g.slug = f.region_slug
  WHERE f.region_slug = _region AND f.placement = 'footer' AND f.is_active AND f.approved_at IS NOT NULL
    AND g.feature_flags -> 'advisory_real_estate' = 'true'::jsonb
  ORDER BY f.version DESC LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.advisory_footer_disclosure(text) FROM public;
GRANT EXECUTE ON FUNCTION public.advisory_footer_disclosure(text) TO anon, authenticated, service_role;

-- ───────── Private desk ─────────
CREATE TABLE public.desk_staff (
  user_id uuid PRIMARY KEY,
  can_view_all boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  added_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.desk_staff TO authenticated;
GRANT ALL ON public.desk_staff TO service_role;
ALTER TABLE public.desk_staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins or self read desk staff" ON public.desk_staff FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add desk staff" ON public.desk_staff FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update desk staff" ON public.desk_staff FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins remove desk staff" ON public.desk_staff FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- 'all' / 'assigned' only for an active designated account signed in with two-step verification; otherwise 'none'.
CREATE OR REPLACE FUNCTION public.desk_access_level()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2' THEN 'none'
    ELSE COALESCE((SELECT CASE WHEN s.can_view_all THEN 'all' ELSE 'assigned' END
                   FROM public.desk_staff s WHERE s.user_id = auth.uid() AND s.is_active), 'none')
  END
$$;
REVOKE EXECUTE ON FUNCTION public.desk_access_level() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.desk_access_level() TO authenticated, service_role;

CREATE TABLE public.desk_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('media','technology','tools','real_estate')),
  service_key text CHECK (service_key IS NULL OR service_key IN ('sell_business_or_building','lease_renewal','second_location','valuation')),
  home_region_slug text NOT NULL,
  destination_region_slug text,
  destination_place text,
  business_only boolean,
  representation_status text CHECK (representation_status IS NULL OR representation_status IN ('no','yes','unsure')),
  accepted_offer_status text CHECK (accepted_offer_status IS NULL OR accepted_offer_status IN ('no','yes','unsure')),
  summary text NOT NULL,
  contact_name text NOT NULL,
  contact_channel text NOT NULL CHECK (contact_channel IN ('email','text','call')),
  contact_value text NOT NULL,
  safe_time text NOT NULL,
  safe_timezone text NOT NULL,
  no_contact_at_business boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','authorized_review','in_review','closed')),
  is_demo boolean NOT NULL DEFAULT false,
  submitted_by uuid,
  submission_key uuid NOT NULL UNIQUE,
  assigned_to uuid,
  staff_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'real_estate') = (service_key IS NOT NULL))
);
CREATE INDEX desk_inquiries_status_idx ON public.desk_inquiries (status, created_at DESC);
CREATE INDEX desk_inquiries_assigned_idx ON public.desk_inquiries (assigned_to);
GRANT SELECT, UPDATE ON public.desk_inquiries TO authenticated;
GRANT ALL ON public.desk_inquiries TO service_role;
ALTER TABLE public.desk_inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Designated desk staff read inquiries" ON public.desk_inquiries FOR SELECT TO authenticated
  USING ((select public.desk_access_level()) = 'all' OR ((select public.desk_access_level()) = 'assigned' AND assigned_to = (select auth.uid())));
CREATE POLICY "Designated desk staff update inquiries" ON public.desk_inquiries FOR UPDATE TO authenticated
  USING ((select public.desk_access_level()) = 'all' OR ((select public.desk_access_level()) = 'assigned' AND assigned_to = (select auth.uid())))
  WITH CHECK ((select public.desk_access_level()) = 'all' OR ((select public.desk_access_level()) = 'assigned' AND assigned_to = (select auth.uid())));
CREATE TRIGGER trg_desk_inquiries_updated BEFORE UPDATE ON public.desk_inquiries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.desk_referral_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id uuid NOT NULL REFERENCES public.desk_inquiries(id) ON DELETE CASCADE,
  route_id uuid NOT NULL REFERENCES public.advisory_routes(id) ON DELETE RESTRICT,
  provider_id uuid NOT NULL REFERENCES public.advisory_providers(id) ON DELETE RESTRICT,
  disclosure_id uuid NOT NULL REFERENCES public.advisory_disclosures(id) ON DELETE RESTRICT,
  disclosure_version integer NOT NULL,
  provider_name_shown text NOT NULL,
  firm_name_shown text NOT NULL,
  shared_fields text[] NOT NULL,
  consented_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'held_for_review' CHECK (status IN ('held_for_review','ready_for_staff','released_by_staff','withdrawn','reconfirm_required')),
  released_by uuid,
  released_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (inquiry_id, provider_id)
);
CREATE INDEX desk_referral_consents_route_idx ON public.desk_referral_consents (route_id);
CREATE INDEX desk_referral_consents_provider_idx ON public.desk_referral_consents (provider_id);
CREATE INDEX desk_referral_consents_disclosure_idx ON public.desk_referral_consents (disclosure_id);
GRANT SELECT, UPDATE ON public.desk_referral_consents TO authenticated;
GRANT ALL ON public.desk_referral_consents TO service_role;
ALTER TABLE public.desk_referral_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Designated desk staff read consents" ON public.desk_referral_consents FOR SELECT TO authenticated
  USING (inquiry_id IN (SELECT i.id FROM public.desk_inquiries i));
CREATE POLICY "Designated desk staff update consents" ON public.desk_referral_consents FOR UPDATE TO authenticated
  USING (inquiry_id IN (SELECT i.id FROM public.desk_inquiries i))
  WITH CHECK (inquiry_id IN (SELECT i.id FROM public.desk_inquiries i));
CREATE TRIGGER trg_desk_referral_consents_updated BEFORE UPDATE ON public.desk_referral_consents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- A consent is tied to one provider. Any reassignment needs the person to confirm again; it is never released silently.
CREATE OR REPLACE FUNCTION public.protect_desk_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF ROW(NEW.inquiry_id, NEW.route_id, NEW.provider_id, NEW.disclosure_id, NEW.disclosure_version, NEW.shared_fields, NEW.consented_at)
     IS DISTINCT FROM ROW(OLD.inquiry_id, OLD.route_id, OLD.provider_id, OLD.disclosure_id, OLD.disclosure_version, OLD.shared_fields, OLD.consented_at) THEN
    RAISE EXCEPTION 'Consent records cannot be reassigned or edited; ask the person to confirm a new provider';
  END IF;
  IF NEW.status = 'released_by_staff' AND OLD.status <> 'ready_for_staff' THEN
    RAISE EXCEPTION 'Only a consent that is ready for staff can be released';
  END IF;
  IF NEW.status = 'released_by_staff' AND OLD.status <> 'released_by_staff' THEN
    NEW.released_by := auth.uid(); NEW.released_at := now();
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_protect_desk_consent BEFORE UPDATE ON public.desk_referral_consents FOR EACH ROW EXECUTE FUNCTION public.protect_desk_consent();

-- Generic alert only: says that something is waiting, never what.
CREATE OR REPLACE FUNCTION public.desk_has_new_inquiry()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
              OR EXISTS (SELECT 1 FROM public.desk_staff s WHERE s.user_id = auth.uid() AND s.is_active)) THEN false
    ELSE EXISTS (SELECT 1 FROM public.desk_inquiries i WHERE i.status IN ('new','authorized_review'))
  END
$$;
REVOKE EXECUTE ON FUNCTION public.desk_has_new_inquiry() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.desk_has_new_inquiry() TO authenticated, service_role;

-- The only way an inquiry is stored. Validates everything, refuses real-estate requests without an eligible route,
-- records consent per provider, and never sends anything.
CREATE OR REPLACE FUNCTION public.submit_desk_inquiry(_payload jsonb, _dry_run boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  errs jsonb := '{}'::jsonb;
  v_kind text := _payload ->> 'kind';
  v_service text := NULLIF(_payload ->> 'service_key', '');
  v_home text := _payload ->> 'home_region';
  v_dest text := NULLIF(_payload ->> 'destination_region', '');
  v_place text := NULLIF(btrim(COALESCE(_payload ->> 'destination_place', '')), '');
  v_rep text := NULLIF(_payload ->> 'representation_status', '');
  v_offer text := NULLIF(_payload ->> 'accepted_offer_status', '');
  v_summary text := btrim(COALESCE(_payload ->> 'summary', ''));
  v_name text := btrim(COALESCE(_payload ->> 'contact_name', ''));
  v_channel text := _payload ->> 'contact_channel';
  v_value text := btrim(COALESCE(_payload ->> 'contact_value', ''));
  v_time text := btrim(COALESCE(_payload ->> 'safe_time', ''));
  v_tz text := COALESCE(_payload ->> 'safe_timezone', '');
  v_no_biz boolean;
  v_business_only boolean;
  v_key uuid;
  v_hold boolean := false;
  v_demo boolean := false;
  v_id uuid;
  v_consents jsonb := COALESCE(_payload -> 'consents', '[]'::jsonb);
  c jsonb;
  opt record;
  matched integer := 0;
BEGIN
  IF _payload IS NULL OR jsonb_typeof(_payload) <> 'object' OR length(_payload::text) > 8000 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid', 'errors', jsonb_build_object('form', 'Invalid request'));
  END IF;
  BEGIN v_key := (_payload ->> 'submission_key')::uuid; EXCEPTION WHEN OTHERS THEN v_key := NULL; END;
  IF v_key IS NULL THEN errs := errs || jsonb_build_object('form', 'Missing submission key'); END IF;
  IF v_kind IS NULL OR v_kind NOT IN ('media','technology','tools','real_estate') THEN errs := errs || jsonb_build_object('kind', 'Choose a topic'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.regions WHERE slug = v_home) THEN errs := errs || jsonb_build_object('home_region', 'Unknown market'); END IF;
  IF length(v_summary) < 10 OR length(v_summary) > 2000 THEN errs := errs || jsonb_build_object('summary', 'Describe what you need in 10 to 2,000 characters'); END IF;
  IF length(v_name) < 2 OR length(v_name) > 120 THEN errs := errs || jsonb_build_object('contact_name', 'Enter your name'); END IF;
  IF v_channel IS NULL OR v_channel NOT IN ('email','text','call') THEN
    errs := errs || jsonb_build_object('contact_channel', 'Choose how we may reach you');
  ELSIF v_channel = 'email' AND NOT public.is_valid_public_email(v_value) THEN
    errs := errs || jsonb_build_object('contact_value', 'Enter a valid email address');
  ELSIF v_channel IN ('text','call') AND (v_value !~ '^[0-9+(). -]{7,24}$' OR length(regexp_replace(v_value, '[^0-9]', '', 'g')) < 7) THEN
    errs := errs || jsonb_build_object('contact_value', 'Enter a valid phone number');
  END IF;
  IF length(v_time) < 2 OR length(v_time) > 120 THEN errs := errs || jsonb_build_object('safe_time', 'Tell us a safe time to reach you'); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_tz) THEN errs := errs || jsonb_build_object('safe_timezone', 'Choose a time zone'); END IF;
  IF jsonb_typeof(_payload -> 'no_contact_at_business') = 'boolean' THEN v_no_biz := (_payload ->> 'no_contact_at_business')::boolean;
  ELSE errs := errs || jsonb_build_object('no_contact_at_business', 'Confirm whether we may contact you at your business'); END IF;

  IF v_kind = 'real_estate' THEN
    IF v_service IS NULL OR v_service NOT IN ('sell_business_or_building','lease_renewal','second_location','valuation') THEN
      errs := errs || jsonb_build_object('service_key', 'Choose one of the four options');
    END IF;
    IF v_dest IS NULL OR NOT EXISTS (SELECT 1 FROM public.regions WHERE slug = v_dest) THEN
      errs := errs || jsonb_build_object('destination_region', 'Choose the market where the property or location is');
    END IF;
    IF v_rep IS NULL OR v_rep NOT IN ('no','yes','unsure') THEN errs := errs || jsonb_build_object('representation_status', 'Answer the representation question'); END IF;
    IF v_offer IS NULL OR v_offer NOT IN ('no','yes','unsure') THEN errs := errs || jsonb_build_object('accepted_offer_status', 'Answer the accepted-offer question'); END IF;
    IF jsonb_typeof(_payload -> 'business_only') = 'boolean' THEN v_business_only := (_payload ->> 'business_only')::boolean;
    ELSE errs := errs || jsonb_build_object('business_only', 'Tell us whether real property is involved'); END IF;
    IF v_place IS NOT NULL AND length(v_place) > 160 THEN errs := errs || jsonb_build_object('destination_place', 'Shorten the location'); END IF;

    IF errs = '{}'::jsonb THEN
      -- Fail closed before anything is stored: no eligible, approved route means no real-estate intake.
      IF NOT EXISTS (SELECT 1 FROM public.advisory_route_options(v_service, v_dest)) THEN
        RETURN jsonb_build_object('ok', false, 'code', 'unavailable');
      END IF;
      IF jsonb_typeof(v_consents) <> 'array' OR jsonb_array_length(v_consents) = 0 OR jsonb_array_length(v_consents) > 10 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'consent_required');
      END IF;
      FOR c IN SELECT * FROM jsonb_array_elements(v_consents) LOOP
        IF COALESCE(c ->> 'agreed', '') <> 'true' THEN RETURN jsonb_build_object('ok', false, 'code', 'consent_required'); END IF;
        IF NOT EXISTS (SELECT 1 FROM public.advisory_route_options(v_service, v_dest) o
                       WHERE o.route_id::text = c ->> 'route_id' AND o.disclosure_id::text = c ->> 'disclosure_id'
                         AND o.disclosure_version::text = c ->> 'disclosure_version') THEN
          RETURN jsonb_build_object('ok', false, 'code', 'route_changed');
        END IF;
        matched := matched + 1;
      END LOOP;
      v_hold := v_rep IN ('yes','unsure') OR v_offer IN ('yes','unsure');
      SELECT bool_and(o.is_demo) INTO v_demo FROM public.advisory_route_options(v_service, v_dest) o
        WHERE o.route_id::text IN (SELECT x ->> 'route_id' FROM jsonb_array_elements(v_consents) x);
      v_demo := COALESCE(v_demo, false);
    END IF;
  ELSE
    IF v_service IS NOT NULL OR jsonb_array_length(CASE WHEN jsonb_typeof(v_consents) = 'array' THEN v_consents ELSE '[]'::jsonb END) > 0 THEN
      errs := errs || jsonb_build_object('kind', 'This topic does not use referral options');
    END IF;
    v_dest := NULL; v_place := NULL; v_rep := NULL; v_offer := NULL; v_business_only := NULL;
  END IF;

  IF errs <> '{}'::jsonb THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid', 'errors', errs);
  END IF;
  IF _dry_run THEN
    RETURN jsonb_build_object('ok', true, 'dry_run', true, 'held_for_review', v_hold, 'is_demo', v_demo);
  END IF;
  IF EXISTS (SELECT 1 FROM public.desk_inquiries WHERE submission_key = v_key) THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'held_for_review', v_hold, 'is_demo', v_demo);
  END IF;

  INSERT INTO public.desk_inquiries (kind, service_key, home_region_slug, destination_region_slug, destination_place, business_only,
      representation_status, accepted_offer_status, summary, contact_name, contact_channel, contact_value, safe_time, safe_timezone,
      no_contact_at_business, status, is_demo, submitted_by, submission_key)
  VALUES (v_kind, v_service, v_home, v_dest, v_place, v_business_only, v_rep, v_offer, v_summary, v_name, v_channel, v_value, v_time, v_tz,
      v_no_biz, CASE WHEN v_hold THEN 'authorized_review' ELSE 'new' END, v_demo, auth.uid(), v_key)
  RETURNING id INTO v_id;

  IF v_kind = 'real_estate' THEN
    FOR opt IN SELECT o.* FROM public.advisory_route_options(v_service, v_dest) o
               WHERE o.route_id::text IN (SELECT x ->> 'route_id' FROM jsonb_array_elements(v_consents) x) LOOP
      INSERT INTO public.desk_referral_consents (inquiry_id, route_id, provider_id, disclosure_id, disclosure_version,
          provider_name_shown, firm_name_shown, shared_fields, status)
      VALUES (v_id, opt.route_id, opt.provider_id, opt.disclosure_id, opt.disclosure_version, opt.provider_name, opt.firm_name,
          opt.shared_fields, CASE WHEN v_hold THEN 'held_for_review' ELSE 'ready_for_staff' END)
      ON CONFLICT (inquiry_id, provider_id) DO NOTHING;
    END LOOP;
  END IF;
  RETURN jsonb_build_object('ok', true, 'held_for_review', v_hold, 'is_demo', v_demo);
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_desk_inquiry(jsonb, boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_desk_inquiry(jsonb, boolean) TO anon, authenticated, service_role;