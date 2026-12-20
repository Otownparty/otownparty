import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;

export type Match = {
  id: string;
  user_a: string;
  user_b: string;
  chat_expires_at: string | null;
  created_at: string;
  other: {
    user_id: string;
    display_name: string;
    age?: number;
    photo_urls: string[];
    bio?: string;
    gender?: string;
    looking_for?: string[];
  } | null;
  otherUser?: {
    user_id: string;
    display_name: string;
    photo_urls: string[];
  };
  lastMessage: {
    content: string;
    sender_id: string;
    created_at: string;
  } | null;
  unread: number;
};

export type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  media_url?: string | null;
  audio_path?: string | null;
  audio_duration?: number | null;
};

export function useMatches(userId: string | undefined) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const loadMatches = useCallback(async () => {
    if (!userId) return [];
    try {
      const { data: ms } = await db
        .from("partner_matches")
        .select("*")
        .or(`user_a.eq.${userId},user_b.eq.${userId}`)
        .order("created_at", { ascending: false });

      const list = ms ?? [];
      if (!list.length) {
        setMatches([]);
        setLoading(false);
        return [];
      }

      const ids = list.map((m: any) => m.id);
      const otherIds = list.map((m: any) => (m.user_a === userId ? m.user_b : m.user_a));

      const [{ data: profs }, { data: msgs }, { data: reads }] = await Promise.all([
        db
          .from("partner_profiles")
          .select("user_id, display_name, age, photo_urls, bio, gender, looking_for")
          .in("user_id", otherIds),
        db
          .from("partner_messages")
          .select("*")
          .in("match_id", ids)
          .order("created_at", { ascending: true }),
        db
          .from("partner_match_reads")
          .select("match_id, last_read_at")
          .eq("user_id", userId),
      ]);

      const readMap = new Map((reads ?? []).map((r: any) => [r.match_id, r.last_read_at]));

      const result: Match[] = list.map((m: any) => {
        const otherId = m.user_a === userId ? m.user_b : m.user_a;
        const otherProf = (profs ?? []).find((p: any) => p.user_id === otherId) ?? null;
        const mm = (msgs ?? []).filter((x: any) => x.match_id === m.id);
        const lastRead = readMap.get(m.id) as string | undefined;
        const unread = mm.filter(
          (x: any) => x.sender_id !== userId && (!lastRead || x.created_at > lastRead)
        ).length;

        return {
          ...m,
          other: otherProf,
          otherUser: otherProf,
          lastMessage: mm[mm.length - 1] ?? null,
          unread: activeMatch?.id === m.id ? 0 : unread,
        };
      });

      result.sort((a, b) =>
        (b.lastMessage?.created_at ?? b.created_at).localeCompare(
          a.lastMessage?.created_at ?? a.created_at
        )
      );
      setMatches(result);
      return result;
    } catch (e) {
      console.error(e);
      return [];
    } finally {
      setLoading(false);
    }
  }, [userId, activeMatch?.id]);

  useEffect(() => {
    if (!userId) return;
    loadMatches();
  }, [userId, loadMatches]);

  useEffect(() => {
    if (!activeMatch?.id) {
      setActiveMessages([]);
      return;
    }

    setMessagesLoading(true);
    db.from("partner_messages")
      .select("*")
      .eq("match_id", activeMatch.id)
      .order("created_at", { ascending: true })
      .then(({ data }: any) => {
        setActiveMessages(data || []);
        setMessagesLoading(false);
      });

    const channel = supabase
      .channel(`chat-${activeMatch.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "partner_messages",
          filter: `match_id=eq.${activeMatch.id}`,
        },
        (payload: any) => {
          setActiveMessages((prev) => [...prev, payload.new]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeMatch?.id]);

  const sendMessage = async (content: string, mediaUrl?: string) => {
    if (!activeMatch?.id || !userId || (!content.trim() && !mediaUrl)) return;
    setSending(true);
    try {
      const { error } = await db.from("partner_messages").insert({
        match_id: activeMatch.id,
        sender_id: userId,
        content: content.trim() || "",
        media_url: mediaUrl || null,
      });
      if (error) throw error;
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  const dismissNewMatch = () => setNewMatch(null);

  return {
    matches,
    loading,
    activeMatch,
    setActiveMatch,
    newMatch,
    dismissNewMatch,
    sendMessage,
    sending,
    activeMessages,
    messagesLoading,
    reloadMatches: loadMatches,
  };
}

export default useMatches;
