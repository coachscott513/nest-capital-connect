CREATE OR REPLACE FUNCTION public.validate_founder_story_publication()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE s public.founder_story_submissions%ROWTYPE;
BEGIN
  IF NEW.is_published THEN
    SELECT * INTO s FROM public.founder_story_submissions WHERE id = NEW.submission_id;
    IF NOT FOUND OR s.status <> 'approved_for_publication' OR NOT s.owner_final_approval THEN
      RAISE EXCEPTION 'A founder story can be published only after editorial approval and the owner''s final approval';
    END IF;
    IF NEW.body IS DISTINCT FROM s.draft_for_owner OR NEW.business_name IS DISTINCT FROM s.business_name
       OR COALESCE(NEW.founder_name,'') IS DISTINCT FROM COALESCE(s.founder_name,'') THEN
      RAISE EXCEPTION 'Published copy and identity must match the final owner-approved draft';
    END IF;
    IF NEW.region_slug IS DISTINCT FROM s.region_slug THEN
      RAISE EXCEPTION 'Published story market must match its approved submission';
    END IF;
    IF NEW.photo_url IS NOT NULL AND NOT s.photo_rights_confirmed THEN
      RAISE EXCEPTION 'A photo can be published only after the owner confirms photo rights';
    END IF;
    IF NEW.photo_url IS NOT NULL AND (NEW.photo_url !~* '^https://' OR NULLIF(btrim(NEW.photo_credit),'') IS NULL) THEN
      RAISE EXCEPTION 'Published photos need a safe URL and credit';
    END IF;
    NEW.published_at := COALESCE(NEW.published_at, now());
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.nearby_radar_items(_region text, _lat double precision, _lng double precision)
RETURNS TABLE(id uuid, title text, summary text, address text, item_type text, latitude numeric, longitude numeric,
             source_name text, source_url text, source_date date, distance double precision)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$
 SELECT i.id, i.title, i.summary, i.address, i.item_type, i.latitude, i.longitude,
        i.source_name, i.source_url, i.source_date,
        3958.7613 * 2 * asin(sqrt(least(1.0,
           power(sin(radians(i.latitude::double precision - _lat)/2),2)
           + cos(radians(_lat))*cos(radians(i.latitude::double precision))
             *power(sin(radians(i.longitude::double precision - _lng)/2),2)))) AS distance
 FROM public.radar_items i
 WHERE _lat BETWEEN -90 AND 90 AND _lng BETWEEN -180 AND 180
   AND i.region_slug = _region AND i.status='approved' AND i.source_authorized
   AND i.source_date BETWEEN current_date-30 AND current_date
   AND i.latitude BETWEEN _lat-0.044 AND _lat+0.044
   AND 3958.7613 * 2 * asin(sqrt(least(1.0,
           power(sin(radians(i.latitude::double precision - _lat)/2),2)
           + cos(radians(_lat))*cos(radians(i.latitude::double precision))
             *power(sin(radians(i.longitude::double precision - _lng)/2),2)))) <= 3
 ORDER BY i.source_date DESC, distance, i.id
 LIMIT 100
$$;
REVOKE EXECUTE ON FUNCTION public.nearby_radar_items(text,double precision,double precision) FROM public;
GRANT EXECUTE ON FUNCTION public.nearby_radar_items(text,double precision,double precision) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.private_desk_submit(_payload jsonb, _dry_run boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NOT public.desk_is_available() THEN RETURN jsonb_build_object('ok',false,'code','desk_unavailable'); END IF;
 RETURN public.submit_desk_inquiry(_payload,_dry_run);
EXCEPTION WHEN unique_violation THEN
 RETURN jsonb_build_object('ok',true,'duplicate',true);
END; $$;
REVOKE EXECUTE ON FUNCTION public.private_desk_submit(jsonb,boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.private_desk_submit(jsonb,boolean) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.validate_advisory_route_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF NEW.is_active AND (NEW.approved_at IS NULL OR NEW.approved_by IS NULL OR NEW.valid_until IS NULL
    OR NEW.intake_disclosure_id IS NULL OR cardinality(NEW.shared_fields)=0) THEN
  RAISE EXCEPTION 'An active route requires approval, an expiry date, an intake notice and exact sharing fields';
 END IF;
 IF NOT NEW.shared_fields <@ ARRAY['contact_name','contact_value','safe_time','summary','destination_place','service']::text[] THEN
  RAISE EXCEPTION 'Route sharing fields must come from the approved inquiry fields';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER trg_validate_advisory_route_approval BEFORE INSERT OR UPDATE ON public.advisory_routes FOR EACH ROW EXECUTE FUNCTION public.validate_advisory_route_approval();
