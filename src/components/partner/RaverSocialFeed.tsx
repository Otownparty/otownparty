import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Image as ImageIcon,
  Loader2,
  X,
  Plus,
  Search,
  MoreHorizontal,
  Camera,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import RaverAvatar from "./RaverAvatar";
import type { Raver } from "@/hooks/useRavers";

const db = supabase as any;

interface PostAuthor {
  user_id: string;
  display_name: string;
  photo_urls: string[];
}

interface PostComment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  author?: PostAuthor;
}

interface FeedPost {
  id: string;
  user_id: string;
  content: string | null;
  media_urls: string[];
  media_type: string;
  edition_tag: string | null;
  likes_count: number;
  comments_count: number;
  created_at: string;
  author?: PostAuthor;
  has_liked?: boolean;
  has_saved?: boolean;
}

interface Props {
  mode: "home" | "explore";
  currentUserId: string;
  currentUserProfile: { display_name: string; photo_urls: string[] };
  ravers: Raver[];
  raversLoading: boolean;
  addedIds: Set<string>;
  onAdd: (userId: string) => void;
  onOpenProfile: (userId: string) => void;
  createOpen: boolean;
  setCreateOpen: (open: boolean) => void;
}

const LIKE_RED = "#ff3040";
const STORY_RING = "linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)";
const LOCATION_TAGS = ["Edition 20.0", "Rave Grounds", "Main Stage", "Afterparty", "Fit Check"];
const DAY = 24 * 60 * 60 * 1000;

const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric" });
};

const shortAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return `${Math.floor(s / 604800)}w`;
};

/* Photo area of a post: swipeable when there are several photos, double-tap to like. */
const PostMedia = ({
  post,
  burst,
  onDoubleTap,
}: {
  post: FeedPost;
  burst: boolean;
  onDoubleTap: () => void;
}) => {
  const [idx, setIdx] = useState(0);
  const lastTap = useRef(0);
  const urls = post.media_urls || [];

  const handleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) onDoubleTap();
    lastTap.current = now;
  };

  return (
    <div className="relative w-full bg-black select-none" onClick={handleTap}>
      <div
        className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIdx(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {urls.map((url, i) => (
          <div key={i} className="w-full shrink-0 snap-center aspect-[4/5] bg-[#121212]">
            {post.media_type === "video" ? (
              <video src={url} controls playsInline className="w-full h-full object-cover" />
            ) : (
              <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" draggable={false} />
            )}
          </div>
        ))}
      </div>

      {urls.length > 1 && (
        <>
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-medium">
            {idx + 1}/{urls.length}
          </div>
          <div className="absolute -bottom-5 left-0 right-0 flex justify-center gap-1 pointer-events-none">
            {urls.map((_, i) => (
              <span
                key={i}
                className={`w-1.5 h-1.5 rounded-full ${i === idx ? "bg-[#0095f6]" : "bg-[#555]"}`}
              />
            ))}
          </div>
        </>
      )}

      {burst && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-scale-up">
          <Heart size={90} className="text-white fill-white drop-shadow-lg" />
        </div>
      )}
    </div>
  );
};

/* One "Suggested for you" row. */
const SuggestedRow = ({
  raver,
  added,
  onAdd,
  onOpen,
}: {
  raver: Raver;
  added: boolean;
  onAdd: () => void;
  onOpen: () => void;
}) => (
  <div className="flex items-center gap-3 py-2">
    <button onClick={onOpen} className="flex items-center gap-3 flex-1 min-w-0 text-left">
      <RaverAvatar src={raver.photo_urls?.[0]} name={raver.display_name} size={44} />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white truncate">{raver.display_name}</p>
        <p className="text-xs text-[#a8a8a8] truncate">
          {raver.bio?.trim() || "On RaveMeet"}
        </p>
      </div>
    </button>
    {added ? (
      <span className="text-sm font-semibold text-[#a8a8a8] px-3">Added</span>
    ) : (
      <button
        onClick={onAdd}
        className="text-sm font-semibold text-white bg-[#0095f6] hover:bg-[#1877f2] rounded-lg px-4 h-8"
      >
        Add
      </button>
    )}
  </div>
);

