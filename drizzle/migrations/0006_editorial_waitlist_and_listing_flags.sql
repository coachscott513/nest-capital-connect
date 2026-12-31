-- 1. Independent listing-quality flags (robots/sitemap policy never reads these).
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS is_directory_visible boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_claimable boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.businesses.is_directory_visible IS 'Reviewed per record. false hides the record from discovery, typeahead, rotation and hubs. Never changes URL, is_active or index policy.';
COMMENT ON COLUMN public.businesses.is_claimable IS 'Reviewed per record. false removes claim controls and is enforced in submit_business_claim. Independent of is_directory_visible.';

CREATE OR REPLACE FUNCTION public.protect_business_review_flags()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF ROW(NEW.is_directory_visible, NEW.is_claimable) IS DISTINCT FROM ROW(OLD.is_directory_visible, OLD.is_claimable)
     AND current_user NOT IN ('postgres', 'service_role')
     AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only authorized administrators can change directory visibility or claim eligibility' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS protect_business_review_flags ON public.businesses;
CREATE TRIGGER protect_business_review_flags BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.protect_business_review_flags();

-- 2. Edition status per municipality, independent of directory eligibility.
ALTER TABLE public.market_submarkets ADD COLUMN IF NOT EXISTS edition_status text NOT NULL DEFAULT 'none';
ALTER TABLE public.market_submarkets DROP CONSTRAINT IF EXISTS market_submarkets_edition_status_check;
ALTER TABLE public.market_submarkets ADD CONSTRAINT market_submarkets_edition_status_check CHECK (edition_status IN ('none','upcoming','live'));
COMMENT ON COLUMN public.market_submarkets.edition_status IS 'Editorial edition state for a municipality: none | upcoming (waitlist open) | live. Changing it never activates referrals or sends email.';

UPDATE public.market_submarkets SET edition_status = 'live'
 WHERE region_slug = 'capital-district' AND slug = 'bethlehem' AND kind = 'municipality';

INSERT INTO public.market_submarkets (region_slug, slug, name, kind, state, match_town_slugs, center_lat, center_lng, sort_order, is_active, edition_status)
SELECT v.region_slug, v.slug, v.name, 'municipality', 'NY', v.towns, v.lat, v.lng, v.ord, true, 'upcoming'
FROM (VALUES
  ('capital-district','albany','Albany',ARRAY['albany'],42.6526,-73.7562,10),
  ('capital-district','schenectady','Schenectady',ARRAY['schenectady'],42.8142,-73.9396,11),
  ('capital-district','troy','Troy',ARRAY['troy'],42.7284,-73.6918,12),
  ('capital-district','saratoga-springs','Saratoga Springs',ARRAY['saratoga-springs'],43.0831,-73.7846,13)
) AS v(region_slug, slug, name, towns, lat, lng, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM public.market_submarkets m
  WHERE m.region_slug = v.region_slug AND (m.slug = v.slug OR v.slug = ANY(m.alias_paths))
);

-- Rollback switch for waitlist collection (existing signups are untouched when it is turned off).
UPDATE public.regions SET feature_flags = COALESCE(feature_flags, '{}'::jsonb) || '{"edition_waitlist": true}'::jsonb
 WHERE slug = 'capital-district' AND NOT (COALESCE(feature_flags, '{}'::jsonb) ? 'edition_waitlist');

-- 3. Private editorial waitlist.
CREATE TABLE public.edition_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality_id uuid NOT NULL REFERENCES public.market_submarkets(id) ON DELETE RESTRICT,
  email_normalized text NOT NULL,
  consent_version text NOT NULL,
  consented_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','withdrawn')),
  withdrawn_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT edition_waitlist_one_per_city UNIQUE (municipality_id, email_normalized)
);
COMMENT ON TABLE public.edition_waitlist IS 'Editorial launch-alert waitlist. Private: no public reads or direct writes. Never synced to the desk, Radar or a CRM. Withdrawn rows are excluded from any delivery.';
GRANT ALL ON public.edition_waitlist TO service_role;
ALTER TABLE public.edition_waitlist ENABLE ROW LEVEL SECURITY;
CREATE INDEX edition_waitlist_created_idx ON public.edition_waitlist (created_at DESC);

