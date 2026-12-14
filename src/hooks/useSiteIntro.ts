import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import introVideo from '@/assets/otown-intro.mp4.asset.json';

export function useSiteIntro(enabled = true) {
  return useQuery({
    queryKey: ['site-intro'],
    enabled,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('site_intro').select('*').eq('id', true).maybeSingle();
      if (error) throw error;
      if (!data) return { url: introVideo.url, media_type: 'video' as const, filename: 'Current Otown intro', image_seconds: 5 };
      return { ...data, url: supabase.storage.from('intro-media').getPublicUrl(data.storage_path).data.publicUrl };
    },
  });
}
