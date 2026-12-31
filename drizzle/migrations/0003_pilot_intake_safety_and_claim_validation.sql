CREATE INDEX advisory_routes_destination_idx ON public.advisory_routes (destination_region_slug);

CREATE OR REPLACE FUNCTION public.desk_is_available()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT EXISTS (SELECT 1 FROM public.desk_staff WHERE is_active AND can_view_all)
$$;
REVOKE EXECUTE ON FUNCTION public.desk_is_available() FROM public;
GRANT EXECUTE ON FUNCTION public.desk_is_available() TO anon, authenticated, service_role;

-- Intake fails before storing anything when nobody is designated to handle confidential requests.
CREATE OR REPLACE FUNCTION public.validate_private_desk_staff()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NOT public.desk_is_available() THEN
   RAISE EXCEPTION 'The Private Advisory Desk is not accepting inquiries yet' USING ERRCODE = '42501';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER trg_validate_private_desk_staff BEFORE INSERT ON public.desk_inquiries FOR EACH ROW EXECUTE FUNCTION public.validate_private_desk_staff();

-- An approved provider must have actual validity dates. These fields are not automatically approved.
CREATE OR REPLACE FUNCTION public.validate_advisory_provider_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF NEW.status = 'approved' AND NEW.provider_type = 'real_estate' AND
  (NEW.license_expires_on IS NULL OR NEW.agreement_valid_until IS NULL OR NEW.license_verified_at IS NULL OR
   NEW.broker_approved_at IS NULL OR NEW.agreement_signed_at IS NULL OR NEW.approved_at IS NULL OR
   NULLIF(btrim(NEW.license_number), '') IS NULL OR NULLIF(btrim(NEW.license_state), '') IS NULL) THEN
  RAISE EXCEPTION 'Real estate approval requires a verified licence, expiry dates, broker approval and a signed agreement';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER trg_validate_advisory_provider_approval BEFORE INSERT OR UPDATE ON public.advisory_providers FOR EACH ROW EXECUTE FUNCTION public.validate_advisory_provider_approval();

CREATE OR REPLACE FUNCTION public.invalidate_story_owner_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF ROW(NEW.answers, NEW.business_name, NEW.founder_name, NEW.founder_role, NEW.draft_for_owner, NEW.photo_note)
  IS DISTINCT FROM ROW(OLD.answers, OLD.business_name, OLD.founder_name, OLD.founder_role, OLD.draft_for_owner, OLD.photo_note) THEN
   NEW.owner_final_approval := false; NEW.owner_final_approved_at := NULL;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER trg_invalidate_story_owner_approval BEFORE UPDATE ON public.founder_story_submissions FOR EACH ROW EXECUTE FUNCTION public.invalidate_story_owner_approval();

CREATE OR REPLACE FUNCTION public.claim_normalize_name(_value text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
 SELECT btrim(regexp_replace(regexp_replace(lower(COALESCE(_value,'')), '[^a-z0-9]+', ' ', 'g'), '\m(llc|inc|pllc|ltd|corp|the)\M', '', 'g'))
$$;
CREATE OR REPLACE FUNCTION public.claim_normalize_address(_value text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
 SELECT btrim(regexp_replace(regexp_replace(regexp_replace(lower(split_part(COALESCE(_value,''), ',', 1)), '\m(avenue|av)\M', 'ave', 'g'), '\m(street)\M', 'st', 'g'), '[^a-z0-9]+', ' ', 'g'))
$$;

CREATE OR REPLACE FUNCTION public.submit_business_claim(_payload jsonb, _dry_run boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
 typ text := _payload ->> 'request_type';
 reg text := _payload ->> 'region_slug';
 nm text := btrim(COALESCE(_payload ->> 'business_name',''));
 street text := btrim(COALESCE(_payload ->> 'street_address',''));
 c text := btrim(COALESCE(_payload ->> 'city',''));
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
 IF typ IN ('claim','access') THEN
  SELECT * INTO b FROM public.businesses WHERE id=bid AND is_active AND region=reg;
  IF NOT FOUND THEN errs := errs || jsonb_build_object('form','This business is not available');
  ELSE
   nm := b.name; street := COALESCE(b.address,street); c := COALESCE(b.city,c);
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
 IF _dry_run THEN RETURN jsonb_build_object('ok',true,'dry_run',true,'request_type',typ); END IF;
 INSERT INTO public.business_claim_requests(region_slug,submarket_slug,request_type,business_id,business_name,street_address,city,location_note,category,website,
  role_at_business,authority_statement,contact_name,contact_email,contact_phone,attested_authority,submitted_by,submission_key)
 VALUES(reg,NULLIF(_payload->>'submarket_slug',''),typ,bid,nm,street,c,NULLIF(_payload->>'location_note',''),NULLIF(_payload->>'category',''),NULLIF(_payload->>'website',''),
  btrim(_payload->>'role_at_business'),btrim(_payload->>'authority_statement'),btrim(_payload->>'contact_name'),btrim(_payload->>'contact_email'),NULLIF(_payload->>'contact_phone',''),true,auth.uid(),k)
 ON CONFLICT(submission_key) DO NOTHING;
 RETURN jsonb_build_object('ok',true);
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_business_claim(jsonb,boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_business_claim(jsonb,boolean) TO anon,authenticated,service_role;
-- Use the validated function, not direct table inserts: it derives signed-in ownership and checks real records.
DROP POLICY "Validated public claim requests" ON public.business_claim_requests;
REVOKE INSERT ON public.business_claim_requests FROM anon, authenticated;