CREATE OR REPLACE FUNCTION public.join_edition_waitlist(_payload jsonb, _dry_run boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  reg text; city text; em text; m public.market_submarkets%ROWTYPE;
  current_consent constant text := 'edition-alert-v1';
BEGIN
  IF _payload IS NULL OR jsonb_typeof(_payload) <> 'object' OR length(_payload::text) > 1000 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid');
  END IF;
  reg := _payload ->> 'region_slug';
  city := lower(btrim(COALESCE(_payload ->> 'municipality_slug', '')));
  em := lower(btrim(COALESCE(_payload ->> 'email', '')));
  IF NOT COALESCE((SELECT (r.feature_flags ->> 'edition_waitlist')::boolean FROM public.regions r WHERE r.slug = reg), false) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'closed');
  END IF;
  SELECT * INTO m FROM public.market_submarkets
   WHERE region_slug = reg AND slug = city AND kind = 'municipality' AND is_active AND edition_status = 'upcoming';
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'edition_unavailable'); END IF;
  IF NOT public.is_valid_public_email(em) THEN RETURN jsonb_build_object('ok', false, 'code', 'invalid_email'); END IF;
  IF COALESCE(_payload ->> 'consent', '') <> 'true' OR COALESCE(_payload ->> 'consent_version', '') <> current_consent THEN
    RETURN jsonb_build_object('ok', false, 'code', 'consent_required');
  END IF;
  -- Ad-hoc abuse ceiling: pause collection briefly when signups arrive implausibly fast.
  IF (SELECT count(*) FROM public.edition_waitlist w WHERE w.created_at > now() - interval '10 minutes') >= 60 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'busy');
  END IF;
  IF _dry_run THEN RETURN jsonb_build_object('ok', true, 'dry_run', true, 'city', m.name); END IF;
  -- Duplicates (including concurrent taps and withdrawn addresses) return the same generic success.
  INSERT INTO public.edition_waitlist (municipality_id, email_normalized, consent_version)
  VALUES (m.id, em, current_consent)
  ON CONFLICT ON CONSTRAINT edition_waitlist_one_per_city DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'city', m.name);
