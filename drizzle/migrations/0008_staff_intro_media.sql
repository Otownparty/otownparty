CREATE TABLE public.site_intro (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 storage_path text NOT NULL,
 media_type text NOT NULL CHECK (media_type IN ('image','video')),
 filename text NOT NULL,
 image_seconds integer NOT NULL DEFAULT 5 CHECK (image_seconds BETWEEN 3 AND 30),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_intro TO anon, authenticated;
GRANT ALL ON public.site_intro TO service_role;
ALTER TABLE public.site_intro ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published intro is public" ON public.site_intro FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins upload intro media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'intro-media' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins inspect intro media" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'intro-media' AND public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.publish_site_intro(p_path text, p_filename text, p_image_seconds integer DEFAULT 5)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mime text; kind text;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF p_image_seconds IS NULL OR p_image_seconds < 3 OR p_image_seconds > 30 THEN RAISE EXCEPTION 'Picture duration must be between 3 and 30 seconds'; END IF;
 IF p_filename IS NULL OR length(trim(p_filename)) = 0 OR length(p_filename) > 255 THEN RAISE EXCEPTION 'A valid filename is required'; END IF;
 SELECT metadata->>'mimetype' INTO mime FROM storage.objects WHERE bucket_id='intro-media' AND name=p_path;
 IF mime IN ('image/jpeg','image/png','image/webp','image/gif') THEN kind := 'image';
 ELSIF mime IN ('video/mp4','video/webm','video/quicktime') THEN kind := 'video';
 ELSE RAISE EXCEPTION 'Upload a supported picture or video first'; END IF;
 INSERT INTO public.site_intro(id,storage_path,media_type,filename,image_seconds) VALUES(true,p_path,kind,p_filename,p_image_seconds)
 ON CONFLICT(id) DO UPDATE SET storage_path=EXCLUDED.storage_path,media_type=EXCLUDED.media_type,filename=EXCLUDED.filename,image_seconds=EXCLUDED.image_seconds,updated_at=now();
END; $$;
REVOKE ALL ON FUNCTION public.publish_site_intro(text,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_site_intro(text,text,integer) TO authenticated;