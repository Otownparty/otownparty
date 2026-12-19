import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { 
  Heart, 
  MessageCircle, 
  Send, 
  Bookmark,
  Image as ImageIcon, 
  Sparkles, 
  Loader2, 
  X,
  Share2,
  Plus,
  Search,
  Compass
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const db = supabase as any;

interface RaverProfile {
  user_id: string;
  display_name: string;
  photo_urls: string[];
  age?: number;
}

interface PostComment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  author?: RaverProfile;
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
  author?: RaverProfile;
  has_liked?: boolean;
  has_saved?: boolean;
}

interface RaverSocialFeedProps {
  currentUserId: string;
  currentUserProfile: { display_name: string; photo_urls: string[] };
}

const INITIAL_STORIES = [
  {
    id: "s1",
    name: "DJ Skales",
    tag: "Resident DJ",
    avatar: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=150&auto=format&fit=crop&q=80",
    media: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&auto=format&fit=crop&q=80",
    caption: "Setting up the heavy bass rigs for Edition 20.0 🔥 Soundcheck 100% ready!",
    time: "2h ago",
  },
  {
    id: "s2",
    name: "Kemi_Raves",
    tag: "Heavy Stepper",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    media: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80",
    caption: "Fit check arrived! All black rave cargo + neon harness ✨ who we matching with?",
    time: "4h ago",
  },
  {
    id: "s3",
    name: "Tobi_Vibes",
    tag: "Rave Squad",
    avatar: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80",
    media: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&auto=format&fit=crop&q=80",
    caption: "30-man rave bus from Port Harcourt locked in for Otown Party! 🚌⚡",
    time: "6h ago",
  },
  {
    id: "s4",
    name: "Amaka_Rave",
    tag: "Photographer",
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80",
    media: "https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?w=800&auto=format&fit=crop&q=80",
    caption: "Throwback recap editing. The energy was unmatched! Catch me in the pit.",
    time: "8h ago",
  },
];

const QUICK_EMOJIS = ["🔥", "🙌", "💀", "😍", "⚡", "❤️"];
const EXPLORE_TAGS = ["#All", "#FitCheck", "#DJs", "#Edition20", "#Squads", "#Afters", "#Stage"];

