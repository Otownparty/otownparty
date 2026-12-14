import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/sonner';
import { useSiteIntro } from '@/hooks/useSiteIntro';
import { INTRO_TYPES, validateIntroFile } from '@/lib/intro-media';

export default function IntroUpdate() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [playable, setPlayable] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(5);
  const access = useQuery({ queryKey: ['intro-admin-access'], retry: false, queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return 'signed-out';
    const result = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' });
    if (result.error) throw result.error;
    return result.data ? 'admin' : 'denied';
  }});
  const current = useSiteIntro(access.data === 'admin');
  useEffect(() => {
    if (access.data === 'signed-out') navigate('/staff?next=/staff/intro', { replace: true });
  }, [access.data, navigate]);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const publish = useMutation({ mutationFn: async () => {
    if (!file || !playable) throw new Error('Preview a supported file before publishing.');
    const validation = validateIntroFile(file);
    if (validation) throw new Error(validation);
    const extension = file.type === 'video/quicktime' ? 'mov' : file.type.split('/')[1].replace('jpeg','jpg');
    const path = `${crypto.randomUUID()}.${extension}`;
    const uploaded = await supabase.storage.from('intro-media').upload(path, file, { contentType: file.type, upsert: false });
    if (uploaded.error) throw uploaded.error;
    const result = await supabase.rpc('publish_site_intro', { p_path: path, p_filename: file.name, p_image_seconds: seconds });
    if (result.error) throw result.error;
  }, onSuccess: async () => {
    await client.invalidateQueries({ queryKey: ['site-intro'] });
    setFile(null); setPlayable(false); setError('');
    toast.success('Intro published. New homepage visits will see it.');
  }, onError: (e: Error) => setError(e.message) });

  if (access.isPending) return <main className="min-h-screen flex items-center justify-center"><Loader2 aria-label="Checking staff access" className="animate-spin text-primary" /></main>;
  if (access.data !== 'admin') return <main className="min-h-screen p-10"><p role="alert">{access.error ? 'Could not check staff access. Please try again.' : 'Admin access is required to update the intro.'}</p><Button asChild><Link to="/staff">Staff sign-in</Link></Button></main>;
  return <main className="min-h-screen bg-background px-4 py-10"><div className="mx-auto max-w-3xl space-y-6">
    <Button asChild variant="ghost"><Link to="/staff"><ArrowLeft />Staff Dashboard</Link></Button>
    <div><h1 className="font-display text-3xl font-bold">Intro update</h1><p className="mt-2 text-muted-foreground">Upload a video or picture, preview it, then publish. Your current intro stays unchanged until you publish.</p></div>
    <section className="rounded-xl border border-border bg-card p-5 space-y-4"><h2 className="font-display text-xl">Current intro</h2>
      {current.isPending ? <Loader2 aria-label="Loading current intro" className="animate-spin" /> : current.error ? <p role="alert">Could not load the current intro. <button onClick={() => void current.refetch()} className="text-primary">Try again</button></p> : current.data && <><p className="text-sm text-muted-foreground break-words">{current.data.filename}</p>{current.data.media_type === 'video' ? <video aria-label="Current intro video" src={current.data.url} controls playsInline preload="metadata" className="h-72 w-full object-contain bg-background rounded-lg" /> : <img alt="Current intro picture" src={current.data.url} className="h-72 w-full object-contain bg-background rounded-lg" />}</>}
    </section>
    <section className="rounded-xl border border-border bg-card p-5 space-y-4"><h2 className="font-display text-xl">New intro</h2>
      <div><Label htmlFor="intro-file">Video or picture</Label><Input id="intro-file" type="file" accept={INTRO_TYPES.join(',')} disabled={publish.isPending} className="mt-2" onChange={e => {
        const selected = e.target.files?.[0]; setError(''); setPlayable(false); setFile(null);
        if (!selected) return;
        const validation = validateIntroFile(selected);
        if (validation) { setError(validation); e.target.value = ''; return; }
        setFile(selected);
      }} /><p className="mt-2 text-xs text-muted-foreground">Up to 100 MB. JPG, PNG, WebP, GIF, MP4, WebM or MOV. MP4 works best across phones and browsers.</p></div>
      {file && preview && <div className="space-y-3"><p className="text-sm break-words">Preview: {file.name}</p>{file.type.startsWith('video/') ? <video key={preview} aria-label="New intro preview" src={preview} controls playsInline onLoadedData={() => setPlayable(true)} onError={() => { setPlayable(false); setError('This browser cannot play this video. Export it as an MP4 and try again.'); }} className="h-80 w-full object-contain bg-background rounded-lg" /> : <><img alt="New intro preview" src={preview} onLoad={() => setPlayable(true)} onError={() => { setPlayable(false); setError('This picture cannot be opened. Choose another file.'); }} className="h-80 w-full object-contain bg-background rounded-lg" /><div><Label htmlFor="intro-seconds">Picture display time (seconds)</Label><Input id="intro-seconds" type="number" min={3} max={30} value={seconds} disabled={publish.isPending} onChange={e => setSeconds(Number(e.target.value))} className="mt-2 max-w-32" /></div></>}</div>}
      {error && <p role="alert" className="text-destructive break-words">{error}</p>}
      <Button disabled={!file || !playable || publish.isPending || seconds < 3 || seconds > 30 || !Number.isInteger(seconds)} onClick={() => publish.mutate()}>{publish.isPending ? <Loader2 className="animate-spin" /> : <Upload />}{publish.isPending ? 'Uploading and publishing…' : 'Publish intro'}</Button>
      <p className="text-xs text-muted-foreground">Videos play to the end. Pictures display for your chosen time. Visitors can always skip. Future replacements do not need another site update.</p>
    </section>
  </div></main>;
}
