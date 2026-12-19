import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { 
  Heart, 
  MessageCircle, 
  Send, 
  Image as ImageIcon, 
  Video, 
  UserPlus, 
  UserCheck, 
  Sparkles, 
  Loader2, 
  X,
  Share2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";

interface RaverProfile {
  user_id: string;
  display_name: string;
  photo_urls: string[];
  age: number;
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
  is_friend?: boolean;
}

interface RaverSocialFeedProps {
  currentUserId: string;
  currentUserProfile: { display_name: string; photo_urls: string[] };
}

export const RaverSocialFeed = ({ currentUserId, currentUserProfile }: RaverSocialFeedProps) => {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [newContent, setNewContent] = useState("");
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, PostComment[]>>({});
  const [newCommentText, setNewCommentText] = useState("");
  const [commenting, setCommenting] = useState(false);

  const fetchFeed = async () => {
    try {
      const { data: postsData, error: postsError } = await supabase
        .from("partner_posts" as any)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);

      if (postsError || !postsData) {
        setLoading(false);
        return;
      }

      // Fetch user likes
      const { data: userLikes } = await supabase
        .from("partner_post_likes" as any)
        .select("post_id")
        .eq("user_id", currentUserId);

      const likedPostIds = new Set((userLikes || []).map((l: any) => l.post_id));

      // Fetch friends
      const { data: userFriends } = await supabase
        .from("partner_friends" as any)
        .select("friend_id")
        .eq("user_id", currentUserId);

      const friendIds = new Set((userFriends || []).map((f: any) => f.friend_id));

      // Fetch authors info from partner_applicants
      const userIds = Array.from(new Set((postsData as FeedPost[]).map((p) => p.user_id)));
      const { data: authors } = await supabase
        .from("partner_applicants")
        .select("user_id, display_name, photo_urls, age")
        .in("user_id", userIds);

      const authorsMap = new Map((authors || []).map((a) => [a.user_id, a]));

      const enriched: FeedPost[] = (postsData as FeedPost[]).map((p) => ({
        ...p,
        author: authorsMap.get(p.user_id),
        has_liked: likedPostIds.has(p.id),
        is_friend: friendIds.has(p.user_id),
      }));

      setPosts(enriched);
    } catch (e) {
      console.error(e);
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
    if (!newContent.trim() && mediaFiles.length === 0) return;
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

      const { error: postErr } = await supabase.from("partner_posts" as any).insert({
        user_id: currentUserId,
        content: newContent.trim() || null,
        media_urls: uploadedUrls,
        media_type: isVideo ? "video" : "image",
        edition_tag: "Next Edition 🔥",
      });

      if (postErr) throw postErr;

      setNewContent("");
      setMediaFiles([]);
      setMediaPreviews([]);
      toast({ title: "Posted to Rave Feed! 🔥", description: "Your post is now live for all ravers." });
      fetchFeed();
    } catch (err: any) {
      toast({ title: "Failed to post", description: err.message, variant: "destructive" });
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (post: FeedPost) => {
    const isLiked = post.has_liked;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, has_liked: !isLiked, likes_count: isLiked ? p.likes_count - 1 : p.likes_count + 1 }
          : p
      )
    );

    if (isLiked) {
      await supabase
        .from("partner_post_likes" as any)
        .delete()
        .eq("post_id", post.id)
        .eq("user_id", currentUserId);
    } else {
      await supabase
        .from("partner_post_likes" as any)
        .insert({ post_id: post.id, user_id: currentUserId });
    }
  };

  const toggleFriend = async (targetUserId: string, currentlyFriend?: boolean) => {
    setPosts((prev) =>
      prev.map((p) => (p.user_id === targetUserId ? { ...p, is_friend: !currentlyFriend } : p))
    );

    if (currentlyFriend) {
      await supabase
        .from("partner_friends" as any)
        .delete()
        .eq("user_id", currentUserId)
        .eq("friend_id", targetUserId);
      toast({ title: "Friend removed" });
    } else {
      await supabase
        .from("partner_friends" as any)
        .insert({ user_id: currentUserId, friend_id: targetUserId, status: "accepted" });
      toast({ title: "Added to Rave Friends! 🤝" });
    }
  };

  const openComments = async (postId: string) => {
    setOpenCommentsPostId(openCommentsPostId === postId ? null : postId);
    if (!comments[postId]) {
      const { data } = await supabase
        .from("partner_post_comments" as any)
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });

      if (data && data.length > 0) {
        const uids = Array.from(new Set((data as any[]).map((c) => c.user_id)));
        const { data: authors } = await supabase
          .from("partner_applicants")
          .select("user_id, display_name, photo_urls, age")
          .in("user_id", uids);
        const map = new Map((authors || []).map((a) => [a.user_id, a]));
        setComments((prev) => ({
          ...prev,
          [postId]: (data as any[]).map((c) => ({ ...c, author: map.get(c.user_id) })),
        }));
      } else {
        setComments((prev) => ({ ...prev, [postId]: [] }));
      }
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!newCommentText.trim()) return;
    setCommenting(true);
    try {
      const text = newCommentText.trim();
      const { data, error } = await supabase
        .from("partner_post_comments" as any)
        .insert({ post_id: postId, user_id: currentUserId, content: text })
        .select()
        .single();

      if (error) throw error;

      const newC: PostComment = {
        id: (data as any).id,
        user_id: currentUserId,
        content: text,
        created_at: new Date().toISOString(),
        author: {
          user_id: currentUserId,
          display_name: currentUserProfile.display_name,
          photo_urls: currentUserProfile.photo_urls,
          age: 0,
        },
      };

      setComments((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), newC],
      }));

      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p))
      );

      setNewCommentText("");
    } catch (e: any) {
      toast({ title: "Failed to send comment", description: e.message, variant: "destructive" });
    } finally {
      setCommenting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Post Card */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex gap-3">
          <img
            src={currentUserProfile.photo_urls[0] || "/placeholder.svg"}
            alt="You"
            className="w-10 h-10 rounded-full object-cover border border-primary/30"
          />
          <Textarea
            placeholder="Share your rave outfit, thoughts, or hype up the next edition..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="bg-background/50 resize-none min-h-[70px] text-sm"
            maxLength={350}
          />
        </div>

        {mediaPreviews.length > 0 && (
          <div className="flex gap-2 overflow-x-auto py-2">
            {mediaPreviews.map((url, i) => (
              <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-white/10">
                <img src={url} className="w-full h-full object-cover" />
                <button
                  onClick={() => removeMedia(i)}
                  className="absolute top-1 right-1 bg-black/70 hover:bg-destructive text-white rounded-full p-1"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-1 border-t border-border/50">
          <div className="flex items-center gap-2">
            <label className="cursor-pointer flex items-center gap-1.5 text-xs text-foreground/70 hover:text-primary px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors">
              <ImageIcon size={16} className="text-primary" /> Photo / Fit Check
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={handleSelectMedia}
              />
            </label>
          </div>

          <Button
            size="sm"
            onClick={handleCreatePost}
            disabled={posting || (!newContent.trim() && mediaFiles.length === 0)}
            className="gap-1.5"
          >
            {posting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            Post
          </Button>
        </div>
      </div>

      {/* Feed List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-12 bg-card/40 border border-border rounded-2xl p-6">
          <Sparkles className="mx-auto text-primary mb-2" size={28} />
          <h3 className="font-display font-semibold text-foreground">Be the first to post!</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Show your rave energy, post a photo, or drop a line to your fellow ravers.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const author = post.author;
            const isMe = post.user_id === currentUserId;

            return (
              <div key={post.id} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                {/* Author Header */}
                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={author?.photo_urls?.[0] || "/placeholder.svg"}
                      className="w-10 h-10 rounded-full object-cover border border-primary/20"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-display font-bold text-sm text-foreground">
                          {author?.display_name || "Otown Raver"}
                        </h4>
                        {author?.age ? <span className="text-xs text-muted-foreground">· {author.age}</span> : null}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(post.created_at).toLocaleDateString("en-NG", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  {!isMe && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleFriend(post.user_id, post.is_friend)}
                      className={`text-xs gap-1.5 h-8 px-2.5 ${
                        post.is_friend ? "text-primary hover:text-destructive" : "text-foreground/70"
                      }`}
                    >
                      {post.is_friend ? (
                        <>
                          <UserCheck size={14} className="text-primary" /> Friend
                        </>
                      ) : (
                        <>
                          <UserPlus size={14} /> Add Friend
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {/* Post Content */}
                {post.content && (
                  <p className="px-4 pb-3 text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">
                    {post.content}
                  </p>
                )}

                {/* Post Media */}
                {post.media_urls && post.media_urls.length > 0 && (
                  <div className="bg-black/40">
                    {post.media_urls.length === 1 ? (
                      post.media_type === "video" ? (
                        <video src={post.media_urls[0]} controls className="w-full max-h-[450px] object-contain" />
                      ) : (
                        <img
                          src={post.media_urls[0]}
                          className="w-full max-h-[450px] object-cover"
                          loading="lazy"
                        />
                      )
                    ) : (
                      <div className="grid grid-cols-2 gap-1 max-h-[450px] overflow-hidden">
                        {post.media_urls.map((url, i) => (
                          <img key={i} src={url} className="w-full h-48 object-cover" loading="lazy" />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Action Bar: Like & Comment */}
                <div className="p-3 px-4 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => toggleLike(post)}
                      className={`flex items-center gap-1.5 hover:text-primary transition-colors ${
                        post.has_liked ? "text-rose-500 font-bold" : ""
                      }`}
                    >
                      <Heart size={17} className={post.has_liked ? "fill-rose-500 text-rose-500" : ""} />
                      <span>{post.likes_count}</span>
                    </button>

                    <button
                      onClick={() => openComments(post.id)}
                      className="flex items-center gap-1.5 hover:text-primary transition-colors"
                    >
                      <MessageCircle size={17} />
                      <span>{post.comments_count}</span>
                    </button>
                  </div>

                  <span className="text-[10px] text-primary/80 font-semibold px-2 py-0.5 rounded bg-primary/10">
                    {post.edition_tag || "Otown Raver"}
                  </span>
                </div>

                {/* Comments Section */}
                {openCommentsPostId === post.id && (
                  <div className="p-4 bg-background/40 border-t border-border/50 space-y-3">
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {(comments[post.id] || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">No comments yet. Say something!</p>
                      ) : (
                        comments[post.id].map((c) => (
                          <div key={c.id} className="flex gap-2 text-xs">
                            <span className="font-bold text-foreground">
                              {c.author?.display_name || "Raver"}:
                            </span>
                            <span className="text-foreground/80">{c.content}</span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Input
                        placeholder="Write a comment..."
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAddComment(post.id)}
                        className="text-xs h-9 bg-background/80"
                      />
                      <Button
                        size="sm"
                        disabled={commenting || !newCommentText.trim()}
                        onClick={() => handleAddComment(post.id)}
                        className="h-9 px-3"
                      >
                        <Send size={12} />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
