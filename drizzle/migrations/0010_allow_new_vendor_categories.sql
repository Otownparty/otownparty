CREATE OR REPLACE FUNCTION public.save_vendor_settings(p_edition text,p_options jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE old_options jsonb; item jsonb; old_item jsonb; booked integer; BEGIN
 IF NOT public.has_role((select auth.uid()),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 PERFORM pg_advisory_xact_lock(728194);
 SELECT vendor_options INTO old_options FROM public.event_editions WHERE edition=p_edition AND active FOR UPDATE;
 IF old_options IS NULL THEN RAISE EXCEPTION 'Edition changed. Refresh before saving.'; END IF;
 IF jsonb_typeof(p_options) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid categories'; END IF;
 IF jsonb_array_length(p_options) < jsonb_array_length(old_options) OR jsonb_array_length(p_options) > 200 THEN RAISE EXCEPTION 'Keep existing categories; maximum 200 categories'; END IF;
 IF (SELECT count(DISTINCT x->>'key') FROM jsonb_array_elements(p_options) x) <> jsonb_array_length(p_options) THEN RAISE EXCEPTION 'Category keys must be unique'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(old_options) old WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_options) new WHERE new->>'key'=old->>'key')) THEN RAISE EXCEPTION 'Existing categories cannot be removed. Close their slots instead.'; END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(p_options) LOOP
 IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR jsonb_typeof(item->'key') IS DISTINCT FROM 'string' OR COALESCE(item->>'key','') !~ '^[a-z0-9_]{1,100}$' THEN RAISE EXCEPTION 'Invalid category key'; END IF;
 IF jsonb_typeof(item->'label') IS DISTINCT FROM 'string' OR length(trim(item->>'label')) NOT BETWEEN 1 AND 100 OR COALESCE(item->>'category','') NOT IN ('Consumable','Non-Consumable') THEN RAISE EXCEPTION 'Enter a category name and valid section'; END IF;
 SELECT x INTO old_item FROM jsonb_array_elements(old_options) x WHERE x->>'key'=item->>'key';
 IF old_item IS NOT NULL AND (item->>'label' IS DISTINCT FROM old_item->>'label' OR item->>'category' IS DISTINCT FROM old_item->>'category') THEN RAISE EXCEPTION 'Existing category names and sections cannot be changed'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_options) x WHERE x->>'key'<>item->>'key' AND x->>'category'=item->>'category' AND lower(trim(x->>'label'))=lower(trim(item->>'label'))) THEN RAISE EXCEPTION 'Category names must be unique within each section'; END IF;
 IF jsonb_typeof(item->'price') IS DISTINCT FROM 'number' OR (item->>'price')::numeric <> trunc((item->>'price')::numeric) OR (item->>'price')::numeric NOT BETWEEN 1 AND 20000000 THEN RAISE EXCEPTION 'Price must be a whole naira amount between 1 and 20000000'; END IF;
 IF NOT (item ? 'spots') THEN RAISE EXCEPTION 'Slots are required'; END IF;
 IF item->'spots' <> 'null'::jsonb THEN
 IF jsonb_typeof(item->'spots') <> 'number' OR (item->>'spots')::numeric <> trunc((item->>'spots')::numeric) OR (item->>'spots')::numeric NOT BETWEEN 0 AND 10000 THEN RAISE EXCEPTION 'Slots must be a whole number between 0 and 10000'; END IF;
 SELECT count(*) INTO booked FROM public.vendor_applications WHERE edition=p_edition AND status='paid' AND sub_category_key=item->>'key';
 IF (item->>'spots')::integer < booked THEN RAISE EXCEPTION '% already has % paid registrations. Keep at least that many slots.',item->>'label',booked; END IF;
 END IF;
 END LOOP;
 UPDATE public.event_editions SET vendor_options=p_options,updated_at=now() WHERE edition=p_edition;
 END $$;
REVOKE ALL ON FUNCTION public.save_vendor_settings(text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_vendor_settings(text,jsonb) TO authenticated;