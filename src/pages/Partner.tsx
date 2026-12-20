import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import Inbox from "@/components/partner/Inbox";
import ChatPanel from "@/components/partner/ChatPanel";
import NewMatchPopup from "@/components/partner/NewMatchPopup";
import { RaverSocialFeed } from "@/components/partner/RaverSocialFeed";
import RaverProfileView from "@/components/partner/RaverProfileView";
import RaverAvatar from "@/components/partner/RaverAvatar";
import RaverEditionPassport from "@/components/partner/RaverEditionPassport";
import { useRavers } from "@/hooks/useRavers";
import { usePartnerInbox, type InboxMatch } from "@/hooks/usePartnerInbox";
import {
  Loader2,
  Upload,
  X,
  Flame,
  ArrowLeft,
  Plus,
  Home,
  LogOut,
  ShieldCheck,
  Compass,
  MessageCircle,
  MoreHorizontal,
  ExternalLink,
} from "lucide-react";

const db = supabase as any;

type ProfileStatus = "none" | "pending" | "approved" | "rejected" | "disabled";

type PartnerProfile = {
  id: string;
  user_id: string;
  display_name: string;
  age: number;
  gender: string;
  looking_for: string[];
  bio: string;
  photo_urls: string[];
  status: ProfileStatus;
  reject_reason?: string | null;
  auto_approve_at?: string | null;
  verified_editions_count?: number;
};

const GENDERS = ["Male", "Female"];
const LOOKING_FOR_OPTIONS = ["Male", "Female", "Anyone"];

const DEVICE_ID_KEY = "otown_partner_device_id";
const getDeviceId = () => {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
};

