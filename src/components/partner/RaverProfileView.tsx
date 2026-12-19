import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Camera, Grid3x3, Loader2, Menu, MoreHorizontal, Plus, Ticket, UserSquare, Heart, MessageCircle, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import RaverAvatar from "./RaverAvatar";
import ReportDialog from "./ReportDialog";
import { RaverEditionPassport } from "./RaverEditionPassport";
import type { InboxMatch } from "@/hooks/usePartnerInbox";

const db = supabase as any;

type ProfileData = {
  user_id: string;
  display_name: string;
  age: number | null;
  gender?: string | null;
  bio?: string | null;
  looking_for?: string[] | null;
  photo_urls: string[] | null;
  verified_editions_count?: number | null;
};

type Post = {
  id: string;
  content: string | null;
  media_urls: string[] | null;
  media_type: string | null;
  likes_count: number;
  comments_count: number;
  edition_tag: string | null;
  created_at: string;
};

type Props = {
  userId: string;
  currentUserId: string;
  isSelf: boolean;
  selfProfile?: ProfileData;
  added: boolean;
  onAdd: () => void;
  match?: InboxMatch | null;
  onMessage: (m: InboxMatch) => void;
  connectionsCount?: number;
  onBack?: () => void;
  onCreate?: () => void;
  onMenu?: () => void;
  onEdit?: () => void;
  onShare?: () => void;
  onBlocked?: () => void;
};

const RaverProfileView = ({
  userId,
  currentUserId,
  isSelf,
  selfProfile,
  added,
  onAdd,
  match,
  onMessage,
  connectionsCount = 0,
  onBack,
  onCreate,
  onMenu,
  onEdit,
  onShare,
  onBlocked,
}: Props) => {
  const [profile, setProfile] = useState<ProfileData | null>(isSelf ? selfProfile ?? null : null);
  const [loading, setLoading] = useState(!isSelf);
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<"posts" | "photos" | "passport">("posts");
  const [viewer, setViewer] = useState<{ url: string; post?: Post } | null>(null);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (isSelf && selfProfile) setProfile(selfProfile);
  }, [isSelf, selfProfile]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!isSelf) {
        setLoading(true);
        const { data } = await db
          .from("partner_profiles")
          .select("*")
          .eq("user_id", userId)
          .eq("status", "approved")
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
      if (!cancelled) setPosts(postData ?? []);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [userId, isSelf]);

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
    <div className="text-white">
      {/* Top bar */}
      <div className="sticky top-0 z-20 bg-black h-12 px-4 flex items-center justify-between">
        {isSelf ? (
          <button onClick={onCreate} aria-label="New post" className="p-1 -ml-1">
            <Plus size={28} strokeWidth={1.75} />
          </button>
        ) : (
          <button onClick={onBack} aria-label="Back" className="p-1 -ml-1">
            <ArrowLeft size={26} strokeWidth={1.75} />
          </button>
        )}
        <h1 className="text-base font-bold truncate max-w-[60%]">{profile?.display_name ?? ""}</h1>
        {isSelf ? (
          <button onClick={onMenu} aria-label="Menu" className="p-1 -mr-1">
            <Menu size={26} strokeWidth={1.75} />
          </button>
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
                {stat(postTiles.length, "posts")}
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
                {isSelf && (
                  <>
                    <p className="text-sm text-[#a8a8a8]">When you share photos, they'll appear on your profile.</p>
                    <button onClick={onCreate} className="text-sm font-semibold text-[#0095f6] hover:text-white">
                      Share your first photo
                    </button>
                  </>
                )}
              </div>
            ))}

          {tab === "photos" &&
            (photos.length ? (
              <div className="grid grid-cols-3 gap-[2px]">
                {photos.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setViewer({ url })}
                    className="aspect-square bg-[#121212] overflow-hidden"
                  >
                    <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-center text-sm text-[#a8a8a8] py-14">No photos.</p>
            ))}

          {tab === "passport" && isSelf && (
            <div className="p-4">
              <RaverEditionPassport
                displayName={profile.display_name}
                count={profile.verified_editions_count || 0}
              />
            </div>
          )}
        </>
      )}

      {/* Photo / post viewer */}
      <Dialog open={!!viewer} onOpenChange={(o) => !o && setViewer(null)}>
        <DialogContent className="max-w-md p-0 bg-black border-[#262626] text-white gap-0 overflow-hidden [&>button]:hidden">
          <DialogTitle className="sr-only">Photo</DialogTitle>
          {viewer && (
            <div>
              <div className="flex items-center justify-between px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <RaverAvatar src={photos[0]} name={profile?.display_name} size={32} />
                  <span className="text-sm font-semibold">{profile?.display_name}</span>
                </div>
                <button onClick={() => setViewer(null)} aria-label="Close">
                  <X size={22} />
                </button>
              </div>
              {viewer.post?.media_type === "video" ? (
                <video src={viewer.url} controls playsInline className="w-full max-h-[70vh] bg-black" />
              ) : (
                <img src={viewer.url} alt="" className="w-full max-h-[70vh] object-contain bg-black" />
              )}
              {viewer.post && (
                <div className="px-3 py-3 space-y-1.5">
                  <div className="flex gap-4 text-sm text-[#a8a8a8]">
                    <span className="flex items-center gap-1.5">
                      <Heart size={16} /> {viewer.post.likes_count}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageCircle size={16} /> {viewer.post.comments_count}
                    </span>
                  </div>
                  {viewer.post.content && (
                    <p className="text-sm">
                      <span className="font-semibold mr-1.5">{profile?.display_name}</span>
                      {viewer.post.content}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {reporting && !isSelf && (
        <ReportDialog
          reportedUserId={userId}
          currentUserId={currentUserId}
          onClose={() => {
            setReporting(false);
            onBlocked?.();
          }}
        />
      )}
    </div>
  );
};

export default RaverProfileView;
