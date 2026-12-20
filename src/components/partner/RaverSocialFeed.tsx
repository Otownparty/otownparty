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
  Maximize2,
  CheckCircle2,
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

const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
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
  onOpenLightbox,
}: {
  post: FeedPost;
  burst: boolean;
  onDoubleTap: () => void;
  onOpenLightbox: (url: string) => void;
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
          <div key={i} className="relative w-full shrink-0 snap-center aspect-[4/5] bg-[#121212] overflow-hidden">
            {post.media_type === "video" ? (
              <video src={url} controls playsInline className="w-full h-full object-cover" />
            ) : (
              <img
                src={url}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover cursor-pointer"
                draggable={false}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenLightbox(url);
                }}
              />
            )}
          </div>
        ))}
      </div>

      {urls.length > 1 && (
        <>
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-medium backdrop-blur-sm">
            {idx + 1}/{urls.length}
          </div>
          <div className="absolute -bottom-5 left-0 right-0 flex justify-center gap-1 pointer-events-none">
            {urls.map((_, i) => (
              <span
                key={i}
                className={`w-1.5 h-1.5 rounded-full transition-all ${i === idx ? "bg-[#0095f6] w-3" : "bg-[#555]"}`}
              />
            ))}
          </div>
        </>
      )}

      {burst && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-scale-up">
          <Heart size={90} className="text-white fill-white drop-shadow-2xl" />
        </div>
      )}
    </div>
  );
};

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
  const [exploreSearch, setExploreSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, PostComment[]>>({});
  const [newCommentText, setNewCommentText] = useState("");
  const [commenting, setCommenting] = useState(false);
  const [heartBurstPostId, setHeartBurstPostId] = useState<string | null>(null);

  const [postCaption, setPostCaption] = useState("");
  const [postMediaFiles, setPostMediaFiles] = useState<File[]>([]);
  const [postMediaPreviews, setPostMediaPreviews] = useState<string[]>([]);
  const [postEditionTag, setPostEditionTag] = useState<string | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const { data: postsData, error } = await db
        .from("partner_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40);

      if (error) throw error;
      if (!postsData || postsData.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const userIds = Array.from(new Set(postsData.map((p: any) => p.user_id)));
      const { data: profiles } = await db
        .from("partner_profiles")
        .select("user_id, display_name, photo_urls")
        .in("user_id", userIds);

      const profilesMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));

      const postIds = postsData.map((p: any) => p.id);
      const { data: userLikes } = await db
        .from("partner_post_likes")
        .select("post_id")
        .eq("user_id", currentUserId)
        .in("post_id", postIds);

      const likedPostIds = new Set((userLikes || []).map((l: any) => l.post_id));

      const enriched: FeedPost[] = postsData.map((p: any) => ({
        ...p,
        author: profilesMap.get(p.user_id) || {
          user_id: p.user_id,
          display_name: "Raver",
          photo_urls: [],
        },
        has_liked: likedPostIds.has(p.id),
      }));

      setPosts(enriched);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, [currentUserId]);

  const toggleLike = async (post: FeedPost) => {
    const isLiked = !!post.has_liked;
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
      toast.success("Link copied to clipboard");
    }
  };

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const combined = [...postMediaFiles, ...files].slice(0, 5);
    setPostMediaFiles(combined);
    const previews = combined.map((f) => URL.createObjectURL(f));
    setPostMediaPreviews(previews);
  };

  const removeMediaAt = (idx: number) => {
    const nextF = postMediaFiles.filter((_, i) => i !== idx);
    setPostMediaFiles(nextF);
    setPostMediaPreviews(nextF.map((f) => URL.createObjectURL(f)));
  };

  const resetCreate = () => {
    setPostCaption("");
    setPostMediaFiles([]);
    setPostMediaPreviews([]);
    setPostEditionTag(null);
  };

  const handleCreatePost = async () => {
    if (!postCaption.trim() && postMediaFiles.length === 0) {
      toast.error("Add a caption or a photo to post");
      return;
    }
    setSubmittingPost(true);
    try {
      const uploadedUrls: string[] = [];
      for (const f of postMediaFiles) {
        const ext = f.name.split(".").pop() || "jpg";
        const path = `posts/${currentUserId}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from("partner-photos").upload(path, f, { contentType: f.type });
        if (up.error) throw up.error;
        const { data: pub } = supabase.storage.from("partner-photos").getPublicUrl(path);
        uploadedUrls.push(pub.publicUrl);
      }

      const mediaType = postMediaFiles.some((f) => f.type.startsWith("video")) ? "video" : "image";

      const { data: created, error } = await db
        .from("partner_posts")
        .insert({
          user_id: currentUserId,
          content: postCaption.trim() || null,
          media_urls: uploadedUrls,
          media_type: mediaType,
          edition_tag: postEditionTag,
        })
        .select()
        .single();

      if (error) throw error;

      const newP: FeedPost = {
        ...created,
        author: {
          user_id: currentUserId,
          display_name: currentUserProfile.display_name,
          photo_urls: currentUserProfile.photo_urls,
        },
        has_liked: false,
      };

      setPosts((prev) => [newP, ...prev]);
      resetCreate();
      setCreateOpen(false);
      toast.success("Shared to RaveMeet!");
    } catch (e: any) {
      toast.error(e.message || "Couldn't share post");
    } finally {
      setSubmittingPost(false);
    }
  };

  /* ------------------------------------ EXPLORE VIEW ------------------------------------ */
  const filteredPosts = posts.filter((p) => {
    if (selectedTag && p.edition_tag !== selectedTag) return false;
    if (!exploreSearch.trim()) return true;
    const q = exploreSearch.toLowerCase();
    return (
      p.content?.toLowerCase().includes(q) ||
      p.author?.display_name.toLowerCase().includes(q) ||
      p.edition_tag?.toLowerCase().includes(q)
    );
  });

  const exploreView = (
    <div className="space-y-4">
      <div className="sticky top-0 z-20 bg-black/90 backdrop-blur-md px-4 pt-3 pb-3 space-y-2">
        <div className="relative flex items-center">
          <Search size={16} className="absolute left-3.5 text-[#a8a8a8]" />
          <input
            value={exploreSearch}
            onChange={(e) => setExploreSearch(e.target.value)}
            placeholder="Search fits, ravers, or editions..."
            className="w-full bg-[#262626] text-white text-sm rounded-xl pl-9 pr-3.5 py-2 outline-none placeholder:text-[#a8a8a8]"
          />
          {exploreSearch && (
            <button onClick={() => setExploreSearch("")} className="absolute right-3 text-[#a8a8a8]">
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
          <button
            onClick={() => setSelectedTag(null)}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              !selectedTag ? "bg-white text-black" : "bg-[#262626] text-white hover:bg-[#363636]"
            }`}
          >
            All Fits
          </button>
          {LOCATION_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedTag === tag ? "bg-primary text-primary-foreground" : "bg-[#262626] text-white hover:bg-[#363636]"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-0.5 sm:gap-1 px-1 sm:px-0">
        {filteredPosts.flatMap((post) =>
          (post.media_urls || []).map((url, idx) => (
            <button
              key={`${post.id}-${idx}`}
              onClick={() => setLightboxUrl(url)}
              className="relative aspect-square bg-[#1a1a1a] overflow-hidden group"
            >
              <img src={url} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 text-white text-xs font-bold">
                <span className="flex items-center gap-1">
                  <Heart size={14} className="fill-white" />
                  {post.likes_count}
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle size={14} className="fill-white" />
                  {post.comments_count}
                </span>
              </div>
            </button>
          ))
        )}
      </div>

      {!loading && filteredPosts.length === 0 && (
        <div className="text-center py-16 text-[#a8a8a8]">
          <p className="text-base font-semibold">No posts found</p>
          <p className="text-xs mt-1">Be the first to share festival fits and clips</p>
        </div>
      )}
    </div>
  );

  /* ------------------------------------ HOME VIEW ------------------------------------ */
  const homeView = (
    <div>
      {/* Stories row */}
      <div className="flex gap-4 overflow-x-auto scrollbar-none px-3 pt-3 pb-3 border-b border-[#262626]">
        <button onClick={() => setCreateOpen(true)} className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]">
          <div className="relative w-[66px] h-[66px]">
            <RaverAvatar
              src={currentUserProfile.photo_urls?.[0]}
              name={currentUserProfile.display_name}
              size={66}
              className="ring-2 ring-transparent"
            />
            <div className="absolute bottom-0 right-0 w-[22px] h-[22px] rounded-full bg-[#0095f6] text-white flex items-center justify-center border-[3px] border-black">
              <Plus size={12} strokeWidth={3.5} />
            </div>
          </div>
          <span className="text-xs text-[#a8a8a8] truncate max-w-[74px]">Your fit</span>
        </button>

        {ravers.slice(0, 20).map((r) => (
          <button
            key={r.user_id}
            onClick={() => onOpenProfile(r.user_id)}
            className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]"
          >
            <div
              className="w-[70px] h-[70px] rounded-full p-[2px] flex items-center justify-center"
              style={{ background: STORY_RING }}
            >
              <div className="w-full h-full rounded-full bg-black p-[2px]">
                <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={62} />
              </div>
            </div>
            <span className="text-xs text-white truncate max-w-[74px]">{r.display_name}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-16 px-4 space-y-3">
          <p className="text-xl font-bold text-white">Welcome to the Rave Feed</p>
          <p className="text-xs text-[#a8a8a8] max-w-sm mx-auto">
            Share your all-black outfit, favorite DJ clips, and festival moments with the Otown Party community.
          </p>
          <button
            onClick={() => setCreateOpen(true)}
            className="px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-semibold text-xs hover:brightness-110"
          >
            Post Your First Photo
          </button>
        </div>
      ) : (
        posts.map((post) => {
          const authorName = post.author?.display_name || "Raver";
          return (
            <article key={post.id} className="border-b border-[#262626] pb-4 mb-2">
              {/* Header */}
              <div className="flex items-center justify-between px-3 py-2.5">
                <button onClick={() => onOpenProfile(post.user_id)} className="flex items-center gap-2.5 min-w-0 text-left">
                  <RaverAvatar src={post.author?.photo_urls?.[0]} name={authorName} size={34} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white leading-tight truncate flex items-center gap-1">
                      {authorName}
                      <span className="text-[#a8a8a8] font-normal">· {shortAgo(post.created_at)}</span>
                    </p>
                    {post.edition_tag && (
                      <p className="text-xs text-primary font-medium leading-tight truncate">#{post.edition_tag}</p>
                    )}
                  </div>
                </button>
                <button onClick={() => handleShare(post)} aria-label="Share" className="p-1.5 text-white/80 hover:text-white">
                  <MoreHorizontal size={20} />
                </button>
              </div>

              {/* Media with zero layout shift */}
              {post.media_urls?.length > 0 && (
                <PostMedia
                  post={post}
                  burst={heartBurstPostId === post.id}
                  onDoubleTap={() => handleDoubleTap(post)}
                  onOpenLightbox={(url) => setLightboxUrl(url)}
                />
              )}

              {/* Action Bar */}
              <div className={`px-3 space-y-1.5 ${post.media_urls?.length > 1 ? "pt-6" : "pt-3"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button onClick={() => toggleLike(post)} className="active:scale-125 transition-transform" aria-label="Like">
                      <Heart
                        size={25}
                        strokeWidth={1.8}
                        style={post.has_liked ? { color: LIKE_RED, fill: LIKE_RED } : undefined}
                        className={post.has_liked ? "" : "text-white hover:text-[#a8a8a8]"}
                      />
                    </button>
                    <button onClick={() => loadComments(post.id)} aria-label="Comment" className="text-white hover:text-[#a8a8a8]">
                      <MessageCircle size={25} strokeWidth={1.8} />
                    </button>
                    <button onClick={() => handleShare(post)} aria-label="Share" className="text-white hover:text-[#a8a8a8]">
                      <Send size={23} strokeWidth={1.8} />
                    </button>
                  </div>
                  <button onClick={() => toggleSave(post.id)} aria-label="Save" className="text-white hover:text-[#a8a8a8]">
                    <Bookmark size={24} strokeWidth={1.8} className={post.has_saved ? "fill-white" : ""} />
                  </button>
                </div>

                {post.likes_count > 0 && (
                  <p className="text-sm font-semibold text-white">
                    {post.likes_count} {post.likes_count === 1 ? "like" : "likes"}
                  </p>
                )}

                {post.content && (
                  <p className="text-sm text-white leading-snug">
                    <button onClick={() => onOpenProfile(post.user_id)} className="font-semibold mr-1.5 hover:underline">
                      {authorName}
                    </button>
                    {post.content}
                  </p>
                )}

                {post.comments_count > 0 && (
                  <button onClick={() => loadComments(post.id)} className="text-xs text-[#a8a8a8] block hover:text-white pt-0.5">
                    View all {post.comments_count} comments
                  </button>
                )}

                <p className="text-[10px] uppercase tracking-wide text-[#737373]">{timeAgo(post.created_at)}</p>
              </div>
            </article>
          );
        })
      )}

      {/* Lightbox Dialog */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-md flex items-center justify-center p-2"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X size={24} />
          </button>
          <img
            src={lightboxUrl}
            alt=""
            className="max-h-[90vh] max-w-[95vw] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* New Post Modal */}
      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) resetCreate();
        }}
      >
        <DialogContent className="max-w-md bg-[#262626] border-[#363636] text-white p-0 rounded-2xl overflow-hidden overscroll-contain">
          <DialogHeader className="px-4 h-12 flex items-center justify-between border-b border-[#363636]">
            <DialogTitle className="text-sm font-semibold text-white">Share Rave Fit / Moment</DialogTitle>
          </DialogHeader>

          <div className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <RaverAvatar src={currentUserProfile.photo_urls?.[0]} name={currentUserProfile.display_name} size={36} />
              <span className="text-sm font-semibold text-white">{currentUserProfile.display_name}</span>
            </div>

            <Textarea
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
              placeholder="What's the rave vibe tonight? Mention your squad or outfit..."
              className="bg-transparent border-0 text-white text-sm outline-none resize-none p-0 focus-visible:ring-0 min-h-[70px]"
            />

            {/* Media previews */}
            {postMediaPreviews.length > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-2">
                {postMediaPreviews.map((src, i) => (
                  <div key={i} className="relative aspect-square rounded-lg overflow-hidden bg-black">
                    <img src={src} alt="" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeMediaAt(i)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Tag selector */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {LOCATION_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setPostEditionTag(postEditionTag === tag ? null : tag)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                    postEditionTag === tag
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-[#181818] border-[#363636] text-[#a8a8a8] hover:text-white"
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>

            <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleSelectFiles} />

            <div className="flex items-center justify-between pt-3 border-t border-[#363636]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 text-xs text-[#0095f6] hover:text-[#1877f2] font-semibold"
              >
                <ImageIcon size={18} />
                <span>Add Photos ({postMediaFiles.length}/5)</span>
              </button>

              <button
                disabled={submittingPost || (!postCaption.trim() && postMediaFiles.length === 0)}
                onClick={handleCreatePost}
                className="px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold hover:brightness-110 disabled:opacity-40 flex items-center gap-1.5"
              >
                {submittingPost ? <Loader2 size={14} className="animate-spin" /> : null}
                Share
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Comments Drawer / Modal */}
      <Dialog open={!!openCommentsPostId} onOpenChange={(o) => !o && setOpenCommentsPostId(null)}>
        <DialogContent className="max-w-md bg-[#262626] border-[#363636] text-white p-0 rounded-2xl overflow-hidden overscroll-contain">
          <DialogHeader className="px-4 h-11 flex items-center justify-center border-b border-[#363636]">
            <DialogTitle className="text-sm font-semibold text-white">Comments</DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto space-y-3.5 p-4 min-h-[180px] max-h-[360px]">
            {openCommentsPostId && comments[openCommentsPostId]?.length ? (
              comments[openCommentsPostId].map((c) => (
                <div key={c.id} className="flex gap-2.5 text-xs">
                  <RaverAvatar src={c.author?.photo_urls?.[0]} name={c.author?.display_name} size={30} />
                  <div className="flex-1">
                    <p className="text-white leading-relaxed">
                      <span className="font-semibold mr-1.5">{c.author?.display_name || "Raver"}</span>
                      {c.content}
                    </p>
                    <span className="text-[10px] text-[#a8a8a8]">{shortAgo(c.created_at)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-[#a8a8a8]">
                <p className="text-sm font-semibold">No comments yet</p>
                <p className="text-xs mt-1">Start the conversation</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 p-3 border-t border-[#363636] bg-[#1a1a1a]">
            <RaverAvatar src={currentUserProfile.photo_urls?.[0]} name={currentUserProfile.display_name} size={30} />
            <input
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 bg-transparent text-xs text-white outline-none placeholder:text-[#a8a8a8]"
              onKeyDown={(e) => e.key === "Enter" && openCommentsPostId && handleAddComment(openCommentsPostId)}
            />
            <button
              disabled={commenting || !newCommentText.trim()}
              onClick={() => openCommentsPostId && handleAddComment(openCommentsPostId)}
              className="text-xs font-semibold text-[#0095f6] disabled:opacity-40"
            >
              Post
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  return <div className="w-full">{mode === "explore" ? exploreView : homeView}</div>;
};