const Partner = () => {
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const deviceId = useMemo(getDeviceId, []);

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [authStep, setAuthStep] = useState<"email" | "otp">("email");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [agreedDisclaimer, setAgreedDisclaimer] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [lookingFor, setLookingFor] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [existingPhotoUrls, setExistingPhotoUrls] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [tab, setTab] = useState<"home" | "explore" | "inbox" | "profile">("home");
  const [viewUserId, setViewUserId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [openMatch, setOpenMatch] = useState<InboxMatch | null>(null);
  const [chatMinimized, setChatMinimized] = useState(false);

  const { matches, loading: inboxLoading, totalUnread, markRead, newMatch, clearNewMatch, reload } =
    usePartnerInbox(session?.user?.id, chatMinimized ? null : openMatch?.id ?? null);

  const { ravers, addedIds, add: addRaver, loading: raversLoading, reload: reloadRavers } =
    useRavers(profile?.status === "approved" ? session?.user?.id : undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user?.id) fetchProfile();
  }, [session?.user?.id]);

  const fetchProfile = async () => {
    setProfileLoading(true);
    try {
      const { data, error } = await db
        .from("partner_profiles")
        .select("*")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setProfile(data);
        setDisplayName(data.display_name || "");
        setAge(data.age ? String(data.age) : "");
        setGender(data.gender || "");
        setLookingFor(data.looking_for || []);
        setBio(data.bio || "");
        setExistingPhotoUrls(data.photo_urls || []);
      } else {
        setProfile(null);
      }
    } catch (e: any) {
      toast.error(e.message || "Couldn't load profile");
    } finally {
      setProfileLoading(false);
    }
  };

  const sendOtp = async () => {
    if (!email.trim() || !email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    setSendingOtp(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: window.location.origin + "/partner",
        },
      });
      if (error) throw error;
      setAuthStep("otp");
      toast.success("Verification code sent! Check your inbox.");
    } catch (e: any) {
      toast.error(e.message || "Failed to send code");
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyOtp = async () => {
    if (otp.length < 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    setVerifyingOtp(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "email",
      });
      if (error) throw error;
      setSession(data.session);
      toast.success("Welcome to RaveMeet!");
    } catch (e: any) {
      toast.error(e.message || "Invalid or expired code");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const remainingSlots = 6 - (existingPhotoUrls.length + photos.length);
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
        bio: bio.trim(),
        photo_urls: allPhotos,
        status: "approved",
      };

      const { data, error } = await db.from("partner_profiles").upsert(payload, { onConflict: "user_id" }).select().single();
      if (error) throw error;

      setProfile(data);
      setShowForm(false);
      setPhotos([]);
      setPhotoPreviews([]);
      toast.success("Profile saved!");
      reloadRavers();
    } catch (e: any) {
      toast.error(e.message || "Couldn't save profile");
    } finally {
      setSubmitting(false);
    }
  };

  const goTab = (t: "home" | "explore" | "inbox" | "profile") => {
    setViewUserId(null);
    setTab(t);
  };

  const openProfile = (uid: string) => {
    setViewUserId(uid);
  };

  const openChat = (m: InboxMatch) => {
    setOpenMatch(m);
    setChatMinimized(false);
  };

  const myId = session?.user?.id;
  const isApproved = profile?.status === "approved";
  const showFeed = !viewUserId && (tab === "home" || tab === "explore");
  const activeTab = viewUserId ? null : tab;

  const suggestions = ravers.filter((r) => r.user_id !== myId && !addedIds.has(r.user_id));

  const navItems = [
    { id: "home" as const, label: "Home", icon: (active: boolean) => <Home size={26} strokeWidth={active ? 2.5 : 1.75} /> },
    { id: "explore" as const, label: "Explore", icon: (active: boolean) => <Compass size={26} strokeWidth={active ? 2.5 : 1.75} /> },
    { id: "inbox" as const, label: "Messages", icon: (active: boolean) => <MessageCircle size={26} strokeWidth={active ? 2.5 : 1.75} /> },
  ];

  /* ------------------------------------ AUTH & ONBOARDING ------------------------------------ */
  if (authLoading || (session && profileLoading && !profile)) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!session || !isApproved) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col justify-between p-4 sm:p-6">
        <header className="flex items-center justify-between max-w-md mx-auto w-full pt-2">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors py-1 px-2.5 rounded-full bg-white/5 border border-white/10"
          >
            <ArrowLeft size={14} />
            <span>Back to Otown Party</span>
          </Link>
          <span className="font-display font-bold text-lg tracking-wider text-primary">RAVEMEET</span>
        </header>

        <main className="max-w-md mx-auto w-full py-6">
          {!session && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl animate-fade-up">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center mx-auto">
                <Flame size={26} />
              </div>
              <div className="text-center">
                <h1 className="font-display font-bold text-2xl text-foreground">Welcome to RaveMeet</h1>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                  Connect, share your rave fits, and meet other ravers before the bass drops.
                </p>
              </div>

              {authStep === "email" ? (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-xs font-semibold text-foreground/80 block mb-1">Your Email Address</label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="raver@example.com"
                      className="bg-[#181818] border-white/10 text-sm h-11 rounded-xl"
                      onKeyDown={(e) => e.key === "Enter" && sendOtp()}
                    />
                  </div>
                  <Button
                    className="w-full bg-primary text-primary-foreground font-semibold h-11 rounded-xl shadow-lg shadow-primary/20 hover:brightness-110"
                    disabled={sendingOtp}
                    onClick={sendOtp}
                  >
                    {sendingOtp ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
                    Send Verification Code
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  <p className="text-xs text-center text-muted-foreground">
                    Enter the 6-digit code sent to <strong className="text-foreground">{email}</strong>
                  </p>
                  <div className="flex justify-center">
                    <InputOTP maxLength={6} value={otp} onChange={setOtp}>
                      <InputOTPGroup>
                        <InputOTPSlot index={0} />
                        <InputOTPSlot index={1} />
                        <InputOTPSlot index={2} />
                        <InputOTPSlot index={3} />
                        <InputOTPSlot index={4} />
                        <InputOTPSlot index={5} />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                  <Button
                    className="w-full bg-primary text-primary-foreground font-semibold h-11 rounded-xl hover:brightness-110"
                    disabled={verifyingOtp}
                    onClick={verifyOtp}
                  >
                    {verifyingOtp ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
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
                    <div className="flex gap-1.5">
                      {GENDERS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGender(g)}
                          className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-all ${
                            gender === g
                              ? "bg-primary/20 border-primary text-primary"
                              : "border-white/10 bg-[#181818] text-muted-foreground"
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-foreground/80 block mb-1">Looking For</label>
                  <div className="flex gap-1.5">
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
  return (
    <div className="min-h-screen bg-black text-white flex justify-center">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex flex-col justify-between w-[72px] lg:w-[244px] h-screen sticky top-0 border-r border-[#262626] px-3 pt-6 pb-5 shrink-0">
        <div className="space-y-1.5">
          <button onClick={() => goTab("home")} className="px-3 pb-4 block text-left">
            <span className="hidden lg:block font-display text-[22px] font-bold tracking-tight text-primary">RaveMeet</span>
            <Flame className="lg:hidden text-primary" size={26} />
          </button>

          {navItems.map((n) => (
            <button
              key={n.id}
              onClick={() => goTab(n.id)}
              className="relative w-full flex items-center gap-4 p-3 rounded-xl hover:bg-white/10 transition-colors"
            >
              {n.icon(activeTab === n.id)}
              <span className={`hidden lg:block text-sm ${activeTab === n.id ? "font-bold" : ""}`}>{n.label}</span>
              {n.id === "inbox" && totalUnread > 0 && (
                <span className="absolute top-2 left-7 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff3040] text-white text-[11px] font-semibold flex items-center justify-center">
                  {totalUnread}
                </span>
              )}
            </button>
          ))}

          <button
            onClick={() => setCreateOpen(true)}
            className="w-full flex items-center gap-4 p-3 rounded-xl hover:bg-white/10 transition-colors"
          >
            <Plus size={26} strokeWidth={1.75} />
            <span className="hidden lg:block text-sm">Create Fit</span>
          </button>

          <button
            onClick={() => goTab("profile")}
            className="w-full flex items-center gap-4 p-3 rounded-xl hover:bg-white/10 transition-colors"
          >
            <RaverAvatar
              src={profile.photo_urls?.[0]}
              name={profile.display_name}
              size={26}
              className={activeTab === "profile" ? "ring-2 ring-primary" : ""}
            />
            <span className={`hidden lg:block text-sm ${activeTab === "profile" ? "font-bold" : ""}`}>My Profile</span>
          </button>
        </div>

        {/* BOTTOM SIDEBAR: PROMINENT OTOWN PARTY RETURN BUTTON */}
        <div className="space-y-2 pt-4 border-t border-[#262626]">
          <Link
            to="/"
            className="w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl bg-primary/10 border border-primary/25 hover:bg-primary/20 text-white font-semibold transition-all group"
            title="Return to Otown Party main dashboard"
          >
            <ArrowLeft size={18} className="text-primary group-hover:-translate-x-0.5 transition-transform" />
            <span className="hidden lg:block text-xs text-primary">Back to Otown Party</span>
          </Link>

          <button
            onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center gap-3.5 px-3 py-2 rounded-xl text-white/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut size={18} strokeWidth={1.75} />
            <span className="hidden lg:block text-xs">Log out</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT COLUMN */}
      <main
        className={`flex-1 w-full min-w-0 pb-28 md:pb-10 md:pt-2 ${
          tab === "home" && !viewUserId ? "max-w-[470px]" : "max-w-[620px]"
        }`}
      >
        {/* MOBILE TOP BAR (ON ALL VIEWS) WITH DIRECT "BACK TO OTOWN" BUTTON */}
        <div className="md:hidden sticky top-0 z-30 bg-black/90 backdrop-blur-md h-12 px-4 flex items-center justify-between border-b border-white/10">
          <Link
            to="/"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition-all"
            aria-label="Return to Otown Party"
          >
            <ArrowLeft size={14} className="text-primary" />
            <span>Otown Party</span>
          </Link>

          <span className="font-display font-bold text-lg text-primary tracking-wide">RAVEMEET</span>

          <button onClick={() => setCreateOpen(true)} aria-label="New post" className="p-1 text-white">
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
            onOpenProfile={openProfile}
            createOpen={createOpen}
            setCreateOpen={setCreateOpen}
          />
        </div>

        {/* OTHER RAVER'S PROFILE VIEW */}
        {viewUserId && (
          <RaverProfileView
            key={viewUserId}
            userId={viewUserId}
            currentUserId={myId}
            onBack={() => setViewUserId(null)}
            added={addedIds.has(viewUserId) || !!matches.find((m) => m.other?.user_id === viewUserId)}
            onAdd={() => addRaver(viewUserId)}
            match={matches.find((m) => m.other?.user_id === viewUserId)}
            onOpenChat={openChat}
          />
        )}

        {/* INBOX - FULLY WIRED TO PREVENT ANY BLANK SCREEN OR UNDEFINED PROPS */}
        {!viewUserId && tab === "inbox" && (
          <div className="p-4">
            <Inbox
              title="Rave Messages"
              matches={matches}
              loading={inboxLoading}
              currentUserId={myId}
              onOpen={openChat}
              suggestions={suggestions}
              addedIds={addedIds}
              onAdd={addRaver}
              onOpenProfile={openProfile}
              onCompose={() => goTab("explore")}
            />
          </div>
        )}

        {/* MY PROFILE VIEW */}
        {!viewUserId && tab === "profile" && (
          <div className="p-4 space-y-6">
            <div className="flex items-center gap-5">
              <RaverAvatar src={profile.photo_urls?.[0]} name={profile.display_name} size={82} className="ring-2 ring-primary" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-white truncate">{profile.display_name}</h2>
                  <button onClick={() => setShowForm(true)} className="p-1 text-white/60 hover:text-white">
                    <MoreHorizontal size={18} />
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {profile.age} yrs · {profile.gender} · Looking for {profile.looking_for?.join(", ")}
                </p>
                <div className="flex gap-2 pt-2.5">
                  <button
                    onClick={() => setShowForm(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#262626] hover:bg-[#363636] text-xs font-semibold text-white"
                  >
                    Edit Profile
                  </button>
                  <Link
                    to="/"
                    className="px-3.5 py-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 text-primary text-xs font-semibold flex items-center gap-1"
                  >
                    <ArrowLeft size={12} />
                    <span>Back to Website</span>
                  </Link>
                </div>
              </div>
            </div>

            {profile.bio && (
              <p className="text-xs text-white/90 bg-[#121212] p-3 rounded-xl border border-white/10 leading-relaxed">
                "{profile.bio}"
              </p>
            )}

            {/* Loyalty & Edition Attendance Passport */}
            <RaverEditionPassport verifiedEditionsCount={profile.verified_editions_count || 0} />

            {/* My Uploaded Photos */}
            <div>
              <h3 className="text-xs uppercase tracking-wider text-[#a8a8a8] font-bold mb-2">My Photos</h3>
              <div className="grid grid-cols-3 gap-1 rounded-xl overflow-hidden">
                {profile.photo_urls?.map((url, i) => (
                  <div key={i} className="aspect-square bg-[#1a1a1a]">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* DESKTOP RIGHT SIDEBAR (SUGGESTIONS & OTOWN BACK LINK) */}
      <aside className="hidden xl:block w-[320px] h-screen sticky top-0 px-6 pt-10 border-l border-[#262626] shrink-0">
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <RaverAvatar src={profile.photo_urls?.[0]} name={profile.display_name} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate text-white">{profile.display_name}</p>
              <p className="text-xs text-[#a8a8a8]">Active on RaveMeet</p>
            </div>
            <button onClick={() => goTab("profile")} className="text-xs text-primary font-semibold hover:underline">
              View
            </button>
          </div>

          {suggestions.length > 0 && (
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#a8a8a8] uppercase tracking-wider">Suggested Ravers</span>
                <button onClick={() => goTab("explore")} className="text-xs font-semibold text-primary hover:underline">
                  See all
                </button>
              </div>
              <div className="space-y-2">
                {suggestions.slice(0, 5).map((r) => (
                  <div key={r.user_id} className="flex items-center justify-between py-1">
                    <button onClick={() => openProfile(r.user_id)} className="flex items-center gap-2.5 min-w-0 text-left">
                      <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={36} />
                      <span className="text-xs font-semibold truncate text-white max-w-[120px]">{r.display_name}</span>
                    </button>
                    <button
                      onClick={() => addRaver(r.user_id)}
                      className="text-xs font-semibold text-[#0095f6] hover:text-white"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <p className="text-xs font-semibold text-white">Need tickets or vendor info?</p>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-semibold"
            >
              <span>Return to Otown Party</span>
              <ExternalLink size={12} />
            </Link>
          </div>

          <p className="text-[11px] text-[#737373]">© 2026 RaveMeet · Otown Party</p>
        </div>
      </aside>

      {/* MOBILE FLOATING NAV PILL */}
      <nav className="md:hidden fixed left-4 right-4 bottom-4 z-40 h-[60px] rounded-full bg-[#0c1014]/95 backdrop-blur-md border border-white/10 px-2 flex items-center justify-between shadow-2xl">
        {navItems.map((n) => (
          <button
            key={n.id}
            onClick={() => goTab(n.id)}
            aria-label={n.label}
            className={`relative flex-1 mx-0.5 h-[48px] rounded-full flex items-center justify-center transition-colors ${
              activeTab === n.id ? "bg-white/15 text-white" : "text-white/70 hover:text-white"
            }`}
          >
            {n.icon(activeTab === n.id)}
            {n.id === "inbox" && totalUnread > 0 && (
              <span className="absolute top-1 right-4 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff3040] text-white text-[11px] font-semibold flex items-center justify-center">
                {totalUnread}
              </span>
            )}
          </button>
        ))}

        <button
          onClick={() => goTab("profile")}
          aria-label="Profile"
          className={`flex-1 mx-0.5 h-[48px] rounded-full flex items-center justify-center transition-colors ${
            activeTab === "profile" ? "bg-white/15" : ""
          }`}
        >
          <RaverAvatar
            src={profile.photo_urls?.[0]}
            name={profile.display_name}
            size={28}
            className={activeTab === "profile" ? "ring-2 ring-primary" : ""}
          />
        </button>
      </nav>

      {/* ACTIVE CHAT MODAL */}
      {openMatch && (
        <ChatPanel
          match={openMatch}
          currentUserId={myId}
          minimized={chatMinimized}
          unread={0}
          onMinimize={() => setChatMinimized(true)}
          onRestore={() => setChatMinimized(false)}
          onClose={() => setOpenMatch(null)}
          onRead={() => markRead(openMatch.id)}
        />
      )}

      {/* NEW MATCH POPUP */}
      {newMatch && !openMatch && (
        <NewMatchPopup
          match={newMatch}
          onSayHi={() => openChat(newMatch)}
          onKeepBrowsing={() => clearNewMatch()}
        />
      )}
    </div>
  );
};

export default Partner;
