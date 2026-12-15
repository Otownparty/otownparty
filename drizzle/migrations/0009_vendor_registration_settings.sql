ALTER TABLE public.event_editions ADD COLUMN vendor_options jsonb NOT NULL DEFAULT '[{"key":"food","category":"Consumable","label":"Food","price":60000,"spots":3},{"key":"healthy_meals_pastries","category":"Consumable","label":"Healthy Meals / Pastries","price":50000,"spots":1},{"key":"shawarma_chicken_grills","category":"Consumable","label":"Shawarma / Chicken & Chips / Grills","price":50000,"spots":1},{"key":"ice_cream","category":"Consumable","label":"Ice Cream","price":50000,"spots":1},{"key":"popcorn_parfait","category":"Consumable","label":"Popcorn and Parfait","price":50000,"spots":1},{"key":"pepper_soup","category":"Consumable","label":"Pepper Soup","price":40000,"spots":1},{"key":"suya","category":"Consumable","label":"Suya","price":30000,"spots":1},{"key":"asun","category":"Consumable","label":"Asun","price":30000,"spots":1},{"key":"snail_peppered_chicken","category":"Consumable","label":"Snail","price":40000,"spots":1},{"key":"coffee","category":"Consumable","label":"Coffee","price":40000,"spots":1},{"key":"shisha","category":"Consumable","label":"Shisha","price":50000,"spots":2},{"key":"jewelry_accessories","category":"Non-Consumable","label":"Jewelry / Accessories","price":30000,"spots":1},{"key":"perfumes_fragrances","category":"Non-Consumable","label":"Perfumes / Fragrances","price":30000,"spots":1},{"key":"clothes_streetwear","category":"Non-Consumable","label":"Clothes / Streetwear / Vintage Gear","price":40000,"spots":null},{"key":"other_non_consumable","category":"Non-Consumable","label":"Other","price":40000,"spots":null}]'::jsonb;
CREATE FUNCTION public.get_vendor_settings() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT jsonb_build_object('edition', e.edition, 'options', e.vendor_options, 'counts', COALESCE((SELECT jsonb_object_agg(c.sub_category_key,c.total) FROM (SELECT sub_category_key,count(*) total FROM public.vendor_applications WHERE edition=e.edition AND status='paid' AND sub_category_key IS NOT NULL GROUP BY sub_category_key) c),'{}'::jsonb)) FROM public.event_editions e WHERE active $$;
REVOKE ALL ON FUNCTION public.get_vendor_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_vendor_settings() TO anon,authenticated,service_role;
CREATE FUNCTION public.save_vendor_settings(p_edition text,p_options jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE old_options jsonb; item jsonb; old_item jsonb; booked integer; BEGIN
 IF NOT public.has_role((select auth.uid()),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 PERFORM pg_advisory_xact_lock(728194);
 SELECT vendor_options INTO old_options FROM public.event_editions WHERE edition=p_edition AND active FOR UPDATE;
 IF old_options IS NULL THEN RAISE EXCEPTION 'Edition changed. Refresh before saving.'; END IF;
 IF jsonb_typeof(p_options) <> 'array' OR jsonb_array_length(p_options) <> jsonb_array_length(old_options) THEN RAISE EXCEPTION 'Invalid categories'; END IF;
 IF (SELECT count(DISTINCT x->>'key') FROM jsonb_array_elements(p_options) x) <> jsonb_array_length(old_options) THEN RAISE EXCEPTION 'Invalid categories'; END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(p_options) LOOP
 SELECT x INTO old_item FROM jsonb_array_elements(old_options) x WHERE x->>'key'=item->>'key';
 IF old_item IS NULL OR item->>'label' IS DISTINCT FROM old_item->>'label' OR item->>'category' IS DISTINCT FROM old_item->>'category' THEN RAISE EXCEPTION 'Invalid category'; END IF;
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
CREATE FUNCTION public.validate_vendor_settings() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE opt jsonb; booked integer; BEGIN
 PERFORM pg_advisory_xact_lock(728194);
 SELECT x INTO opt FROM public.event_editions e CROSS JOIN LATERAL jsonb_array_elements(e.vendor_options) x WHERE e.edition=NEW.edition AND x->>'key'=NEW.sub_category_key;
 IF opt IS NULL OR opt->>'category' IS DISTINCT FROM NEW.business_category THEN RAISE EXCEPTION 'Invalid vendor category'; END IF;
 IF NEW.amount <> (opt->>'price')::integer * 100 THEN RAISE EXCEPTION 'Vendor price changed. Refresh and try again.'; END IF;
 IF opt->'spots' <> 'null'::jsonb THEN
 SELECT count(*) INTO booked FROM public.vendor_applications WHERE edition=NEW.edition AND status='paid' AND sub_category_key=NEW.sub_category_key;
 IF booked >= (opt->>'spots')::integer THEN RAISE EXCEPTION 'This vendor category is sold out'; END IF;
 END IF;
 RETURN NEW; END $$;
CREATE TRIGGER z_validate_vendor_settings BEFORE INSERT ON public.vendor_applications FOR EACH ROW EXECUTE FUNCTION public.validate_vendor_settings();