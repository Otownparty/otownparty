import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/sonner";
import {
  ShieldCheck,
  Upload,
  X,
  Loader2,
  Plus,
  Home,
  Compass,
  MessageSquare,
  User,
  ArrowLeft,
  ArrowUpRight,
} from "lucide-react";
import RaverAvatar from "@/components/partner/RaverAvatar";
import RaverSocialFeed from "@/components/partner/RaverSocialFeed";
import RaverProfileView from "@/components/partner/RaverProfileView";
import Inbox from "@/components/partner/Inbox";
import ChatPanel from "@/components/partner/ChatPanel";
import NewMatchPopup from "@/components/partner/NewMatchPopup";
import { useRavers, type Raver } from "@/hooks/useRavers";
import type { Match } from "@/hooks/useMatches";
import { usePartnerInbox } from "@/hooks/usePartnerInbox";
import { requestRaveMeetCode } from "@/lib/ravemeet-auth";

const db = supabase as any;

const GENDERS = ["Male", "Female", "Non-Binary"];
const LOOKING_FOR_OPTIONS = ["Guys", "Girls", "Everyone", "Rave Buddies"];

export default function Partner() {
  const [session, setSession] = useState<any>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  // OTP Auth
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [authStep, setAuthStep] = useState<"email" | "otp">("email");
  const [authLoading, setAuthLoading] = useState(false);

  // Profile Form
  const [profile, setProfile] = useState<Raver | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [agreedDisclaimer, setAgreedDisclaimer] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [lookingFor, setLookingFor] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [existingPhotoUrls, setExistingPhotoUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // App Navigation
  const [tab, setTab] = useState<"feed" | "explore" | "inbox" | "profile">("feed");
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);

  // Data Hooks
  const { ravers, loading: raversLoading, addedIds, add: addRaver } = useRavers(session?.user?.id);
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [chatMinimized, setChatMinimized] = useState(false);
  const {
    matches,
    loading: matchesLoading,
    newMatch,
    clearNewMatch: dismissNewMatch,
    markRead,
  } = usePartnerInbox(session?.user?.id, chatMinimized ? null : activeMatch?.id ?? null);

  useEffect(() => { setChatMinimized(false); }, [activeMatch?.id]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setSessionLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setSessionLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const loadProfile = async (uid: string) => {
    setProfileLoading(true);
    try {
      const { data } = await db
        .from("partner_profiles")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle();

      if (data) {
        setProfile(data);
        setDisplayName(data.display_name || "");
        setAge(data.age ? String(data.age) : "");
        setGender(data.gender || "");
        setLookingFor(data.looking_for || []);
        setBio(data.bio || "");
        setExistingPhotoUrls(data.photo_urls || []);
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user?.id) loadProfile(session.user.id);
  }, [session?.user?.id]);

  const handleSendOtp = async () => {
    if (!email.trim() || !email.includes("@")) return toast.error("Enter a valid email");
    setAuthLoading(true);
    try {
      await requestRaveMeetCode(email);
      setAuthStep("otp");
      toast.success("Otown Party sent your verification code. Check your email.");
    } catch (e: any) {
      toast.error(e.message || "Couldn't send code");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6,8}$/.test(otp.trim())) return toast.error("Enter the verification code from your email");
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "email",
      });
      if (error) throw error;
      if (data.session) setSession(data.session);
      toast.success("Welcome to RaveMeet!");
    } catch (e: any) {
      toast.error(e.message || "Invalid code");
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remainingSlots = 6 - (existingPhotoUrls.length + photos.length);
    if (remainingSlots <= 0) return toast.error("Maximum 6 photos allowed");
    const valid = files.slice(0, remainingSlots);
    setPhotos((prev) => [...prev, ...valid]);
    const newPreviews = valid.map((f) => URL.createObjectURL(f));
    setPhotoPreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeExistingPhoto = (idx: number) => {
    setExistingPhotoUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeNewPhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleLookingFor = (opt: string) => {
    setLookingFor((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
  };

  const handleSubmitProfile = async () => {
    if (!displayName.trim()) return toast.error("Enter a display name");
    const numAge = parseInt(age, 10);
    if (!numAge || numAge < 18 || numAge > 99) return toast.error("You must be 18 or older to join");
    if (!gender) return toast.error("Select your gender");
    if (!lookingFor.length) return toast.error("Select who you're looking for");
    if (existingPhotoUrls.length + photos.length === 0) return toast.error("Upload at least one photo");

    setSubmitting(true);
    try {
      const newUrls: string[] = [];
      for (const file of photos) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${session.user.id}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from("partner-photos").upload(path, file, { contentType: file.type });
        if (up.error) throw up.error;
        const { data: pub } = supabase.storage.from("partner-photos").getPublicUrl(path);
        newUrls.push(pub.publicUrl);
      }

      const allPhotos = [...existingPhotoUrls, ...newUrls];

      const payload = {
        user_id: session.user.id,
        display_name: displayName.trim(),
        age: numAge,
        gender,
        looking_for: lookingFor,
        bio: bio.trim() || null,
        photo_urls: allPhotos,
        status: "approved",
      };

      const { data, error } = await db
        .from("partner_profiles")
        .upsert(payload, { onConflict: "user_id" })
        .select()
        .single();

      if (error) throw error;

      // Also ensure photos are pushed to partner_posts so they appear in feed and posts grid immediately
      try {
        const { data: existingPost } = await db
          .from("partner_posts")
          .select("id")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (existingPost) {
          await db
            .from("partner_posts")
            .update({
              media_urls: allPhotos,
              content: bio.trim() || "Rave Ready! 🔊✨",
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingPost.id);
        } else {
          await db.from("partner_posts").insert({
            user_id: session.user.id,
            media_urls: allPhotos,
            content: bio.trim() || "Rave Ready! 🔊✨",
            media_type: "image",
            edition_tag: "Edition 20.0",
            likes_count: 0,
            comments_count: 0,
          });
        }
      } catch (err) {
        console.warn("Post sync notice:", err);
      }

      setProfile(data);
      setShowForm(false);
      setPhotos([]);
      setPhotoPreviews([]);
      setExistingPhotoUrls(allPhotos);
      toast.success("Profile saved and shared to feed!");
    } catch (e: any) {
      toast.error(e.message || "Couldn't save profile");
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------------ AUTH & ONBOARDING ------------------------------------ */
  if (sessionLoading || profileLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!session || !profile || showForm) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col justify-between p-4 sm:p-6">
        <header className="flex items-center justify-between max-w-md mx-auto w-full pt-2">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors"
          >
            <ArrowLeft size={14} /> Back to Otown Party
          </Link>
          <span className="font-display font-bold text-lg text-primary tracking-wide">RAVEMEET</span>
        </header>

        <main className="max-w-md mx-auto w-full my-auto py-6">
          {!session && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="text-center space-y-1.5">
                <h1 className="font-display font-bold text-2xl text-foreground">Sign In to RaveMeet</h1>
                <p className="text-xs text-muted-foreground">
                  Connect with Otown festival ravers, share your fits, and meet on the dancefloor.
                </p>
              </div>

              {authStep === "email" ? (
                <div className="space-y-3.5">
                  <Input
                    type="email"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-[#181818] border-white/10 h-11 rounded-xl text-sm"
                  />
                  <Button
                    className="w-full bg-primary text-primary-foreground font-semibold h-11 rounded-xl shadow-md shadow-primary/20 hover:brightness-110"
                    disabled={authLoading}
                    onClick={handleSendOtp}
                  >
                    {authLoading ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
                    Send Verification Code
                  </Button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <Input
                    type="text"
                    placeholder="Enter verification code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    maxLength={8}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="bg-[#181818] border-white/10 h-11 rounded-xl text-center text-lg tracking-widest font-mono"
                  />
                  <Button
                    className="w-full bg-primary text-primary-foreground font-semibold h-11 rounded-xl shadow-md shadow-primary/20 hover:brightness-110"
                    disabled={authLoading}
                    onClick={handleVerifyOtp}
                  >
                    {authLoading ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
                    Verify & Continue
                  </Button>
                  <button
                    className="text-xs text-muted-foreground hover:text-foreground underline block mx-auto"
                    onClick={() => setAuthStep("email")}
                  >
                    Use a different email
                  </button>
                </div>
              )}
            </div>
          )}

          {session && !profile && !showForm && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl animate-fade-up">
              <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h2 className="font-display font-bold text-xl text-foreground">Community & Safety Standards</h2>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  You must be 18 or older to use RaveMeet. Be respectful, meet in public festival areas, and keep the rave energy safe.
                </p>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-foreground/80 cursor-pointer pt-2">
                <Checkbox
                  checked={agreedDisclaimer}
                  onCheckedChange={(v) => setAgreedDisclaimer(!!v)}
                  className="mt-0.5"
                />
                <span>I confirm I am 18 years or older and agree to Otown Party community guidelines.</span>
              </label>

              <Button
                className="w-full bg-primary text-primary-foreground font-semibold h-11 rounded-xl shadow-md shadow-primary/20 hover:brightness-110"
                disabled={!agreedDisclaimer}
                onClick={() => setShowForm(true)}
              >
                Continue to Profile Setup
              </Button>
            </div>
          )}

          {session && (showForm || (!profile && agreedDisclaimer)) && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 space-y-4 shadow-2xl animate-fade-up">
              <h2 className="font-display font-bold text-xl text-foreground">
                {profile ? "Edit Raver Profile" : "Create Your Raver Profile"}
              </h2>

              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-foreground/80 block mb-1">Display Name</label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Kelvin Stepper"
                    className="bg-[#181818] border-white/10 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-foreground/80 block mb-1">Age (18+)</label>
                    <Input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="21"
                      className="bg-[#181818] border-white/10 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-foreground/80 block mb-1">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full bg-[#181818] border border-white/10 rounded-xl h-9 px-2 text-foreground text-xs"
                    >
                      <option value="">Select</option>
                      {GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-foreground/80 block mb-1">Looking For</label>
                  <div className="flex gap-2 flex-wrap">
                    {LOOKING_FOR_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleLookingFor(opt)}
                        className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-all ${
                          lookingFor.includes(opt)
                            ? "bg-primary/20 border-primary text-primary"
                            : "border-white/10 bg-[#181818] text-muted-foreground"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-foreground/80 block mb-1">Bio / Rave Vibe</label>
                  <Textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell other ravers your music tastes, favorite DJs, or festival squad vibes..."
                    className="bg-[#181818] border-white/10 rounded-xl min-h-[65px]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-foreground/80 block mb-1">Photos (Up to 6)</label>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {existingPhotoUrls.map((url, i) => (
                      <div key={`ex-${i}`} className="relative aspect-square rounded-xl overflow-hidden bg-black">
                        <img src={url} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeExistingPhoto(i)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    {photoPreviews.map((src, i) => (
                      <div key={`new-${i}`} className="relative aspect-square rounded-xl overflow-hidden bg-black">
                        <img src={src} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeNewPhoto(i)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    {existingPhotoUrls.length + photos.length < 6 && (
                      <label className="aspect-square rounded-xl border border-dashed border-white/20 hover:border-primary/50 bg-[#181818] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors text-muted-foreground hover:text-foreground">
                        <Upload size={18} />
                        <span className="text-[10px]">Add</span>
                        <input type="file" accept="image/*" multiple onChange={handlePhotoSelect} className="hidden" />
                      </label>
                    )}
                  </div>
                </div>

                <div className="pt-2 flex gap-2">
                  {profile && (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 border-white/10"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="button"
                    className="flex-1 bg-primary text-primary-foreground font-semibold h-10 rounded-xl"
                    disabled={submitting}
                    onClick={handleSubmitProfile}
                  >
                    {submitting ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
                    Save Profile
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>

        <footer className="text-center text-xs text-muted-foreground py-2">
          © 2026 Otown Party · RaveMeet Community
        </footer>
      </div>
    );
  }

  /* ------------------------------------ INSTAGRAM-STYLE APP LAYOUT ------------------------------------ */
  const myId = session?.user?.id;
  const showFeed = tab === "feed" || tab === "explore";

  return (
    <div className="min-h-screen bg-black text-white flex justify-center">
      {/* DESKTOP SIDEBAR (Instagram Style) */}
      <aside className="hidden md:flex flex-col justify-between w-64 border-r border-[#262626] p-4 fixed left-0 top-0 bottom-0 bg-black z-30">
        <div className="space-y-6">
          <div className="px-2 pt-2">
            <span className="font-display font-bold text-2xl text-primary tracking-wide">RAVEMEET</span>
            <p className="text-[11px] text-[#a8a8a8] mt-0.5">Otown Party Social</p>
          </div>

          <nav className="space-y-1">
            <button
              onClick={() => {
                setInspectUserId(null);
                setTab("feed");
              }}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl text-sm font-semibold transition-colors ${
                tab === "feed" && !inspectUserId ? "bg-[#1f1f1f] text-white" : "text-[#a8a8a8] hover:text-white"
              }`}
            >
              <Home size={22} /> Feed
            </button>

            <button
              onClick={() => {
                setInspectUserId(null);
                setTab("explore");
              }}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl text-sm font-semibold transition-colors ${
                tab === "explore" && !inspectUserId ? "bg-[#1f1f1f] text-white" : "text-[#a8a8a8] hover:text-white"
              }`}
            >
              <Compass size={22} /> Explore Fits
            </button>

            <button
              onClick={() => {
                setInspectUserId(null);
                setTab("inbox");
              }}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl text-sm font-semibold transition-colors ${
                tab === "inbox" && !inspectUserId ? "bg-[#1f1f1f] text-white" : "text-[#a8a8a8] hover:text-white"
              }`}
            >
              <MessageSquare size={22} /> Messages
            </button>

            <button
              onClick={() => setCreatePostOpen(true)}
              className="w-full flex items-center gap-4 px-3 py-3 rounded-xl text-sm font-semibold text-[#a8a8a8] hover:text-white transition-colors"
            >
              <Plus size={22} /> Create Post
            </button>

            <button
              onClick={() => {
                setInspectUserId(null);
                setTab("profile");
              }}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl text-sm font-semibold transition-colors ${
                tab === "profile" && !inspectUserId ? "bg-[#1f1f1f] text-white" : "text-[#a8a8a8] hover:text-white"
              }`}
            >
              <User size={22} /> Profile
            </button>
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-[#262626]">
          <Link
            to="/"
            className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[#a8a8a8] hover:text-white hover:bg-[#1a1a1a] transition-colors"
          >
            <span className="flex items-center gap-2">
              <ArrowLeft size={14} /> Back to Otown Party
            </span>
            <ArrowUpRight size={14} />
          </Link>

          <div className="flex items-center gap-3 px-2 py-1">
            <RaverAvatar src={profile.photo_urls?.[0]} name={profile.display_name} size={36} />
            <div className="truncate flex-1">
              <p className="text-xs font-semibold truncate">{profile.display_name}</p>
              <p className="text-[10px] text-[#a8a8a8]">Active Raver</p>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="w-full min-w-0 md:max-w-[480px] md:ml-64 lg:mr-72 min-h-screen border-x border-[#262626] flex flex-col">
        {/* MOBILE TOP BAR */}
        <div className="sticky top-0 z-30 bg-black/95 backdrop-blur-md h-12 px-4 flex items-center justify-between border-b border-[#262626] md:hidden">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft size={14} /> Otown Party
          </Link>

          <span className="font-display font-bold text-lg text-primary tracking-wide">RAVEMEET</span>

          <button onClick={() => setCreatePostOpen(true)} aria-label="New post" className="p-1 text-white">
            <Plus size={24} />
          </button>
        </div>

        {/* FEED / EXPLORE */}
        <div className={showFeed ? "" : "hidden"}>
          <RaverSocialFeed
            mode={tab === "explore" ? "explore" : "home"}
            currentUserId={myId}
            currentUserProfile={{
              display_name: profile.display_name,
              photo_urls: profile.photo_urls || [],
            }}
            ravers={ravers}
            raversLoading={raversLoading}
            addedIds={addedIds}
            onAdd={addRaver}
            onOpenProfile={(uid) => setInspectUserId(uid)}
            createOpen={createPostOpen}
            setCreateOpen={setCreatePostOpen}
          />
        </div>

        {/* INBOX */}
        {tab === "inbox" && !inspectUserId && (
          <Inbox
            matches={matches}
            loading={matchesLoading}
            currentUserId={myId}
            onOpen={(m) => setActiveMatch(m)}
            suggestions={ravers}
            addedIds={addedIds}
            onAdd={addRaver}
            onOpenProfile={(uid) => setInspectUserId(uid)}
            onCompose={() => toast.info("Select a suggested raver to connect!")}
          />
        )}

        {/* SELF PROFILE */}
        {tab === "profile" && !inspectUserId && (
          <RaverProfileView
            userId={myId}
            currentUserId={myId}
            isSelf={true}
            selfProfile={profile}
            onEdit={() => setShowForm(true)}
            onShare={() => {
              if (navigator.share) {
                navigator.share({
                  title: `${profile.display_name} on RaveMeet`,
                  text: `Check out my festival profile on Otown RaveMeet!`,
                  url: window.location.href,
                });
              } else {
                navigator.clipboard.writeText(window.location.href);
                toast.success("Profile link copied!");
              }
            }}
            onCreate={() => setCreatePostOpen(true)}
            connectionsCount={matches.length}
          />
        )}

        {/* OTHER USER PROFILE */}
        {inspectUserId && (
          <RaverProfileView
            userId={inspectUserId}
            currentUserId={myId}
            isSelf={inspectUserId === myId}
            selfProfile={inspectUserId === myId ? profile : null}
            onBack={() => setInspectUserId(null)}
            added={addedIds.has(inspectUserId)}
            match={matches.find((m) => m.other?.user_id === inspectUserId)}
            onAdd={() => addRaver(inspectUserId)}
            onMessage={(m) => setActiveMatch(m)}
          />
        )}
      </main>

      {/* DESKTOP RIGHT SIDEBAR (Suggestions) */}
      <aside className="hidden lg:block w-72 p-5 fixed right-0 top-0 bottom-0 bg-black border-l border-[#262626] overflow-y-auto">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#a8a8a8]">Suggested Ravers</span>
            <button onClick={() => setTab("explore")} className="text-[11px] text-white font-semibold hover:underline">
              See All
            </button>
          </div>

          <div className="space-y-3">
            {ravers.slice(0, 6).map((r) => (
              <div key={r.user_id} className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-2.5 cursor-pointer truncate"
                  onClick={() => setInspectUserId(r.user_id)}
                >
                  <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={38} />
                  <div className="truncate">
                    <p className="text-xs font-semibold truncate hover:underline">{r.display_name}</p>
                    <p className="text-[10px] text-[#a8a8a8] truncate">{r.bio || "Otown Raver"}</p>
                  </div>
                </div>

                <button
                  onClick={() => addRaver(r.user_id)}
                  disabled={addedIds.has(r.user_id)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${
                    addedIds.has(r.user_id)
                      ? "text-[#a8a8a8] bg-[#1a1a1a]"
                      : "text-[#0095f6] hover:text-white"
                  }`}
                >
                  {addedIds.has(r.user_id) ? "Added" : "Add"}
                </button>
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-[#262626] text-[11px] text-[#737373] space-y-2">
            <p>© 2026 Otown Party · RaveMeet</p>
            <p>Connect with real festival ravers for Edition 20.0</p>
          </div>
        </div>
      </aside>

      {/* MOBILE FLOATING PILL BOTTOM NAVIGATION */}
      <nav className="fixed bottom-4 left-4 right-4 max-w-[360px] mx-auto bg-[#121212]/95 backdrop-blur-lg border border-white/10 rounded-full h-14 flex items-center justify-around px-2 z-40 shadow-2xl md:hidden">
        <button
          onClick={() => {
            setInspectUserId(null);
            setTab("feed");
          }}
          className={`p-2 transition-colors ${tab === "feed" && !inspectUserId ? "text-primary" : "text-[#a8a8a8]"}`}
          aria-label="Feed"
        >
          <Home size={22} />
        </button>

        <button
          onClick={() => {
            setInspectUserId(null);
            setTab("explore");
          }}
          className={`p-2 transition-colors ${tab === "explore" && !inspectUserId ? "text-primary" : "text-[#a8a8a8]"}`}
          aria-label="Explore"
        >
          <Compass size={22} />
        </button>

        <button
          onClick={() => setCreatePostOpen(true)}
          className="p-2 text-white bg-primary rounded-full w-9 h-9 flex items-center justify-center shadow-md shadow-primary/30"
          aria-label="Create"
        >
          <Plus size={20} strokeWidth={2.5} />
        </button>

        <button
          onClick={() => {
            setInspectUserId(null);
            setTab("inbox");
          }}
          className={`p-2 transition-colors ${tab === "inbox" && !inspectUserId ? "text-primary" : "text-[#a8a8a8]"}`}
          aria-label="Inbox"
        >
          <MessageSquare size={22} />
        </button>

        <button
          onClick={() => {
            setInspectUserId(null);
            setTab("profile");
          }}
          className={`p-2 transition-colors ${tab === "profile" && !inspectUserId ? "text-primary" : "text-[#a8a8a8]"}`}
          aria-label="Profile"
        >
          <User size={22} />
        </button>
      </nav>

      {/* ACTIVE CHAT OVERLAY */}
      {activeMatch && (
        <ChatPanel
          key={activeMatch.id}
          match={activeMatch}
          currentUserId={myId}
          onClose={() => setActiveMatch(null)}
          minimized={chatMinimized}
          unread={matches.find((m) => m.id === activeMatch.id)?.unread ?? 0}
          onMinimize={() => setChatMinimized(true)}
          onRestore={() => setChatMinimized(false)}
          onRead={() => { void markRead(activeMatch.id); }}
        />
      )}

      {/* NEW MUTUAL MATCH CELEBRATION POPUP */}
      {newMatch && (
        <NewMatchPopup
          match={newMatch}
          onKeepBrowsing={dismissNewMatch}
          onSayHi={() => {
            setActiveMatch(newMatch);
            dismissNewMatch();
          }}
        />
      )}
    </div>
  );
}
