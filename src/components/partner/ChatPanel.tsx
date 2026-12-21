import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/components/ui/sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Flag, Minus, Send, X, ChevronLeft, Mic, Square, Trash2, Loader2, Sparkles, Image as ImageIcon } from "lucide-react";
import VoiceNote from "./VoiceNote";
import ProfileSheet from "./ProfileSheet";
import ReportDialog from "./ReportDialog";
import RaverAvatar from "./RaverAvatar";
import type { InboxMatch } from "@/hooks/usePartnerInbox";

const db = supabase as any;

type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  kind?: string;
  audio_path?: string | null;
  audio_duration?: number | null;
  media_url?: string | null;
};

const MAX_SECS = 60;

const ICEBREAKERS = [
  "Afrobeats or Amapiano? 🎶",
  "Who's your must-hear DJ tonight?",
  "What are you wearing for the rave? 🖤",
  "Wanna link up at the stage?",
  "First drink's on who? 😄",
];

const ChatPanel = ({
  match,
  currentUserId,
  minimized,
  unread,
  onMinimize,
  onRestore,
  onClose,
  onRead,
}: {
  match: InboxMatch;
  currentUserId: string;
  minimized: boolean;
  unread: number;
  onMinimize: () => void;
  onRestore: () => void;
  onClose: () => void;
  onRead: () => void;
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; secs: number } | null>(null);
  const [sendingVoice, setSendingVoice] = useState(false);
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [sendingText, setSendingText] = useState(false);
  const readRef = useRef(onRead);
  readRef.current = onRead;

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recStart = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const otherUserId = match.user_a === currentUserId ? match.user_b : match.user_a;
  const name = match.other?.display_name ?? "Raver";
  const photo = match.other?.photo_urls?.[0];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    db.from("partner_messages")
      .select("*")
      .eq("match_id", match.id)
      .order("created_at", { ascending: true })
      .then(({ data, error }: any) => {
        if (cancelled) return;
        setLoadError(!!error);
        setMessages((current) => {
          const merged = new Map<string, Message>();
          [...(data ?? []), ...current].forEach((message) => merged.set(message.id, message));
          return [...merged.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
        });
        setLoading(false);
      }).catch(() => {
        if (!cancelled) { setLoadError(true); setLoading(false); }
      });

    const ch = supabase
      .channel(`chat-${match.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "partner_messages",
          filter: `match_id=eq.${match.id}`,
        },
        (p: any) => {
          setMessages((m) => (m.some((x) => x.id === p.new.id) ? m : [...m, p.new]));
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, [match.id]);

  useEffect(() => {
    if (!minimized) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      readRef.current?.();
    }
  }, [messages.length, minimized]);

  const send = async (text?: string) => {
    const content = (text ?? draft).trim();
    if (!content || sendingText) return;
    setSendingText(true);
    try {
    const { data, error } = await db
      .from("partner_messages")
      .insert({ match_id: match.id, sender_id: currentUserId, content: content.slice(0, 500) })
      .select()
      .single();

    if (error) throw error;
    if (!text) setDraft("");

    setMessages((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]));

    supabase.functions
      .invoke("notify-partner-message", {
        body: { message_id: data.id, origin: window.location.origin },
      })
      .catch(() => {});
    } catch {
      toast.error("Message didn't send. Please try again.");
    } finally { setSendingText(false); }
  };

  useEffect(() => {
    if (!recording) return;
    const i = setInterval(() => {
      const secs = Math.floor((Date.now() - recStart.current) / 1000);
      setRecSecs(secs);
      if (secs >= MAX_SECS) stopRecording();
    }, 250);
    return () => clearInterval(i);
  }, [recording]);

  useEffect(() => () => { recorder.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/aac"].find((t) =>
        MediaRecorder.isTypeSupported?.(t)
      );
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        const secs = Math.max(1, Math.round((Date.now() - recStart.current) / 1000));
        if (blob.size > 0) setClip({ blob, url: URL.createObjectURL(blob), secs: Math.min(secs, MAX_SECS) });
      };
      recorder.current = r;
      recStart.current = Date.now();
      setRecSecs(0);
      r.start();
      setRecording(true);
    } catch {
      toast.error("Allow microphone access to send voice notes");
    }
  };

  const stopRecording = () => {
    setRecording(false);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const discardClip = () => {
    if (clip) URL.revokeObjectURL(clip.url);
    setClip(null);
  };

  const sendVoice = async () => {
    if (!clip) return;
    setSendingVoice(true);
    try {
      const ext = clip.blob.type.includes("mp4") || clip.blob.type.includes("aac") ? "m4a" : "webm";
      const path = `${match.id}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("partner-voice").upload(path, clip.blob, { contentType: clip.blob.type });
      if (up.error) throw up.error;

      const { data, error } = await db
        .from("partner_messages")
        .insert({
          match_id: match.id,
          sender_id: currentUserId,
          content: "🎤 Voice note",
          kind: "voice",
          audio_path: path,
          audio_duration: clip.secs,
        })
        .select()
        .single();

      if (error) throw error;
      setMessages((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]));
      discardClip();

      supabase.functions
        .invoke("notify-partner-message", { body: { message_id: data.id, origin: window.location.origin } })
        .catch(() => {});
    } catch {
      toast.error("Voice note didn't send. Please retry.");
    } finally {
      setSendingVoice(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSendingPhoto(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${match.id}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("partner-photos").upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;

      const { data: pub } = supabase.storage.from("partner-photos").getPublicUrl(path);

      const { data, error } = await db
        .from("partner_messages")
        .insert({
          match_id: match.id,
          sender_id: currentUserId,
          content: "📷 Photo",
          kind: "image",
          media_url: pub.publicUrl,
        })
        .select()
        .single();

      if (error) throw error;
      setMessages((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]));
    } catch (err: any) {
      toast.error(err.message || "Couldn't send photo");
    } finally {
      setSendingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Safe floating position on mobile (bottom-24 avoids covering the bottom navigation pill)
  if (minimized) {
    return (
      <button
        onClick={onRestore}
        aria-label={`Restore chat with ${name}`}
        className="fixed bottom-24 sm:bottom-5 right-4 sm:right-5 z-50 flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-[#181818] border border-primary/40 shadow-2xl animate-fade-up hover:border-primary"
      >
        <RaverAvatar src={photo} name={name} size={36} />
        <span className="text-sm font-semibold text-white">{name}</span>
        {unread > 0 && (
          <span className="min-w-5 h-5 px-1 rounded-full bg-[#ff3040] text-white text-xs font-bold flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed z-50 inset-0 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[380px] sm:h-[560px] flex flex-col bg-[#121212] sm:border border-white/10 sm:rounded-2xl shadow-2xl animate-fade-up overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-3 py-3 border-b border-white/10 bg-[#181818]">
        <button onClick={onClose} className="sm:hidden text-white/60 hover:text-white" aria-label="Back">
          <ChevronLeft size={22} />
        </button>
        <button onClick={() => setShowProfile(true)} aria-label={`View ${name}'s profile`} className="shrink-0">
          <RaverAvatar src={photo} name={name} size={40} className="hover:ring-2 hover:ring-primary" />
        </button>
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setShowProfile(true)}>
          <p className="font-semibold text-white truncate text-sm">
            {name}
            {match.other?.age ? `, ${match.other.age}` : ""}
          </p>
          <p className="text-xs text-[#0095f6] font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0095f6]" />
            Mutual Raver
          </p>
        </div>
        <button onClick={() => setShowReport(true)} className="p-1.5 text-white/40 hover:text-primary" aria-label="Report">
          <Flag size={16} />
        </button>
        <button onClick={onMinimize} className="p-1.5 text-white/60 hover:text-white" aria-label="Minimize">
          <Minus size={18} />
        </button>
        <button onClick={onClose} className="p-1.5 text-white/60 hover:text-white hidden sm:block" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-2.5">
        {loading && <p role="status" className="text-center text-sm text-muted-foreground">Loading messages...</p>}
        {loadError && <p role="alert" className="text-center text-sm text-muted-foreground">Couldn't load messages. Close and reopen this chat to retry.</p>}
        {!loading && !loadError && messages.length === 0 && (
          <div className="text-center py-6 space-y-2">
            <RaverAvatar src={photo} name={name} size={72} className="mx-auto" />
            <p className="font-display font-bold text-lg text-white">You and {name} connected! 🎉</p>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              Send a message or pick an icebreaker below to get the rave conversation started.
            </p>
            <div className="flex flex-wrap gap-1.5 justify-center pt-2">
              {ICEBREAKERS.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  className="text-xs px-3 py-1.5 rounded-full bg-white/5 border border-white/10 hover:border-primary/50 text-white/90 transition-all text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => {
          const isMe = m.sender_id === currentUserId;
          return (
            <div
              key={m.id}
              className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-sm break-words ${
                isMe ? "ml-auto bg-primary text-primary-foreground rounded-br-sm font-medium" : "bg-[#262626] text-white rounded-bl-sm"
              }`}
            >
              {m.kind === "voice" && m.audio_path ? (
                <VoiceNote path={m.audio_path} duration={m.audio_duration} mine={isMe} />
              ) : m.kind === "image" && m.media_url ? (
                <img src={m.media_url} alt="" className="rounded-xl max-h-60 object-cover" />
              ) : (
                m.content
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Voice clip preview */}
      {clip && (
        <div className="flex items-center gap-2 px-3 py-2 bg-[#181818] border-t border-white/10">
          <audio src={clip.url} controls className="flex-1 h-8" />
          <button onClick={discardClip} className="p-1.5 text-white/50 hover:text-destructive">
            <Trash2 size={16} />
          </button>
          <Button size="sm" onClick={sendVoice} disabled={sendingVoice} className="bg-primary text-primary-foreground h-8 px-3 rounded-lg">
            {sendingVoice ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          </Button>
        </div>
      )}

      {/* Recording indicator */}
      {recording && (
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#181818] border-t border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs font-mono text-white">Recording... {recSecs}s / {MAX_SECS}s</span>
          </div>
          <button onClick={stopRecording} className="p-1.5 rounded-full bg-red-500 text-white hover:bg-red-600">
            <Square size={14} />
          </button>
        </div>
      )}

      {/* Input row */}
      {!clip && !recording && (
        <div className="flex items-center gap-2 px-3 py-2.5 border-t border-white/10 bg-[#181818]">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoUpload}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={sendingPhoto}
            className="p-1.5 text-white/60 hover:text-primary transition-colors"
            aria-label="Send photo"
          >
            {sendingPhoto ? <Loader2 size={18} className="animate-spin" /> : <ImageIcon size={18} />}
          </button>

          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Message..."
            aria-label="Message"
            className="flex-1 bg-[#262626] border-white/10 text-white text-xs h-9 rounded-full px-3.5 focus-visible:ring-primary/40"
          />

          {draft.trim() ? (
            <button
              onClick={() => send()}
              disabled={sendingText}
              className="p-1.5 text-primary hover:brightness-110"
              aria-label="Send"
            >
              <Send size={18} />
            </button>
          ) : (
            <button
              onClick={startRecording}
              className="p-1.5 text-white/60 hover:text-primary transition-colors"
              aria-label="Record voice note"
            >
              <Mic size={18} />
            </button>
          )}
        </div>
      )}

      {showProfile && match.other && (
        <ProfileSheet profile={{ ...match.other, age: match.other.age ?? null }} onClose={() => setShowProfile(false)} />
      )}

      {showReport && (
        <ReportDialog
          reportedUserId={otherUserId}
          currentUserId={currentUserId}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
};

export default ChatPanel;
