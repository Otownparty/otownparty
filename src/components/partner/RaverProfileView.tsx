import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Grid3x3,
  UserSquare,
  Ticket,
  MoreHorizontal,
  ChevronLeft,
  Loader2,
  Camera,
  X,
  Heart,
  MessageCircle,
  Plus,
} from "lucide-react";
import RaverAvatar from "./RaverAvatar";
import RaverEditionPassport from "./RaverEditionPassport";
import type { Raver } from "@/hooks/useRavers";
import type { Match } from "@/hooks/useMatches";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const db = supabase as any;

interface PostTile {
  id: string;
  content: string | null;
  media_urls: string[];
  media_type: string;
  likes_count: number;
  comments_count: number;
  edition_tag: string | null;
  created_at: string;
}

interface Props {
  userId: string;
  currentUserId: string;
  isSelf: boolean;
  onBack?: () => void;
  onEdit?: () => void;
  onShare?: () => void;
  onCreate?: () => void;
  added?: boolean;
  match?: Match;
  onAdd?: () => void;
  onMessage?: (match: Match) => void;
  connectionsCount?: number;
  selfProfile?: Raver | null;
}

export const RaverProfileView: React.FC<Props> = ({
  userId,
  currentUserId,
  isSelf,
  onBack,
  onEdit,
  onShare,
  onCreate,
  added,
  match,
  onAdd,
  onMessage,
  connectionsCount = 0,
  selfProfile,
}) => {
  const [profile, setProfile] = useState<Raver | null>(isSelf && selfProfile ? selfProfile : null);
  const [loading, setLoading] = useState(!profile);
  const [tab, setTab] = useState<"posts" | "photos" | "passport">("posts");
  const [posts, setPosts] = useState<PostTile[]>([]);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [viewer, setViewer] = useState<{ url: string; post?: PostTile } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!isSelf || !selfProfile) {
        setLoading(true);
        const { data } = await db
          .from("partner_profiles")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();
        if (!cancelled) {
          setProfile(data ?? null);
          setLoading(false);
        }
      }
      const { data: postData } = await db
        .from("partner_posts")
        .select("id, content, media_urls, media_type, likes_count, comments_count, edition_tag, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(60);

      if (!cancelled) {
        if (postData && postData.length > 0) {
          setPosts(postData);
        } else {
          // If no posts in partner_posts yet, synthesize from profile photo_urls so the grid is never blank
          const currentPhotos = (isSelf && selfProfile ? selfProfile.photo_urls : profile?.photo_urls) ?? [];
          if (currentPhotos.length > 0) {
            const synth: PostTile[] = currentPhotos.map((url, i) => ({
              id: `reg-${userId}-${i}`,
              content: (isSelf && selfProfile ? selfProfile.bio : profile?.bio) || "Rave Ready! 🔊✨",
              media_urls: [url],
              media_type: "image",
              likes_count: 0,
              comments_count: 0,
              edition_tag: "Edition 20.0",
              created_at: new Date().toISOString(),
            }));
            setPosts(synth);
          } else {
            setPosts([]);
          }
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [userId, isSelf, selfProfile]);

  const photos = (profile?.photo_urls ?? []).filter(Boolean);
  const postTiles = posts.filter((p) => p.media_urls?.length);

  const stat = (value: number | string, label: string) => (
    <div className="text-center">
      <div className="text-base font-semibold text-white leading-tight">{value}</div>
      <div className="text-sm text-white/90">{label}</div>
    </div>
  );

  const tabBtn = (id: typeof tab, icon: React.ReactNode, label: string) => (
    <button
      onClick={() => setTab(id)}
      aria-label={label}
      className={`flex-1 h-11 flex items-center justify-center border-t ${
        tab === id ? "border-white text-white" : "border-transparent text-[#737373]"
      }`}
    >
      {icon}
    </button>
  );

  return (
    <div className="text-white pb-20">
      {/* Top bar */}
      <div className="sticky top-0 z-20 bg-black h-12 px-4 flex items-center justify-between">
        {isSelf ? (
          <button onClick={onCreate} aria-label="New post" className="p-1 -ml-1">
            <Plus size={28} strokeWidth={1.75} />
          </button>
        ) : (
          <button onClick={onBack} aria-label="Back" className="p-1 -ml-1">
            <ChevronLeft size={28} strokeWidth={2} />
          </button>
        )}

        <span className="font-semibold text-base tracking-tight truncate max-w-[200px]">
          {profile?.display_name ?? "Profile"}
        </span>

        {isSelf ? (
          <div className="w-8" />
        ) : (
          <button onClick={() => setReporting(true)} aria-label="More" className="p-1 -mr-1">
            <MoreHorizontal size={24} />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="animate-spin text-[#a8a8a8]" size={26} />
        </div>
      ) : !profile ? (
        <p className="text-center text-sm text-[#a8a8a8] py-24">This profile isn't available.</p>
      ) : (
        <>
          <div className="px-4 pt-3">
            <div className="flex items-center gap-6">
              <RaverAvatar src={photos[0]} name={profile.display_name} size={86} />
              <div className="flex-1 flex justify-around">
                {stat(postTiles.length || photos.length, "posts")}
                {isSelf ? stat(connectionsCount, "ravers") : stat(photos.length, "photos")}
                {stat(profile.verified_editions_count || 0, "editions")}
              </div>
            </div>

            <div className="mt-3 space-y-0.5">
              <p className="text-sm font-semibold">
                {profile.display_name}
                {profile.age ? `, ${profile.age}` : ""}
              </p>
              {profile.bio && <p className="text-sm whitespace-pre-line">{profile.bio}</p>}
              {!!profile.looking_for?.length && (
                <p className="text-sm text-[#a8a8a8]">Looking for {profile.looking_for.join(", ")}</p>
              )}
            </div>

            <div className="flex gap-2 mt-4">
              {isSelf ? (
                <>
                  <button
                    onClick={onEdit}
                    className="flex-1 h-8 rounded-lg bg-[#363636] hover:bg-[#4a4a4a] text-sm font-semibold"
                  >
                    Edit profile
                  </button>
                  <button
                    onClick={onShare}
                    className="flex-1 h-8 rounded-lg bg-[#363636] hover:bg-[#4a4a4a] text-sm font-semibold"
                  >
                    Share profile
                  </button>
                </>
              ) : (
                <>
                  {added ? (
                    <button
                      disabled
                      className="flex-1 h-8 rounded-lg bg-[#363636] text-sm font-semibold text-white/90"
                    >
                      {match ? "Connected" : "Added"}
                    </button>
                  ) : (
                    <button
                      onClick={onAdd}
                      className="flex-1 h-8 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] text-sm font-semibold"
                    >
                      Add
                    </button>
                  )}
                  {match && (
                    <button
                      onClick={() => onMessage(match)}
                      className="flex-1 h-8 rounded-lg bg-[#363636] hover:bg-[#4a4a4a] text-sm font-semibold"
                    >
                      Message
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex mt-4 border-b border-[#262626]">
            {tabBtn("posts", <Grid3x3 size={24} strokeWidth={1.5} />, "Posts")}
            {tabBtn("photos", <UserSquare size={26} strokeWidth={1.5} />, "Photos")}
            {isSelf && tabBtn("passport", <Ticket size={25} strokeWidth={1.5} />, "Passport")}
          </div>

          {tab === "posts" &&
            (postTiles.length ? (
              <div className="grid grid-cols-3 gap-[2px]">
                {postTiles.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setViewer({ url: p.media_urls![0], post: p })}
                    className="aspect-square bg-[#121212] overflow-hidden"
                  >
                    {p.media_type === "video" ? (
                      <video src={p.media_urls![0]} className="w-full h-full object-cover" muted playsInline />
                    ) : (
                      <img src={p.media_urls![0]} alt="" loading="lazy" className="w-full h-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-14 space-y-2">
                <div className="w-16 h-16 rounded-full border-2 border-white flex items-center justify-center mx-auto">
                  <Camera size={30} strokeWidth={1.5} />
                </div>
                <h3 className="text-2xl font-bold pt-1">{isSelf ? "Share photos" : "No posts yet"}</h3>
                <p className="text-sm text-[#a8a8a8] max-w-xs mx-auto">
                  {isSelf
                    ? "When you share rave fits and festival moments, they'll appear on your profile."
                    : "When this raver posts, their photos will appear here."}
                </p>
                {isSelf && onCreate && (
                  <button onClick={onCreate} className="text-sm font-semibold text-[#0095f6] hover:underline pt-2 block mx-auto">
                    Share your first photo
                  </button>
                )}
              </div>
            ))}

          {tab === "photos" && (
            <div className="grid grid-cols-3 gap-[2px]">
              {photos.map((src, i) => (
                <button
                  key={i}
                  onClick={() => setViewer({ url: src })}
                  className="aspect-square bg-[#121212] overflow-hidden"
                >
                  <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {tab === "passport" && isSelf && (
            <div className="p-4">
              <RaverEditionPassport
                count={profile.verified_editions_count || 0}
                displayName={profile.display_name}
              />
            </div>
          )}
        </>
      )}

      {/* Lightbox / Post Detail View */}
      <Dialog open={!!viewer} onOpenChange={(open) => !open && setViewer(null)}>
        <DialogContent className="bg-[#121212] border-white/10 text-white max-w-md p-0 rounded-2xl overflow-hidden">
          <div className="relative aspect-square bg-black">
            {viewer?.url && <img src={viewer.url} alt="" className="w-full h-full object-cover" />}
            <button
              onClick={() => setViewer(null)}
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center"
            >
              <X size={14} />
            </button>
          </div>
          {viewer?.post && (
            <div className="p-4 space-y-2">
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1">
                  <Heart size={15} className="fill-[#ff3040] text-[#ff3040]" />
                  {viewer.post.likes_count} likes
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle size={15} />
                  {viewer.post.comments_count} comments
                </span>
              </div>
              {viewer.post.content && (
                <p className="text-xs text-white/90 leading-relaxed">{viewer.post.content}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RaverProfileView;
