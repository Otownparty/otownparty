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
  ChevronLeft,
  ChevronRight,
  Flame,
  Volume2,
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

interface RaverStory {
  id: string;
  user_id: string;
  media_url: string;
  media_type: string;
  caption?: string | null;
  created_at: string;
  author: PostAuthor;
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

/* Photo area of a post: swipeable carousel, double-tap to like. */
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
          <div key={i} className="min-w-full snap-start relative aspect-[4/5] bg-[#1a1a1a]">
            {post.media_type === "video" ? (
              <video src={url} className="w-full h-full object-cover" controls playsInline />
            ) : (
              <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenLightbox(url);
              }}
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-sm hover:bg-black/80 transition-colors"
              aria-label="View full screen"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        ))}
      </div>

      {urls.length > 1 && (
        <div className="absolute top-3 right-11 bg-black/70 backdrop-blur-sm text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
          {idx + 1}/{urls.length}
        </div>
      )}

      {urls.length > 1 && (
        <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1 pointer-events-none">
          {urls.map((_, i) => (
            <span
              key={i}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                i === idx ? "bg-[#0095f6] scale-125" : "bg-white/40"
              }`}
            />
          ))}
        </div>
      )}

      {burst && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-in zoom-in-50 fade-in duration-200">
          <Heart size={88} fill={LIKE_RED} stroke={LIKE_RED} className="drop-shadow-2xl" />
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

  // Feed post creation state
  const [postCaption, setPostCaption] = useState("");
  const [postMediaFiles, setPostMediaFiles] = useState<File[]>([]);
  const [postMediaPreviews, setPostMediaPreviews] = useState<string[]>([]);
  const [postEditionTag, setPostEditionTag] = useState<string | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dedicated Story creation state
  const [createStoryOpen, setCreateStoryOpen] = useState(false);
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyPreview, setStoryPreview] = useState<string | null>(null);
  const [storyCaption, setStoryCaption] = useState("");
  const [submittingStory, setSubmittingStory] = useState(false);
  const storyFileInputRef = useRef<HTMLInputElement>(null);

  // Dedicated Story viewer state
  const [activeStoryIdx, setActiveStoryIdx] = useState<number | null>(null);
  const [storyProgress, setStoryProgress] = useState(0);

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const { data: postsData, error } = await db
        .from("partner_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(80);

      if (error) throw error;

      if (!postsData || postsData.length === 0) {
        // Safe fallback: synthesize posts from registered ravers so feed is never blank
        const fallback: FeedPost[] = ravers
          .filter((r) => r.photo_urls && r.photo_urls.length > 0)
          .map((r, i) => ({
            id: `fallback-${r.user_id}-${i}`,
            user_id: r.user_id,
            content: r.bio || "Rave Ready! 🔊✨",
            media_urls: r.photo_urls,
            media_type: "image",
            edition_tag: "Edition 20.0",
            likes_count: 0,
            comments_count: 0,
            created_at: new Date().toISOString(),
            author: {
              user_id: r.user_id,
              display_name: r.display_name,
              photo_urls: r.photo_urls,
            },
            has_liked: false,
          }));
        setPosts(fallback);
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
  }, [currentUserId, ravers.length]);

  // Active stories pool: ravers with photos
  const activeStories: RaverStory[] = ravers
    .filter((r) => r.photo_urls && r.photo_urls.length > 0)
    .slice(0, 24)
    .map((r) => ({
      id: `story-${r.user_id}`,
      user_id: r.user_id,
      media_url: r.photo_urls[0],
      media_type: "image",
      caption: r.bio || "At Otown Party 20.0 🔥",
      created_at: new Date().toISOString(),
      author: {
        user_id: r.user_id,
        display_name: r.display_name,
        photo_urls: r.photo_urls,
      },
    }));

  // Story progress timer
  useEffect(() => {
    if (activeStoryIdx === null) {
      setStoryProgress(0);
      return;
    }

    setStoryProgress(0);
    const start = Date.now();
    const duration = 5000;

    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setStoryProgress(pct);

      if (elapsed >= duration) {
        clearInterval(interval);
        if (activeStoryIdx < activeStories.length - 1) {
          setActiveStoryIdx((prev) => (prev !== null ? prev + 1 : null));
        } else {
          setActiveStoryIdx(null);
        }
      }
    }, 50);

    return () => clearInterval(interval);
  }, [activeStoryIdx, activeStories.length]);

  const toggleLike = async (postId: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;

    const nowLiked = !post.has_liked;
    const delta = nowLiked ? 1 : -1;

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, has_liked: nowLiked, likes_count: Math.max(0, p.likes_count + delta) }
          : p
      )
    );

    if (nowLiked) {
      setHeartBurstPostId(postId);
      setTimeout(() => setHeartBurstPostId(null), 800);
    }

    try {
      if (nowLiked) {
        await db.from("partner_post_likes").insert({ post_id: postId, user_id: currentUserId });
      } else {
        await db.from("partner_post_likes").delete().eq("post_id", postId).eq("user_id", currentUserId);
      }
    } catch {
      // Revert if request fails
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, has_liked: !nowLiked, likes_count: Math.max(0, p.likes_count - delta) }
            : p
        )
      );
    }
  };

  const loadComments = async (postId: string) => {
    try {
      const { data, error } = await db
        .from("partner_post_comments")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const userIds = Array.from(new Set((data || []).map((c: any) => c.user_id)));
      const { data: profiles } = await db
        .from("partner_profiles")
        .select("user_id, display_name, photo_urls")
        .in("user_id", userIds);

      const pMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));
      const enriched = (data || []).map((c: any) => ({
        ...c,
        author: pMap.get(c.user_id) || {
          user_id: c.user_id,
          display_name: "Raver",
          photo_urls: [],
        },
      }));

      setComments((prev) => ({ ...prev, [postId]: enriched }));
    } catch (e: any) {
      console.error(e);
    }
  };

  const handleOpenComments = (postId: string) => {
    setOpenCommentsPostId(postId);
    loadComments(postId);
  };

  const handleAddComment = async (postId: string) => {
    if (!newCommentText.trim()) return;
    setCommenting(true);
    try {
      const { data, error } = await db
        .from("partner_post_comments")
        .insert({ post_id: postId, user_id: currentUserId, content: newCommentText.trim() })
        .select()
        .single();

      if (error) throw error;

      const fullComment: PostComment = {
        ...data,
        author: {
          user_id: currentUserId,
          display_name: currentUserProfile.display_name,
          photo_urls: currentUserProfile.photo_urls,
        },
      };

      setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), fullComment] }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p))
      );
      setNewCommentText("");
    } catch (e: any) {
      toast.error(e.message || "Couldn't post comment");
    } finally {
      setCommenting(false);
    }
  };

  const handleMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = 6 - postMediaFiles.length;
    const valid = files.slice(0, remaining);
    setPostMediaFiles((prev) => [...prev, ...valid]);
    const previews = valid.map((f) => URL.createObjectURL(f));
    setPostMediaPreviews((prev) => [...prev, ...previews]);
  };

  const removeMedia = (idx: number) => {
    setPostMediaFiles((prev) => prev.filter((_, i) => i !== idx));
    setPostMediaPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetCreate = () => {
    setPostCaption("");
    setPostMediaFiles([]);
    setPostMediaPreviews([]);
    setPostEditionTag(null);
  };

  // Fixed RLS upload path: starts with currentUserId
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
        const path = `${currentUserId}/${crypto.randomUUID()}.${ext}`;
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

  // Create Story Handler (separate 24h story)
  const handleStorySelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStoryFile(file);
    setStoryPreview(URL.createObjectURL(file));
  };

  const handlePostStory = async () => {
    if (!storyFile) return toast.error("Choose a photo or video for your story");
    setSubmittingStory(true);
    try {
      const ext = storyFile.name.split(".").pop() || "jpg";
      const path = `${currentUserId}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("partner-photos").upload(path, storyFile, { contentType: storyFile.type });
      if (up.error) throw up.error;
      const { data: pub } = supabase.storage.from("partner-photos").getPublicUrl(path);

      await db.from("partner_stories").insert({
        user_id: currentUserId,
        media_url: pub.publicUrl,
        media_type: storyFile.type.startsWith("video") ? "video" : "image",
        caption: storyCaption.trim() || null,
      });

      toast.success("Added to Your Story (24h)!");
      setCreateStoryOpen(false);
      setStoryFile(null);
      setStoryPreview(null);
      setStoryCaption("");
    } catch (e: any) {
      toast.error(e.message || "Failed to post story");
    } finally {
      setSubmittingStory(false);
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
    <div className="space-y-4 pb-20">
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
                selectedTag === tag
                  ? "bg-primary text-primary-foreground"
                  : "bg-[#262626] text-white hover:bg-[#363636]"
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
              <img
                src={url}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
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
    <div className="pb-20">
      {/* Stories row */}
      <div className="flex gap-4 overflow-x-auto scrollbar-none px-3 pt-3 pb-3 border-b border-[#262626]">
        {/* Your Story Button (opens dedicated 24h story creator) */}
        <button
          onClick={() => setCreateStoryOpen(true)}
          className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]"
        >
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
          <span className="text-xs text-[#a8a8a8] truncate max-w-[74px]">Your story</span>
        </button>

        {/* Other Ravers' Stories */}
        {activeStories.map((s, idx) => (
          <button
            key={s.id}
            onClick={() => setActiveStoryIdx(idx)}
            className="flex flex-col items-center gap-1 flex-shrink-0 w-[74px]"
          >
            <div
              className="w-[70px] h-[70px] rounded-full p-[2px] flex items-center justify-center"
              style={{ background: STORY_RING }}
            >
              <div className="w-full h-full rounded-full bg-black p-[2px]">
                <RaverAvatar
                  src={s.author.photo_urls?.[0]}
                  name={s.author.display_name}
                  size={62}
                  className="rounded-full"
                />
              </div>
            </div>
            <span className="text-xs text-white truncate max-w-[74px]">{s.author.display_name}</span>
          </button>
        ))}
      </div>

      {/* Feed Posts */}
      {loading ? (
        <div className="flex justify-center py-20 text-[#a8a8a8]">
          <Loader2 className="animate-spin" size={28} />
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-20 px-4 text-[#a8a8a8]">
          <p className="text-lg font-bold text-white">Welcome to RaveMeet</p>
          <p className="text-xs mt-1">Start following ravers and sharing fits!</p>
        </div>
      ) : (
        <div className="divide-y divide-[#262626]">
          {posts.map((p) => {
            const author = p.author || {
              user_id: p.user_id,
              display_name: "Raver",
              photo_urls: [],
            };
            const isAdded = addedIds.has(p.user_id);
            const isSelf = p.user_id === currentUserId;

            return (
              <article key={p.id} className="pt-3 pb-4">
                {/* Author header */}
                <div className="flex items-center justify-between px-3.5 pb-2.5">
                  <div
                    className="flex items-center gap-2.5 cursor-pointer"
                    onClick={() => onOpenProfile(p.user_id)}
                  >
                    <div
                      className="w-[42px] h-[42px] rounded-full p-[1.5px]"
                      style={{ background: STORY_RING }}
                    >
                      <div className="w-full h-full rounded-full bg-black p-[1.5px]">
                        <RaverAvatar
                          src={author.photo_urls?.[0]}
                          name={author.display_name}
                          size={36}
                          className="rounded-full"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-white hover:underline">
                          {author.display_name}
                        </span>
                        <CheckCircle2 size={13} className="text-[#0095f6] fill-[#0095f6]" />
                        <span className="text-xs text-[#a8a8a8]">· {timeAgo(p.created_at)}</span>
                      </div>
                      {p.edition_tag && (
                        <p className="text-[11px] text-primary font-medium tracking-wide">
                          #{p.edition_tag}
                        </p>
                      )}
                    </div>
                  </div>

                  {!isSelf && (
                    <button
                      onClick={() => onAdd(p.user_id)}
                      disabled={isAdded}
                      className={`px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        isAdded
                          ? "bg-[#262626] text-[#a8a8a8]"
                          : "bg-[#0095f6] text-white hover:bg-[#1877f2]"
                      }`}
                    >
                      {isAdded ? "Added" : "Add"}
                    </button>
                  )}
                </div>

                {/* Media */}
                <PostMedia
                  post={p}
                  burst={heartBurstPostId === p.id}
                  onDoubleTap={() => toggleLike(p.id)}
                  onOpenLightbox={(url) => setLightboxUrl(url)}
                />

                {/* Actions */}
                <div className="px-3.5 pt-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => toggleLike(p.id)}
                      className="transition-transform active:scale-125"
                      aria-label={p.has_liked ? "Unlike" : "Like"}
                    >
                      <Heart
                        size={25}
                        fill={p.has_liked ? LIKE_RED : "none"}
                        stroke={p.has_liked ? LIKE_RED : "white"}
                        strokeWidth={1.8}
                      />
                    </button>

                    <button
                      onClick={() => handleOpenComments(p.id)}
                      className="text-white hover:opacity-80"
                      aria-label="Comment"
                    >
                      <MessageCircle size={24} strokeWidth={1.8} />
                    </button>

                    <button
                      onClick={() => {
                        if (navigator.share) {
                          navigator.share({
                            title: "Otown RaveMeet",
                            text: `${author.display_name}'s rave fit on RaveMeet!`,
                            url: window.location.href,
                          });
                        } else {
                          navigator.clipboard.writeText(window.location.href);
                          toast.success("Link copied!");
                        }
                      }}
                      className="text-white hover:opacity-80"
                      aria-label="Share"
                    >
                      <Send size={22} strokeWidth={1.8} />
                    </button>
                  </div>

                  <button className="text-white hover:opacity-80" aria-label="Save">
                    <Bookmark size={24} strokeWidth={1.8} />
                  </button>
                </div>

                {/* Likes count */}
                <div className="px-3.5 pt-2">
                  <p className="text-xs font-semibold text-white">
                    {p.likes_count.toLocaleString()} {p.likes_count === 1 ? "like" : "likes"}
                  </p>
                </div>

                {/* Caption */}
                {p.content && (
                  <div className="px-3.5 pt-1 text-xs text-white leading-relaxed">
                    <span
                      className="font-semibold mr-1.5 cursor-pointer hover:underline"
                      onClick={() => onOpenProfile(p.user_id)}
                    >
                      {author.display_name}
                    </span>
                    <span>{p.content}</span>
                  </div>
                )}

                {/* View comments */}
                {p.comments_count > 0 && (
                  <button
                    onClick={() => handleOpenComments(p.id)}
                    className="px-3.5 pt-1 text-xs text-[#a8a8a8] block hover:underline"
                  >
                    View all {p.comments_count} comments
                  </button>
                )}

                {/* Add quick comment */}
                <div className="px-3.5 pt-1.5 flex items-center gap-2">
                  <RaverAvatar
                    src={currentUserProfile.photo_urls?.[0]}
                    name={currentUserProfile.display_name}
                    size={22}
                    className="rounded-full"
                  />
                  <input
                    placeholder="Add a comment..."
                    value={openCommentsPostId === p.id ? newCommentText : ""}
                    onChange={(e) => {
                      setOpenCommentsPostId(p.id);
                      setNewCommentText(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddComment(p.id);
                    }}
                    className="bg-transparent text-xs text-white placeholder:text-[#737373] outline-none flex-1"
                  />
                  {openCommentsPostId === p.id && newCommentText.trim() && (
                    <button
                      onClick={() => handleAddComment(p.id)}
                      disabled={commenting}
                      className="text-xs font-semibold text-[#0095f6] hover:text-white"
                    >
                      Post
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div>
      {mode === "explore" ? exploreView : homeView}

      {/* FULL-SCREEN INSTAGRAM STORY VIEWER */}
      {activeStoryIdx !== null && activeStories[activeStoryIdx] && (
        <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center overscroll-contain select-none">
          <div className="relative w-full h-full md:max-w-[480px] flex flex-col justify-between bg-black">
            {/* Top progress segments */}
            <div className="absolute top-2 left-2 right-2 z-20 flex gap-1">
              {activeStories.map((_, i) => (
                <div key={i} className="flex-1 h-0.5 bg-white/30 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-75"
                    style={{
                      width:
                        i < activeStoryIdx
                          ? "100%"
                          : i === activeStoryIdx
                          ? `${storyProgress}%`
                          : "0%",
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Story header */}
            <div className="absolute top-4 left-3 right-3 z-20 flex items-center justify-between text-white">
              <div
                className="flex items-center gap-2 cursor-pointer"
                onClick={() => {
                  const uid = activeStories[activeStoryIdx].user_id;
                  setActiveStoryIdx(null);
                  onOpenProfile(uid);
                }}
              >
                <RaverAvatar
                  src={activeStories[activeStoryIdx].author.photo_urls?.[0]}
                  name={activeStories[activeStoryIdx].author.display_name}
                  size={32}
                  className="rounded-full ring-1 ring-white/50"
                />
                <span className="text-xs font-bold shadow-sm">
                  {activeStories[activeStoryIdx].author.display_name}
                </span>
                <span className="text-[10px] text-white/70">· 2h</span>
              </div>
              <button
                onClick={() => setActiveStoryIdx(null)}
                className="p-1 rounded-full bg-black/40 backdrop-blur-sm text-white hover:bg-black/60"
              >
                <X size={20} />
              </button>
            </div>

            {/* Left/Right navigation tap zones */}
            <div
              className="absolute inset-y-0 left-0 w-1/3 z-10 cursor-pointer"
              onClick={() => {
                if (activeStoryIdx > 0) setActiveStoryIdx((prev) => (prev !== null ? prev - 1 : null));
              }}
            />
            <div
              className="absolute inset-y-0 right-0 w-2/3 z-10 cursor-pointer"
              onClick={() => {
                if (activeStoryIdx < activeStories.length - 1) {
                  setActiveStoryIdx((prev) => (prev !== null ? prev + 1 : null));
                } else {
                  setActiveStoryIdx(null);
                }
              }}
            />

            {/* Main Media */}
            <div className="w-full h-full flex items-center justify-center bg-black">
              {activeStories[activeStoryIdx].media_type === "video" ? (
                <video
                  src={activeStories[activeStoryIdx].media_url}
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={activeStories[activeStoryIdx].media_url}
                  alt=""
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {/* Caption & Quick Reaction Bar */}
            <div className="absolute bottom-4 left-3 right-3 z-20 space-y-2">
              {activeStories[activeStoryIdx].caption && (
                <p className="text-xs text-white bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-xl">
                  {activeStories[activeStoryIdx].caption}
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  placeholder={`Reply to ${activeStories[activeStoryIdx].author.display_name}...`}
                  className="flex-1 bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs rounded-full px-4 py-2 outline-none placeholder:text-white/60"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      toast.success("Reaction sent to DM!");
                      setActiveStoryIdx(null);
                    }
                  }}
                />
                <button
                  onClick={() => toast.success("Sent 🔥 reaction!")}
                  className="text-xl p-1 hover:scale-125 transition-transform"
                >
                  🔥
                </button>
                <button
                  onClick={() => toast.success("Sent ❤️ reaction!")}
                  className="text-xl p-1 hover:scale-125 transition-transform"
                >
                  ❤️
                </button>
                <button
                  onClick={() => toast.success("Sent 🔊 reaction!")}
                  className="text-xl p-1 hover:scale-125 transition-transform"
                >
                  🔊
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE 24H STORY DIALOG */}
      <Dialog open={createStoryOpen} onOpenChange={setCreateStoryOpen}>
        <DialogContent className="bg-[#121212] border-white/10 text-white max-w-md p-5 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center justify-between">
              <span>Add to 24h Story</span>
              <span className="text-xs font-normal text-[#a8a8a8]">Disappears in 24 hours</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {storyPreview ? (
              <div className="relative aspect-[9/16] max-h-[380px] bg-black rounded-xl overflow-hidden mx-auto">
                {storyFile?.type.startsWith("video") ? (
                  <video src={storyPreview} controls className="w-full h-full object-contain" />
                ) : (
                  <img src={storyPreview} alt="" className="w-full h-full object-contain" />
                )}
                <button
                  onClick={() => {
                    setStoryFile(null);
                    setStoryPreview(null);
                  }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/20 hover:border-primary/50 rounded-xl py-14 cursor-pointer transition-colors bg-[#181818]">
                <ImageIcon size={36} className="text-[#a8a8a8] mb-2" />
                <span className="text-xs font-semibold text-white">Select Story Photo or Video</span>
                <span className="text-[11px] text-[#a8a8a8] mt-0.5">Vertical 9:16 fits best</span>
                <input
                  ref={storyFileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleStorySelect}
                  className="hidden"
                />
              </label>
            )}

            <input
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
              placeholder="Add story caption or vibe sticker..."
              className="w-full bg-[#1e1e1e] border border-white/10 text-white text-xs rounded-xl px-3 py-2.5 outline-none placeholder:text-[#a8a8a8]"
            />

            <button
              onClick={handlePostStory}
              disabled={submittingStory || !storyFile}
              className="w-full h-10 rounded-xl bg-gradient-to-r from-[#fa7e1e] via-[#d62976] to-[#962fbf] text-white text-xs font-bold flex items-center justify-center disabled:opacity-50 shadow-lg"
            >
              {submittingStory ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
              Share to Your Story (24h)
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* CREATE FEED POST DIALOG (Multi-photo/video carousel, tags, caption) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-[#121212] border-white/10 text-white max-w-lg p-5 rounded-2xl overscroll-contain">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center justify-between">
              <span>Create New Rave Post</span>
              <span className="text-xs font-normal text-primary">Permanent Feed & Grid</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-2.5">
              <RaverAvatar
                src={currentUserProfile.photo_urls?.[0]}
                name={currentUserProfile.display_name}
                size={34}
                className="rounded-full"
              />
              <div>
                <span className="text-xs font-semibold">{currentUserProfile.display_name}</span>
                <p className="text-[11px] text-[#a8a8a8]">Posting to RaveMeet Feed</p>
              </div>
            </div>

            <Textarea
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
              placeholder="Write your festival caption, squad shoutout, or DJ fit review..."
              className="bg-[#181818] border-white/10 rounded-xl min-h-[85px] text-xs"
            />

            <div>
              <label className="text-xs font-semibold block mb-1 text-[#a8a8a8]">Rave Location / Tag</label>
              <div className="flex gap-1.5 flex-wrap">
                {LOCATION_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setPostEditionTag(postEditionTag === tag ? null : tag)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                      postEditionTag === tag
                        ? "bg-primary text-primary-foreground"
                        : "bg-[#262626] text-white hover:bg-[#363636]"
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1.5 text-[#a8a8a8]">
                Photos / Videos (Up to 6)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {postMediaPreviews.map((src, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-black">
                    <img src={src} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeMedia(i)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {postMediaPreviews.length < 6 && (
                  <label className="aspect-square rounded-xl border border-dashed border-white/20 hover:border-primary/50 bg-[#181818] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors text-muted-foreground hover:text-foreground">
                    <Plus size={20} />
                    <span className="text-[10px]">Add Photo/Video</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      onChange={handleMediaSelect}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetCreate();
                  setCreateOpen(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#a8a8a8] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreatePost}
                disabled={submittingPost}
                className="px-5 py-2 rounded-xl bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                {submittingPost ? <Loader2 className="animate-spin" size={14} /> : null}
                Share Post
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* COMMENTS DIALOG */}
      <Dialog open={!!openCommentsPostId} onOpenChange={(open) => !open && setOpenCommentsPostId(null)}>
        <DialogContent className="bg-[#121212] border-white/10 text-white max-w-md p-0 rounded-2xl overflow-hidden flex flex-col h-[520px] max-h-[85vh]">
          <div className="px-4 py-3 border-b border-[#262626] flex items-center justify-between">
            <span className="text-sm font-bold">Comments</span>
            <button onClick={() => setOpenCommentsPostId(null)} className="text-[#a8a8a8]">
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {openCommentsPostId && (comments[openCommentsPostId] || []).length === 0 ? (
              <p className="text-center text-xs text-[#a8a8a8] py-16">
                No comments yet. Start the conversation!
              </p>
            ) : (
              openCommentsPostId &&
              (comments[openCommentsPostId] || []).map((c) => (
                <div key={c.id} className="flex gap-2.5 items-start text-xs">
                  <RaverAvatar
                    src={c.author?.photo_urls?.[0]}
                    name={c.author?.display_name || "Raver"}
                    size={30}
                    className="rounded-full mt-0.5"
                  />
                  <div className="flex-1">
                    <p className="leading-relaxed">
                      <span className="font-semibold mr-1.5">{c.author?.display_name}</span>
                      <span className="text-[#dcdcdc]">{c.content}</span>
                    </p>
                    <span className="text-[10px] text-[#737373] mt-0.5 block">
                      {shortAgo(c.created_at)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-[#262626] flex items-center gap-2 bg-[#181818]">
            <input
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Add a comment..."
              onKeyDown={(e) => {
                if (e.key === "Enter" && openCommentsPostId) handleAddComment(openCommentsPostId);
              }}
              className="flex-1 bg-transparent text-xs text-white placeholder:text-[#737373] outline-none"
            />
            <button
              onClick={() => openCommentsPostId && handleAddComment(openCommentsPostId)}
              disabled={commenting || !newCommentText.trim()}
              className="text-xs font-bold text-[#0095f6] disabled:opacity-40"
            >
              Post
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* FULL-SCREEN LIGHTBOX */}
      <Dialog open={!!lightboxUrl} onOpenChange={(open) => !open && setLightboxUrl(null)}>
        <DialogContent className="bg-black/95 border-none text-white max-w-4xl p-0 rounded-2xl overflow-hidden flex items-center justify-center">
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center backdrop-blur-md"
          >
            <X size={18} />
          </button>
          {lightboxUrl && (
            <img src={lightboxUrl} alt="" className="w-full max-h-[85vh] object-contain" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RaverSocialFeed;
