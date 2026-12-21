import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/components/ui/sonner";

const db = supabase as any;

export type Raver = {
  user_id: string;
  display_name: string;
  age: number | null;
  gender: string | null;
  bio: string | null;
  looking_for: string[] | null;
  photo_urls: string[];
  created_at: string;
  verified_editions_count?: number;
};

/**
 * Real, approved RaveMeet members only (people who registered with photos).
 * Also tracks who the current user has added.
 */
export function useRavers(userId: string | undefined) {
  const [ravers, setRavers] = useState<Raver[]>([]);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [{ data: profs }, { data: swipes }, { data: blocks }] = await Promise.all([
        db
          .from("partner_profiles")
          .select("user_id, display_name, age, gender, bio, looking_for, photo_urls, created_at")
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(300),
        db.from("partner_swipes").select("swiped_id, direction").eq("swiper_id", userId),
        db
          .from("partner_blocks")
          .select("blocker_id, blocked_id")
          .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`),
      ]);

      const hidden = new Set<string>([userId]);
      (blocks ?? []).forEach((b: any) => {
        hidden.add(b.blocker_id);
        hidden.add(b.blocked_id);
      });

      setRavers(
        (profs ?? []).filter(
          (p: Raver) => !hidden.has(p.user_id) && (p.photo_urls ?? []).filter(Boolean).length > 0
        )
      );
      setAddedIds(
        new Set((swipes ?? []).filter((s: any) => s.direction === "right").map((s: any) => s.swiped_id))
      );
    } catch (e) {
      console.error("Raver load error:", e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  // "Add" = a right swipe under the hood, so the existing match trigger still
  // creates the chat once both people have added each other.
  const add = useCallback(
    async (targetId: string) => {
      if (!userId || addedIds.has(targetId)) return;
      setAddedIds((prev) => new Set(prev).add(targetId));
      const { error } = await db
        .from("partner_swipes")
        .insert({ swiper_id: userId, swiped_id: targetId, direction: "right" });
      if (error) {
        setAddedIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
        toast.error("Couldn't add. Try again.");
        console.error(error);
      }
    },
    [userId, addedIds]
  );

  return { ravers, addedIds, add, loading, reload: load };
}