export const RaverSocialFeed = ({
  mode,
  currentUserId,
  currentUserProfile,
  ravers,
  raversLoading,
  addedIds,
  onAdd,
  onOpenProfile,
  createOpen,
  setCreateOpen,
}: Props) => {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);

  const [newContent, setNewContent] = useState("");
  const [editionTag, setEditionTag] = useState<string | null>(null);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, PostComment[]>>({});
  const [newCommentText, setNewCommentText] = useState("");
  const [commenting, setCommenting] = useState(false);

  const [heartBurstPostId, setHeartBurstPostId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchFeed = async () => {
    try {
      const { data: postsData, error: postsError } = await db
        .from("partner_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);

      if (postsError || !postsData) {
        setLoading(false);
        return;
      }

      const { data: userLikes } = await db
        .from("partner_post_likes")
        .select("post_id")
        .eq("user_id", currentUserId);
      const likedPostIds = new Set((userLikes || []).map((l: any) => l.post_id));

      const userIds = Array.from(new Set((postsData as FeedPost[]).map((p) => p.user_id)));
      const { data: authors } = await db
        .from("partner_profiles")
        .select("user_id, display_name, photo_urls")
        .in("user_id", userIds);
      const authorsMap = new Map((authors || []).map((a: any) => [a.user_id, a]));

      setPosts(
        (postsData as FeedPost[]).map((p) => ({
          ...p,
          author:
            (authorsMap.get(p.user_id) as PostAuthor | undefined) || {
              user_id: p.user_id,
              display_name: "Raver",
              photo_urls: [],
            },
          has_liked: likedPostIds.has(p.id),
        }))
      );
    } catch (e) {
      console.error("Feed load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, [currentUserId]);

  const resetCreate = () => {
    setNewContent("");
    setEditionTag(null);
    setMediaFiles([]);
    setMediaPreviews([]);
  };

  const handleSelectMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const files = Array.from(e.target.files);
    setMediaFiles((prev) => [...prev, ...files]);
    setMediaPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  };

  const removeMedia = (index: number) => {
    setMediaFiles((prev) => prev.filter((_, i) => i !== index));
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreatePost = async () => {
    if (!newContent.trim() && mediaFiles.length === 0) {
      toast.error("Add a photo or a caption");
      return;
    }
    setPosting(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of mediaFiles) {
        const ext = file.name.split(".").pop();
        const path = `${currentUserId}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error: uploadErr } = await supabase.storage.from("partner-photos").upload(path, file);
        if (!uploadErr) {
          const { data: pubData } = supabase.storage.from("partner-photos").getPublicUrl(path);
          if (pubData?.publicUrl) uploadedUrls.push(pubData.publicUrl);
        }
      }

      const isVideo = mediaFiles.some((f) => f.type.startsWith("video/"));
      const { data: newPost, error: postErr } = await db
        .from("partner_posts")
        .insert({
          user_id: currentUserId,
          content: newContent.trim() || null,
          media_urls: uploadedUrls,
          media_type: isVideo ? "video" : "image",
          edition_tag: editionTag,
        })
        .select()
        .single();
      if (postErr) throw postErr;

      resetCreate();
      setCreateOpen(false);
      toast.success("Shared");

      if (newPost) {
        setPosts((prev) => [
          {
            ...newPost,
            author: {
              user_id: currentUserId,
              display_name: currentUserProfile.display_name,
              photo_urls: currentUserProfile.photo_urls,
            },
            has_liked: false,
            likes_count: 0,
            comments_count: 0,
          },
          ...prev,
        ]);
      }
    } catch (e: any) {
      toast.error(e.message || "Couldn't share your post");
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (post: FeedPost) => {
    const isLiked = post.has_liked;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, has_liked: !isLiked, likes_count: isLiked ? Math.max(0, p.likes_count - 1) : p.likes_count + 1 }
          : p
      )
    );
    try {
      if (isLiked) {
        await db.from("partner_post_likes").delete().eq("post_id", post.id).eq("user_id", currentUserId);
      } else {
        await db.from("partner_post_likes").insert({ post_id: post.id, user_id: currentUserId });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDoubleTap = (post: FeedPost) => {
    setHeartBurstPostId(post.id);
    setTimeout(() => setHeartBurstPostId(null), 900);
    if (!post.has_liked) toggleLike(post);
  };

  const toggleSave = (postId: string) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, has_saved: !p.has_saved } : p)));
  };

  const loadComments = async (postId: string) => {
    setOpenCommentsPostId(postId);
    try {
      const { data: commentsData } = await db
        .from("partner_post_comments")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });
      if (!commentsData) return;

      const userIds = Array.from(new Set((commentsData as any[]).map((c) => c.user_id)));
      const { data: authors } = await db
        .from("partner_profiles")
        .select("user_id, display_name, photo_urls")
        .in("user_id", userIds);
      const authorsMap = new Map((authors || []).map((a: any) => [a.user_id, a]));

      const enriched = (commentsData as any[]).map((c) => ({
        ...c,
        author: authorsMap.get(c.user_id) || { user_id: c.user_id, display_name: "Raver", photo_urls: [] },
      }));
      setComments((prev) => ({ ...prev, [postId]: enriched }));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!newCommentText.trim()) return;
    setCommenting(true);
    try {
      const { data: newC, error } = await db
        .from("partner_post_comments")
        .insert({ post_id: postId, user_id: currentUserId, content: newCommentText.trim() })
        .select()
        .single();
      if (error) throw error;

      const enriched: PostComment = {
        ...newC,
        author: {
          user_id: currentUserId,
          display_name: currentUserProfile.display_name,
          photo_urls: currentUserProfile.photo_urls,
        },
      };
      setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), enriched] }));
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p)));
      setNewCommentText("");
    } catch (e: any) {
      toast.error(e.message || "Couldn't post comment");
    } finally {
      setCommenting(false);
    }
  };

  const handleShare = async (post: FeedPost) => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "RaveMeet",
          text: `${post.author?.display_name || "A raver"} on RaveMeet`,
          url,
        });
      } catch {}
    } else {
      navigator.clipboard.writeText(url);
      toast.success("Link copied");
    }
  };

  const recentPosterIds = new Set(
    posts.filter((p) => Date.now() - new Date(p.created_at).getTime() < DAY).map((p) => p.user_id)
  );

  /* ---------------------------------- EXPLORE ---------------------------------- */
  const q = searchQuery.trim().toLowerCase();
  const matchedRavers = q
    ? ravers.filter(
        (r) => r.display_name?.toLowerCase().includes(q) || r.bio?.toLowerCase().includes(q)
      )
    : [];

  // One grid of real photos: posts first, then every member's registered photos.
  const exploreTiles = [
    ...posts.flatMap((p) =>
      (p.media_type === "video" ? [] : (p.media_urls || []).slice(0, 1)).map((url) => ({
        key: `post-${p.id}`,
        url,
        owner: p.user_id,
      }))
    ),
    ...ravers.flatMap((r) =>
      (r.photo_urls || []).filter(Boolean).map((url, i) => ({
        key: `raver-${r.user_id}-${i}`,
        url,
        owner: r.user_id,
      }))
    ),
  ];

  const exploreView = (
    <div>
      <div className="sticky top-0 z-20 bg-black px-4 pt-3 pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a8a8a8]" size={16} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-9 pl-9 pr-9 rounded-lg bg-[#262626] text-white text-sm placeholder:text-[#a8a8a8] outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#a8a8a8] text-black flex items-center justify-center"
            >
              <X size={10} strokeWidth={3} />
            </button>
          )}
        </div>
      </div>

      {q ? (
        <div className="px-4">
          {matchedRavers.length ? (
            matchedRavers.map((r) => (
              <SuggestedRow
                key={r.user_id}
                raver={r}
                added={addedIds.has(r.user_id)}
                onAdd={() => onAdd(r.user_id)}
                onOpen={() => onOpenProfile(r.user_id)}
              />
            ))
          ) : (
            <p className="text-center text-sm text-[#a8a8a8] py-16">No results found.</p>
          )}
        </div>
      ) : ravers.length === 0 && posts.length === 0 ? (
        <div className="flex justify-center py-20">
          {loading || raversLoading ? (
            <Loader2 className="animate-spin text-[#a8a8a8]" size={26} />
          ) : (
            <p className="text-sm text-[#a8a8a8]">Nothing to explore yet.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-[2px]">
          {exploreTiles.map((t) => (
            <button
              key={t.key}
              onClick={() => onOpenProfile(t.owner)}
              className="relative aspect-square bg-[#121212] overflow-hidden"
            >
              <img src={t.url} alt="" loading="lazy" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );

  /* ------------------------------------ HOME ------------------------------------ */
  const suggestions = ravers.filter((r) => !addedIds.has(r.user_id)).slice(0, 8);

  const homeView = (
    <div>
      {/* Stories-style row: real members only */}
      <div className="flex gap-4 overflow-x-auto scrollbar-none px-3 pt-3 pb-3">
        <button
          onClick={() => setCreateOpen(true)}
          className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]"
        >
          <div className="relative w-[70px] h-[70px] flex items-center justify-center">
            <RaverAvatar
              src={currentUserProfile.photo_urls?.[0]}
              name={currentUserProfile.display_name}
              size={66}
            />
            <div className="absolute bottom-0 right-0 w-[22px] h-[22px] rounded-full bg-[#0095f6] text-white flex items-center justify-center border-[3px] border-black">
              <Plus size={12} strokeWidth={3.5} />
            </div>
          </div>
          <span className="text-xs text-[#a8a8a8] truncate max-w-[74px]">Your story</span>
        </button>

        {ravers.slice(0, 24).map((r) => {
          const live = recentPosterIds.has(r.user_id);
          return (
            <button
              key={r.user_id}
              onClick={() => onOpenProfile(r.user_id)}
              className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]"
            >
              <div
                className="w-[70px] h-[70px] rounded-full p-[2.5px] flex items-center justify-center"
                style={{ background: live ? STORY_RING : "#363636" }}
              >
                <div className="w-full h-full rounded-full bg-black p-[2px]">
                  <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={62} />
                </div>
              </div>
              <span className="text-xs text-white truncate max-w-[74px]">{r.display_name}</span>
            </button>
          );
        })}
        {ravers.length === 0 && raversLoading &&
          [0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]">
              <div className="w-[70px] h-[70px] rounded-full bg-[#1a1a1a] animate-pulse" />
              <div className="h-2.5 w-12 rounded bg-[#1a1a1a] animate-pulse" />
            </div>
          ))}
      </div>
      <div className="border-b border-[#262626]" />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-[#a8a8a8]" size={26} />
        </div>
      ) : posts.length === 0 ? (
        <div className="px-4 pt-10 pb-6">
          <div className="text-center space-y-2 mb-8">
            <div className="w-16 h-16 rounded-full border-2 border-white flex items-center justify-center mx-auto">
              <Camera size={30} strokeWidth={1.5} />
            </div>
            <h3 className="text-xl font-semibold text-white pt-1">Share photos</h3>
            <p className="text-sm text-[#a8a8a8]">When you share photos, they'll appear here.</p>
            <button
              onClick={() => setCreateOpen(true)}
              className="text-sm font-semibold text-[#0095f6] hover:text-white"
            >
              Share your first photo
            </button>
          </div>

          {suggestions.length > 0 && (
            <>
              <p className="text-sm font-semibold text-white mb-1">Suggested for you</p>
              {suggestions.map((r) => (
                <SuggestedRow
                  key={r.user_id}
                  raver={r}
                  added={addedIds.has(r.user_id)}
                  onAdd={() => onAdd(r.user_id)}
                  onOpen={() => onOpenProfile(r.user_id)}
                />
              ))}
            </>
          )}
        </div>
      ) : (
        posts.map((post) => {
          const authorName = post.author?.display_name || "Raver";
          return (
            <article key={post.id} id={`post-${post.id}`} className="border-b border-[#262626] pb-3 mb-1">
              <div className="flex items-center justify-between px-3 py-2.5">
                <button
                  onClick={() => onOpenProfile(post.user_id)}
                  className="flex items-center gap-2.5 min-w-0 text-left"
                >
                  <RaverAvatar src={post.author?.photo_urls?.[0]} name={authorName} size={32} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white leading-tight truncate">
                      {authorName}
                      <span className="text-[#a8a8a8] font-normal"> · {shortAgo(post.created_at)}</span>
                    </p>
                    {post.edition_tag && (
                      <p className="text-xs text-white/80 leading-tight truncate">{post.edition_tag}</p>
                    )}
                  </div>
                </button>
                <button
                  onClick={() => handleShare(post)}
                  aria-label="More"
                  className="p-1.5 text-white hover:text-[#a8a8a8]"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>

              {post.media_urls?.length > 0 && (
                <PostMedia
                  post={post}
                  burst={heartBurstPostId === post.id}
                  onDoubleTap={() => handleDoubleTap(post)}
                />
              )}

              <div className={`px-3 space-y-1.5 ${post.media_urls?.length > 1 ? "pt-7" : "pt-3"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => toggleLike(post)}
                      aria-label={post.has_liked ? "Unlike" : "Like"}
                      className="active:scale-110 transition-transform"
                    >
                      <Heart
                        size={26}
                        strokeWidth={1.75}
                        style={post.has_liked ? { color: LIKE_RED, fill: LIKE_RED } : undefined}
                        className={post.has_liked ? "" : "text-white hover:text-[#a8a8a8]"}
                      />
                    </button>
                    <button onClick={() => loadComments(post.id)} aria-label="Comment" className="text-white hover:text-[#a8a8a8]">
                      <MessageCircle size={26} strokeWidth={1.75} />
                    </button>
                    <button onClick={() => handleShare(post)} aria-label="Share" className="text-white hover:text-[#a8a8a8]">
                      <Send size={24} strokeWidth={1.75} />
                    </button>
                  </div>
                  <button onClick={() => toggleSave(post.id)} aria-label="Save" className="text-white hover:text-[#a8a8a8]">
                    <Bookmark size={25} strokeWidth={1.75} className={post.has_saved ? "fill-white" : ""} />
                  </button>
                </div>

                {post.likes_count > 0 && (
                  <p className="text-sm font-semibold text-white">
                    {post.likes_count} {post.likes_count === 1 ? "like" : "likes"}
                  </p>
                )}

                {post.content && (
                  <p className="text-sm text-white leading-snug">
                    <button
                      onClick={() => onOpenProfile(post.user_id)}
                      className="font-semibold mr-1.5"
                    >
                      {authorName}
                    </button>
                    {post.content}
                  </p>
                )}

                {post.comments_count > 0 && (
                  <button
                    onClick={() => loadComments(post.id)}
                    className="text-sm text-[#a8a8a8] block"
                  >
                    View all {post.comments_count} comment{post.comments_count === 1 ? "" : "s"}
                  </button>
                )}

                <p className="text-[10px] uppercase tracking-wide text-[#a8a8a8]">
                  {timeAgo(post.created_at)}
                </p>
              </div>
            </article>
          );
        })
      )}
    </div>
  );

  return (
    <div className="w-full">
      {mode === "explore" ? exploreView : homeView}

      {/* NEW POST */}
      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) resetCreate();
        }}
      >
        <DialogContent className="max-w-md bg-[#262626] border-[#363636] text-white p-0 rounded-xl overflow-hidden gap-0">
          <DialogHeader className="px-4 h-11 flex items-center justify-center border-b border-[#363636] space-y-0">
            <DialogTitle className="text-base font-semibold text-white">New post</DialogTitle>
          </DialogHeader>

          <div className="p-4 space-y-4">
            {mediaPreviews.length > 0 ? (
              <div className="grid grid-cols-3 gap-1">
                {mediaPreviews.map((url, i) => (
                  <div key={i} className="relative aspect-square overflow-hidden bg-black">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeMedia(i)}
                      aria-label="Remove"
                      className="absolute top-1 right-1 bg-black/70 rounded-full p-1 text-white"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <label className="aspect-square bg-[#363636] flex items-center justify-center cursor-pointer">
                  <Plus size={22} />
                  <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleSelectMedia} />
                </label>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-3 py-10 cursor-pointer">
                <ImageIcon size={48} strokeWidth={1.25} />
                <span className="text-lg">Select photos or videos</span>
                <span className="bg-[#0095f6] text-white text-sm font-semibold rounded-lg px-4 h-8 flex items-center">
                  Select from device
                </span>
                <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleSelectMedia} />
              </label>
            )}

            <Textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Write a caption..."
              className="bg-transparent border-0 border-t border-[#363636] rounded-none px-0 text-sm min-h-[80px] focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-[#a8a8a8]"
            />

            <div className="flex gap-1.5 flex-wrap">
              {LOCATION_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setEditionTag(editionTag === tag ? null : tag)}
                  className={`text-xs px-3 py-1.5 rounded-full ${
                    editionTag === tag ? "bg-white text-black font-semibold" : "bg-[#363636] text-white"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <button
              onClick={handleCreatePost}
              disabled={posting}
              className="w-full h-9 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] text-white text-sm font-semibold flex items-center justify-center disabled:opacity-60"
            >
              {posting ? <Loader2 className="animate-spin" size={16} /> : "Share"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* COMMENTS */}
      <Dialog open={!!openCommentsPostId} onOpenChange={() => setOpenCommentsPostId(null)}>
        <DialogContent className="max-w-md bg-[#262626] border-[#363636] text-white p-0 rounded-xl max-h-[85vh] flex flex-col gap-0">
          <DialogHeader className="h-11 flex items-center justify-center border-b border-[#363636] space-y-0">
            <DialogTitle className="text-base font-semibold text-white">Comments</DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 p-4 min-h-[180px] max-h-[380px]">
            {openCommentsPostId && comments[openCommentsPostId]?.length ? (
              comments[openCommentsPostId].map((c) => (
                <div key={c.id} className="flex gap-3 text-sm">
                  <RaverAvatar src={c.author?.photo_urls?.[0]} name={c.author?.display_name} size={32} />
                  <div className="flex-1">
                    <p>
                      <span className="font-semibold mr-1.5">{c.author?.display_name || "Raver"}</span>
                      {c.content}
                    </p>
                    <span className="text-xs text-[#a8a8a8]">{shortAgo(c.created_at)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10">
                <p className="text-xl font-semibold">No comments yet.</p>
                <p className="text-sm text-[#a8a8a8] mt-1">Start the conversation.</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 p-3 border-t border-[#363636]">
            <RaverAvatar src={currentUserProfile.photo_urls?.[0]} name={currentUserProfile.display_name} size={32} />
            <input
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-[#a8a8a8]"
              onKeyDown={(e) => e.key === "Enter" && openCommentsPostId && handleAddComment(openCommentsPostId)}
            />
            <button
              disabled={commenting || !newCommentText.trim()}
              onClick={() => openCommentsPostId && handleAddComment(openCommentsPostId)}
              className="text-sm font-semibold text-[#0095f6] disabled:opacity-40"
            >
              Post
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