END; $$;
REVOKE ALL ON FUNCTION public.join_edition_waitlist(jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_edition_waitlist(jsonb, boolean) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.edition_waitlist_counts()
RETURNS TABLE(municipality_slug text, municipality_name text, edition_status text, active_signups bigint, withdrawn_signups bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT m.slug, m.name, m.edition_status,
         count(w.id) FILTER (WHERE w.status = 'active'),
         count(w.id) FILTER (WHERE w.status = 'withdrawn')
  FROM public.market_submarkets m
  LEFT JOIN public.edition_waitlist w ON w.municipality_id = m.id
  WHERE m.kind = 'municipality' AND m.edition_status <> 'none'
  GROUP BY m.slug, m.name, m.edition_status, m.sort_order
  ORDER BY m.sort_order, m.name;
END; $$;
REVOKE ALL ON FUNCTION public.edition_waitlist_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edition_waitlist_counts() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.edition_waitlist_withdraw(_municipality_slug text, _email text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  UPDATE public.edition_waitlist w SET status = 'withdrawn', withdrawn_at = now()
   FROM public.market_submarkets m
   WHERE m.id = w.municipality_id AND w.status = 'active'
     AND w.email_normalized = lower(btrim(COALESCE(_email, '')))
     AND (_municipality_slug IS NULL OR _municipality_slug = '' OR m.slug = lower(btrim(_municipality_slug)));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.edition_waitlist_withdraw(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edition_waitlist_withdraw(text, text) TO authenticated, service_role;

-- 4. Claims: enforce is_claimable and derive the town from the selected record.
CREATE OR REPLACE FUNCTION public.submit_business_claim(_payload jsonb, _dry_run boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
 typ text := _payload ->> 'request_type';
 reg text := _payload ->> 'region_slug';
 nm text := btrim(COALESCE(_payload ->> 'business_name',''));
 street text := btrim(COALESCE(_payload ->> 'street_address',''));
 c text := btrim(COALESCE(_payload ->> 'city',''));
 sub text := NULLIF(lower(btrim(COALESCE(_payload ->> 'submarket_slug',''))),'');
 bid uuid; k uuid; b public.businesses%ROWTYPE;
 errs jsonb := '{}'::jsonb;
BEGIN
 IF _payload IS NULL OR jsonb_typeof(_payload) <> 'object' OR length(_payload::text) > 6000 THEN
  RETURN jsonb_build_object('ok',false,'code','invalid');
 END IF;
 BEGIN bid := NULLIF(_payload ->> 'business_id','')::uuid; EXCEPTION WHEN OTHERS THEN bid := NULL; END;
 BEGIN k := (_payload ->> 'submission_key')::uuid; EXCEPTION WHEN OTHERS THEN k := NULL; END;
 IF k IS NULL THEN errs := errs || jsonb_build_object('form','Missing submission key'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.regions WHERE slug=reg) THEN errs := errs || jsonb_build_object('form','Unknown market'); END IF;
 IF typ IS NULL OR typ NOT IN ('claim','access','new') THEN errs := errs || jsonb_build_object('form','Choose a request type'); END IF;
 IF NOT public.is_valid_public_text(nm,2,200) THEN errs := errs || jsonb_build_object('business_name','Enter the business name'); END IF;
 IF NOT public.is_valid_public_text(street,2,200) THEN errs := errs || jsonb_build_object('street_address','Enter the street address'); END IF;
 IF NOT public.is_valid_public_text(c,2,80) THEN errs := errs || jsonb_build_object('city','Enter the mailing city'); END IF;
 IF NOT public.is_valid_public_text(_payload ->> 'contact_name',2,120) THEN errs := errs || jsonb_build_object('contact_name','Enter your name'); END IF;
 IF NOT public.is_valid_public_email(_payload ->> 'contact_email') THEN errs := errs || jsonb_build_object('contact_email','Enter a valid email'); END IF;
 IF NOT public.is_valid_public_text(_payload ->> 'contact_phone',0,40) THEN errs := errs || jsonb_build_object('contact_phone','Shorten the phone number'); END IF;
 IF NOT public.is_valid_public_text(_payload ->> 'role_at_business',2,120) THEN errs := errs || jsonb_build_object('role_at_business','Enter your role'); END IF;
 IF NOT public.is_valid_public_text(_payload ->> 'authority_statement',10,1000) THEN errs := errs || jsonb_build_object('authority_statement','Explain your authority in 10 to 1,000 characters'); END IF;
 IF COALESCE(_payload ->> 'attested_authority','') <> 'true' THEN errs := errs || jsonb_build_object('attested_authority','Confirm your authority'); END IF;
 IF NOT public.is_valid_public_text(_payload ->> 'website',0,300) OR NOT public.is_valid_public_text(_payload ->> 'location_note',0,200) OR NOT public.is_valid_public_text(_payload ->> 'category',0,120) THEN errs := errs || jsonb_build_object('form','A field is too long'); END IF;
 IF sub IS NOT NULL AND sub !~ '^[a-z0-9-]{2,80}$' THEN sub := NULL; END IF;
 IF typ IN ('claim','access') THEN
  SELECT * INTO b FROM public.businesses WHERE id=bid AND is_active AND region=reg;
  IF NOT FOUND OR NOT b.is_claimable THEN errs := errs || jsonb_build_object('form','This business is not available');
  ELSE
   nm := b.name; street := COALESCE(b.address,street); c := COALESCE(b.city,c);
   -- The town always comes from the selected record, never from a page default.
   sub := NULLIF(lower(btrim(COALESCE(b.town_slug,''))),'');
   IF sub = 'unknown' THEN sub := NULL; END IF;
   IF b.is_claimed THEN typ := 'access'; END IF;
  END IF;
 ELSE
  bid := NULL;
 END IF;
 IF errs <> '{}'::jsonb THEN RETURN jsonb_build_object('ok',false,'code','invalid','errors',errs); END IF;
 IF typ='new' AND EXISTS (
  SELECT 1 FROM public.businesses x WHERE x.is_active AND x.region=reg
  AND public.claim_normalize_name(x.name)=public.claim_normalize_name(nm)
  AND public.claim_normalize_address(x.address)=public.claim_normalize_address(street)
 ) THEN RETURN jsonb_build_object('ok',false,'code','duplicate_business'); END IF;
 IF _dry_run THEN RETURN jsonb_build_object('ok',true,'dry_run',true,'request_type',typ,'submarket_slug',sub); END IF;
 INSERT INTO public.business_claim_requests(region_slug,submarket_slug,request_type,business_id,business_name,street_address,city,location_note,category,website,
  role_at_business,authority_statement,contact_name,contact_email,contact_phone,attested_authority,submitted_by,submission_key)
 VALUES(reg,sub,typ,bid,nm,street,c,NULLIF(_payload->>'location_note',''),NULLIF(_payload->>'category',''),NULLIF(_payload->>'website',''),
  btrim(_payload->>'role_at_business'),btrim(_payload->>'authority_statement'),btrim(_payload->>'contact_name'),btrim(_payload->>'contact_email'),NULLIF(_payload->>'contact_phone',''),true,auth.uid(),k)
 ON CONFLICT(submission_key) DO NOTHING;
 RETURN jsonb_build_object('ok',true);
END; $function$;