export const RaverSocialFeed = ({ currentUserId, currentUserProfile }: RaverSocialFeedProps) => {
  const [feedMode, setFeedMode] = useState<"feed" | "explore">("feed");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [editionTag, setEditionTag] = useState("Edition 20.0 🔥");
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, PostComment[]>>({});
  const [newCommentText, setNewCommentText] = useState("");
  const [commenting, setCommenting] = useState(false);

  const [heartBurstPostId, setHeartBurstPostId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("#All");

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
        .select("user_id, display_name, photo_urls, age")
        .in("user_id", userIds);

      const authorsMap = new Map((authors || []).map((a: any) => [a.user_id, a]));

      const enriched: FeedPost[] = (postsData as FeedPost[]).map((p) => ({
        ...p,
        author: authorsMap.get(p.user_id) || {
          user_id: p.user_id,
          display_name: "Otown Raver",
          photo_urls: [],
        },
        has_liked: likedPostIds.has(p.id),
      }));

      setPosts(enriched);
    } catch (e) {
      console.error("Feed load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, [currentUserId]);

  const handleSelectMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const files = Array.from(e.target.files);
    setMediaFiles((prev) => [...prev, ...files]);
    const urls = files.map((f) => URL.createObjectURL(f));
    setMediaPreviews((prev) => [...prev, ...urls]);
  };

  const removeMedia = (index: number) => {
    setMediaFiles((prev) => prev.filter((_, i) => i !== index));
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreatePost = async () => {
    if (!newContent.trim() && mediaFiles.length === 0) {
      toast.error("Please add a caption or photo");
      return;
    }
    setPosting(true);
    try {
      const uploadedUrls: string[] = [];

      for (const file of mediaFiles) {
        const ext = file.name.split(".").pop();
        const path = `${currentUserId}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("partner-photos")
          .upload(path, file);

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

      setNewContent("");
      setMediaFiles([]);
      setMediaPreviews([]);
      setCreatePostOpen(false);
      toast.success("Rave moment posted! 🔥");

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
      toast.error(e.message || "Failed to post");
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (post: FeedPost) => {
    const isLiked = post.has_liked;

    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              has_liked: !isLiked,
              likes_count: isLiked ? Math.max(0, p.likes_count - 1) : p.likes_count + 1,
            }
          : p
      )
    );

    try {
      if (isLiked) {
        await db
          .from("partner_post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUserId);
      } else {
        await db
          .from("partner_post_likes")
          .insert({ post_id: post.id, user_id: currentUserId });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDoubleTap = (post: FeedPost) => {
    setHeartBurstPostId(post.id);
    setTimeout(() => setHeartBurstPostId(null), 900);
    if (!post.has_liked) {
      toggleLike(post);
    }
  };

  const toggleSave = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, has_saved: !p.has_saved } : p))
    );
    toast.success("Post saved to your collection");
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
        author: authorsMap.get(c.user_id) || {
          user_id: c.user_id,
          display_name: "Raver",
          photo_urls: [],
        },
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
        .insert({
          post_id: postId,
          user_id: currentUserId,
          content: newCommentText.trim(),
        })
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

      setComments((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), enriched],
      }));

      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p))
      );

      setNewCommentText("");
    } catch (e: any) {
      toast.error(e.message || "Failed to comment");
    } finally {
      setCommenting(false);
    }
  };

  const handleShare = async (post: FeedPost) => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Otown Party - Find A Raver",
          text: `Check out this rave moment by ${post.author?.display_name || "Otown Raver"}!`,
          url,
        });
      } catch (err) {}
    } else {
      navigator.clipboard.writeText(url);
      toast.success("Post link copied to clipboard!");
    }
  };

  const filteredExplorePosts = posts.filter((p) => {
    if (!searchQuery && selectedTag === "#All") return true;
    const matchesTag = selectedTag === "#All" || (p.edition_tag && p.edition_tag.toLowerCase().includes(selectedTag.replace("#", "").toLowerCase())) || (p.content && p.content.toLowerCase().includes(selectedTag.toLowerCase()));
    const matchesQuery = !searchQuery || (p.content && p.content.toLowerCase().includes(searchQuery.toLowerCase())) || (p.author?.display_name && p.author.display_name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesTag && matchesQuery;
  });

  return (
    <div className="w-full max-w-[560px] mx-auto pb-16">
      <div className="flex items-center justify-between px-2 mb-4 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setFeedMode("feed")}
            className={`font-display text-base tracking-wide transition-colors ${
              feedMode === "feed" ? "text-primary font-bold border-b-2 border-primary pb-1" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Raver Feed
          </button>
          <button
            onClick={() => setFeedMode("explore")}
            className={`font-display text-base tracking-wide flex items-center gap-1.5 transition-colors ${
              feedMode === "explore" ? "text-primary font-bold border-b-2 border-primary pb-1" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Compass size={16} /> Explore
          </button>
        </div>

        <Button
          size="sm"
          onClick={() => setCreatePostOpen(true)}
          className="bg-primary text-primary-foreground font-semibold h-8 text-xs px-3.5 gap-1.5 hover:brightness-110 shadow-md shadow-primary/20"
        >
          <Plus size={14} /> New Post
        </Button>
      </div>

      {feedMode === "explore" ? (
        <div className="space-y-4 animate-fade-up">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ravers, tracks, fits, hashtags..."
              className="pl-10 bg-[#121212] border-white/10 rounded-full text-sm placeholder:text-muted-foreground/60 h-10 focus-visible:ring-primary"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {EXPLORE_TAGS.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-all ${
                  selectedTag === tag
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                    : "bg-[#181818] text-muted-foreground border border-white/5 hover:border-white/20 hover:text-foreground"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl overflow-hidden">
            {filteredExplorePosts.length > 0 ? (
              filteredExplorePosts.flatMap((post) =>
                (post.media_urls || []).map((url, i) => (
                  <div
                    key={`${post.id}-${i}`}
                    onClick={() => {
                      setFeedMode("feed");
                      setTimeout(() => {
                        document.getElementById(`post-${post.id}`)?.scrollIntoView({ behavior: "smooth" });
                      }, 100);
                    }}
                    className="relative aspect-square bg-card/40 cursor-pointer group overflow-hidden"
                  >
                    <img src={url} alt="Explore rave moment" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 text-white text-xs font-bold">
                      <span className="flex items-center gap-1">
                        <Heart size={14} className="fill-white" /> {post.likes_count}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle size={14} className="fill-white" /> {post.comments_count}
                      </span>
                    </div>
                  </div>
                ))
              )
            ) : (
              <div className="col-span-3 text-center py-12 text-muted-foreground text-xs">
                No rave moments match this tag yet. Be the first to post!
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* STORIES TRAY */}
          <div className="flex gap-3.5 overflow-x-auto pb-2 scrollbar-none border-b border-white/5 pt-1 px-1">
            <button
              onClick={() => setCreatePostOpen(true)}
              className="flex flex-col items-center gap-1.5 flex-shrink-0 group"
            >
              <div className="relative w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-white/20 to-white/5">
                <img
                  src={currentUserProfile.photo_urls[0] || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"}
                  alt="Your story"
                  className="w-full h-full rounded-full object-cover border-2 border-[#0a0a0a]"
                />
                <div className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center border-2 border-[#0a0a0a] shadow-sm">
                  <Plus size={12} strokeWidth={3} />
                </div>
              </div>
              <span className="text-[11px] font-medium text-foreground/80 truncate max-w-[64px]">Your story</span>
            </button>

            {INITIAL_STORIES.map((story, idx) => (
              <button
                key={story.id}
                onClick={() => setActiveStoryIndex(idx)}
                className="flex flex-col items-center gap-1.5 flex-shrink-0 group"
              >
                <div className="w-16 h-16 rounded-full p-[2.5px] bg-gradient-to-tr from-[#f5a623] via-[#e8728a] to-[#7fb8e8] group-hover:scale-105 transition-transform shadow-sm shadow-primary/10">
                  <img
                    src={story.avatar}
                    alt={story.name}
                    className="w-full h-full rounded-full object-cover border-2 border-[#0a0a0a]"
                  />
                </div>
                <span className="text-[11px] font-medium text-foreground/90 truncate max-w-[64px]">
                  {story.name}
                </span>
              </button>
            ))}
          </div>

          {/* FEED CARDS */}
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="animate-spin text-primary" size={32} />
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 text-primary mx-auto flex items-center justify-center">
                <Sparkles size={22} />
              </div>
              <h3 className="font-display text-lg font-bold text-foreground">Be the First Raver to Post</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Share your fit check, festival vibes, or rave energy with the community!
              </p>
              <Button
                onClick={() => setCreatePostOpen(true)}
                className="bg-primary text-primary-foreground font-semibold text-xs px-5 mt-2"
              >
                Create First Post 🔥
              </Button>
            </div>
          ) : (
            posts.map((post) => {
              const authorName = post.author?.display_name || "Otown Raver";
              const authorAvatar =
                post.author?.photo_urls?.[0] ||
                "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80";

              return (
                <article
                  key={post.id}
                  id={`post-${post.id}`}
                  className="bg-[#101010] border border-white/10 rounded-2xl overflow-hidden shadow-xl"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full p-[1.5px] bg-gradient-to-tr from-primary to-[#e8728a]">
                        <img
                          src={authorAvatar}
                          alt={authorName}
                          className="w-full h-full rounded-full object-cover border border-background"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-semibold text-sm text-foreground">{authorName}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        </div>
                        <p className="text-[11px] text-primary/80 font-medium">
                          {post.edition_tag || "Next Edition 🔥"}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleShare(post)}
                      className="text-muted-foreground hover:text-foreground p-1.5 transition-colors"
                      title="Share post"
                    >
                      <Share2 size={16} />
                    </button>
                  </div>

                  {post.media_urls && post.media_urls.length > 0 && (
                    <div
                      onDoubleClick={() => handleDoubleTap(post)}
                      className="relative w-full bg-black aspect-square sm:aspect-[4/5] max-h-[560px] overflow-hidden select-none cursor-pointer flex items-center justify-center"
                    >
                      {post.media_type === "video" ? (
                        <video
                          src={post.media_urls[0]}
                          controls
                          className="w-full h-full object-cover"
                          playsInline
                        />
                      ) : (
                        <img
                          src={post.media_urls[0]}
                          alt="Rave post"
                          className="w-full h-full object-cover"
                        />
                      )}

                      {heartBurstPostId === post.id && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-scale-up">
                          <Heart
                            size={96}
                            className="text-primary fill-primary drop-shadow-[0_0_20px_rgba(245,166,35,0.8)]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => toggleLike(post)}
                          className={`flex items-center gap-1.5 text-sm font-semibold transition-transform active:scale-125 ${
                            post.has_liked ? "text-primary fill-primary" : "text-foreground hover:text-primary"
                          }`}
                        >
                          <Heart size={22} className={post.has_liked ? "fill-primary" : ""} />
                        </button>

                        <button
                          onClick={() => loadComments(post.id)}
                          className="flex items-center gap-1.5 text-foreground hover:text-primary transition-colors"
                        >
                          <MessageCircle size={22} />
                        </button>

                        <button
                          onClick={() => handleShare(post)}
                          className="text-foreground hover:text-primary transition-colors"
                        >
                          <Send size={20} />
                        </button>
                      </div>

                      <button
                        onClick={() => toggleSave(post.id)}
                        className={`transition-colors ${
                          post.has_saved ? "text-primary fill-primary" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Bookmark size={22} className={post.has_saved ? "fill-primary" : ""} />
                      </button>
                    </div>

                    <p className="text-xs font-bold text-foreground">
                      {post.likes_count} {post.likes_count === 1 ? "like" : "likes"}
                    </p>

                    {post.content && (
                      <div className="text-xs text-foreground/90 leading-relaxed">
                        <span className="font-bold mr-1.5 text-foreground">{authorName}</span>
                        <span>{post.content}</span>
                      </div>
                    )}

                    <button
                      onClick={() => loadComments(post.id)}
                      className="text-[11px] text-muted-foreground hover:text-foreground block font-medium"
                    >
                      {post.comments_count > 0
                        ? `View all ${post.comments_count} comments`
                        : "Leave the first comment..."}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* FULL-SCREEN STORIES VIEWER MODAL */}
      {activeStoryIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-2 sm:p-4 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md h-[90vh] max-h-[720px] bg-[#121212] rounded-2xl overflow-hidden border border-white/10 flex flex-col justify-between">
            <div className="absolute top-2 left-3 right-3 z-20 flex gap-1">
              {INITIAL_STORIES.map((_, i) => (
                <div key={i} className="h-1 flex-1 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-primary transition-all duration-300 ${
                      i === activeStoryIndex ? "w-full" : i < activeStoryIndex ? "w-full" : "w-0"
                    }`}
                  />
                </div>
              ))}
            </div>

            <div className="absolute top-5 left-4 right-4 z-20 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <img
                  src={INITIAL_STORIES[activeStoryIndex].avatar}
                  alt={INITIAL_STORIES[activeStoryIndex].name}
                  className="w-9 h-9 rounded-full object-cover border border-white/20"
                />
                <div>
                  <p className="text-xs font-bold">{INITIAL_STORIES[activeStoryIndex].name}</p>
                  <p className="text-[10px] text-white/70">{INITIAL_STORIES[activeStoryIndex].time}</p>
                </div>
              </div>
              <button
                onClick={() => setActiveStoryIndex(null)}
                className="p-1 rounded-full bg-black/40 text-white hover:bg-black/70"
              >
                <X size={18} />
              </button>
            </div>

            <img
              src={INITIAL_STORIES[activeStoryIndex].media}
              alt="Story"
              className="w-full h-full object-cover select-none"
            />

            <button
              onClick={() => setActiveStoryIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : null))}
              className="absolute left-0 top-16 bottom-24 w-1/2 z-10"
              aria-label="Previous story"
            />
            <button
              onClick={() =>
                setActiveStoryIndex((prev) =>
                  prev !== null && prev < INITIAL_STORIES.length - 1 ? prev + 1 : null
                )
              }
              className="absolute right-0 top-16 bottom-24 w-1/2 z-10"
              aria-label="Next story"
            />

            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black via-black/70 to-transparent z-20 space-y-3">
              <p className="text-xs text-white font-medium leading-relaxed">
                {INITIAL_STORIES[activeStoryIndex].caption}
              </p>
              <div className="flex gap-2">
                {QUICK_EMOJIS.slice(0, 5).map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      toast.success(`Reacted ${emoji} to ${INITIAL_STORIES[activeStoryIndex].name}!`);
                    }}
                    className="flex-1 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-sm backdrop-blur-sm transition-transform active:scale-125"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE POST MODAL */}
      <Dialog open={createPostOpen} onOpenChange={setCreatePostOpen}>
        <DialogContent className="max-w-md bg-[#111111] border-white/10 text-foreground p-5 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display font-bold text-lg flex items-center gap-2 text-foreground">
              <Sparkles size={18} className="text-primary" /> Create Rave Post
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <Textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="What's your rave vibe? Dropping fit checks, squad plans, or energy..."
              className="bg-[#181818] border-white/10 text-xs sm:text-sm rounded-xl min-h-[90px] focus-visible:ring-primary"
            />

            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-medium">Tag an Edition / Location</label>
              <div className="flex gap-1.5 flex-wrap">
                {["Edition 20.0 🔥", "Rave Grounds ⚡", "Main Stage 🎧", "Afterparty 🌙", "Fit Check ✨"].map(
                  (tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setEditionTag(tag)}
                      className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                        editionTag === tag
                          ? "bg-primary/20 border-primary text-primary font-semibold"
                          : "border-white/10 bg-[#181818] text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tag}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">Photos or Videos</span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs text-primary font-semibold hover:underline">
                  <ImageIcon size={14} /> Add Media
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    onChange={handleSelectMedia}
                  />
                </label>
              </div>

              {mediaPreviews.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {mediaPreviews.map((url, i) => (
                    <div key={i} className="relative aspect-square rounded-lg overflow-hidden border border-white/10">
                      <img src={url} alt="Upload preview" className="w-full h-full object-cover" />
                      <button
                        onClick={() => removeMedia(i)}
                        className="absolute top-1 right-1 bg-black/70 hover:bg-destructive rounded-full p-1 text-white transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button
              onClick={handleCreatePost}
              disabled={posting}
              className="w-full bg-primary text-primary-foreground font-semibold hover:brightness-110 mt-2"
            >
              {posting ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
              Share to Feed 🔥
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* COMMENTS DRAWER MODAL */}
      <Dialog open={!!openCommentsPostId} onOpenChange={() => setOpenCommentsPostId(null)}>
        <DialogContent className="max-w-md bg-[#111111] border-white/10 text-foreground p-5 rounded-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-display font-bold text-base text-foreground">
              Comments
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 min-h-[180px] max-h-[340px]">
            {openCommentsPostId && comments[openCommentsPostId]?.length ? (
              comments[openCommentsPostId].map((c) => (
                <div key={c.id} className="flex gap-2.5 text-xs">
                  <img
                    src={
                      c.author?.photo_urls?.[0] ||
                      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"
                    }
                    alt={c.author?.display_name || "Raver"}
                    className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                  />
                  <div className="flex-1 space-y-0.5">
                    <p>
                      <span className="font-bold mr-1.5 text-foreground">
                        {c.author?.display_name || "Raver"}
                      </span>
                      <span className="text-foreground/80">{c.content}</span>
                    </p>
                    <span className="text-[10px] text-muted-foreground">Just now</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground text-center py-8">
                No comments yet. Be the first to drop some hype!
              </p>
            )}
          </div>

          <div className="flex gap-2 pt-2 border-t border-white/5">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setNewCommentText((prev) => prev + emoji)}
                className="p-1 rounded text-sm hover:bg-white/10 transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <Input
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Add a comment..."
              className="bg-[#181818] border-white/10 text-xs rounded-xl h-9 focus-visible:ring-primary"
              onKeyDown={(e) => e.key === "Enter" && openCommentsPostId && handleAddComment(openCommentsPostId)}
            />
            <Button
              size="sm"
              disabled={commenting || !newCommentText.trim()}
              onClick={() => openCommentsPostId && handleAddComment(openCommentsPostId)}
              className="bg-primary text-primary-foreground font-semibold h-9 px-3 text-xs"
            >
              Post
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
