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
  Search,
  Send,
  LogOut,
  ShieldCheck,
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
  const [menuOpen, setMenuOpen] = useState(false);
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

  useEffect(() => {
    if (profile?.status !== "pending") return;
    const due = profile.auto_approve_at ? new Date(profile.auto_approve_at).getTime() - Date.now() : 120000;
    const t = setTimeout(() => fetchProfile(), Math.max(3000, due + 1500));
    return () => clearTimeout(t);
  }, [profile?.status, profile?.auto_approve_at]);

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
      console.error(e);
    } finally {
      setProfileLoading(false);
    }
  };

  const sendOtp = async () => {
    if (!email || !email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    setSendingOtp(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
      setAuthStep("otp");
      toast.success("Verification code sent to your email!");
    } catch (e: any) {
      toast.error(e.message || "Could not send verification code");
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyOtp = async () => {
    if (otp.length < 6) {
      toast.error("Please enter the complete 6-digit code");
      return;
    }
    setVerifyingOtp(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "email",
      });
      if (error) throw error;
      setSession(data.session);
      toast.success("Welcome to RaveMeet!");
    } catch (e: any) {
      toast.error(e.message || "Invalid verification code");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const files = Array.from(e.target.files);
    const totalCount = existingPhotoUrls.length + photos.length + files.length;
    if (totalCount > 4) {
      toast.error("You can upload up to 4 photos");
      return;
    }
    setPhotos((prev) => [...prev, ...files]);
    const previews = files.map((f) => URL.createObjectURL(f));
    setPhotoPreviews((prev) => [...prev, ...previews]);
  };

  const removeExistingPhoto = (idx: number) => {
    setExistingPhotoUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeNewPhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleLookingFor = (opt: string) => {
    setLookingFor((prev) =>
      prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]
    );
  };

  const submitProfile = async () => {
    if (!displayName.trim()) return toast.error("Please enter your name");
    const ageNum = parseInt(age, 10);
    if (!ageNum || ageNum < 18 || ageNum > 99)
      return toast.error("You must be 18 or older to join");
    if (!gender) return toast.error("Please select your gender");
    if (lookingFor.length === 0)
      return toast.error("Please select who you're looking for");
    if (!bio.trim()) return toast.error("Please write a short bio");
    if (existingPhotoUrls.length + photos.length === 0)
      return toast.error("Please add at least one photo");

    setSubmitting(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of photos) {
        const ext = file.name.split(".").pop();
        const path = `${session.user.id}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("partner-photos")
          .upload(path, file);
        if (uploadErr) throw uploadErr;

        const { data: pubData } = supabase.storage
          .from("partner-photos")
          .getPublicUrl(path);
        if (pubData?.publicUrl) uploadedUrls.push(pubData.publicUrl);
      }

      const finalPhotoUrls = [...existingPhotoUrls, ...uploadedUrls];
      const autoApproveAt = new Date(Date.now() + 120000).toISOString();

      const payload = {
        user_id: session.user.id,
        display_name: displayName.trim(),
        age: ageNum,
        gender,
        looking_for: lookingFor,
        bio: bio.trim(),
        photo_urls: finalPhotoUrls,
        status: "pending" as ProfileStatus,
        auto_approve_at: autoApproveAt,
        device_id: deviceId,
      };

      if (profile) {
        const { error } = await db
          .from("partner_profiles")
          .update(payload)
          .eq("user_id", session.user.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("partner_profiles").insert(payload);
        if (error) throw error;
      }

      setPhotos([]);
      setPhotoPreviews([]);
      setShowForm(false);
      await fetchProfile();
      toast.success("Profile submitted! It will go live in about 2 minutes.");
    } catch (e: any) {
      toast.error(e.message || "Failed to save profile");
    } finally {
      setSubmitting(false);
    }
  };

  const openChat = (match: InboxMatch) => {
    setOpenMatch(match);
    setChatMinimized(false);
    markRead(match.id);
  };

  const handleShareProfile = () => {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({
        title: "RaveMeet - Otown Party",
        text: `Find me on RaveMeet`,
        url,
      });
    } else {
      navigator.clipboard.writeText(url);
      toast.success("Profile link copied!");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!session || !profile || profile.status !== "approved" || showForm) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-foreground flex flex-col justify-between">
        <header className="h-16 border-b border-white/10 px-6 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors">
            <ArrowLeft size={14} /> Back to Otown Party
          </Link>
          <div className="font-display font-black text-gradient-brand text-lg tracking-wider">
            RAVEMEET
          </div>
          <div className="w-20" />
        </header>

        <main className="container mx-auto px-4 py-12 max-w-md flex-1 flex flex-col justify-center">
          {!session && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl animate-fade-up text-center">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 text-primary mx-auto flex items-center justify-center">
                <Flame size={28} />
              </div>
              <div>
                <h1 className="font-display font-bold text-2xl text-foreground">Welcome to RaveMeet</h1>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                  Connect, share your rave fits, post festival moments, and meet ravers before the bass drops.
                </p>
              </div>

              {authStep === "email" ? (
                <div className="space-y-3.5 text-left">
                  <label className="text-xs font-semibold text-foreground/80">Your Email Address</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="raver@example.com"
                    className="bg-[#181818] border-white/10 text-sm h-11 rounded-xl focus-visible:ring-primary"
                    onKeyDown={(e) => e.key === "Enter" && sendOtp()}
                  />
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
                <div className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    Enter the 6-digit code sent to <span className="font-bold text-foreground">{email}</span>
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

          {session && profileLoading && (
            <div className="flex justify-center py-12">
              <Loader2 className="animate-spin text-primary" size={32} />
            </div>
          )}

          {session && !profileLoading && !profile && !showForm && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl animate-fade-up">
              <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h2 className="font-display font-bold text-xl text-foreground">Community & Safety Standards</h2>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  You must be 18 or older to use RaveMeet. Be respectful, meet in public spots, tell your squad where you're going, and keep the rave energy safe and positive.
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

          {session && !profileLoading && showForm && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 space-y-5 shadow-2xl animate-fade-up">
              <h2 className="font-display font-bold text-xl text-foreground">
                {profile ? "Edit Profile" : "Create Your Raver Profile"}
              </h2>

              <div className="space-y-4 text-xs">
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
                    <div className="flex gap-2">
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
                  <div className="flex gap-2">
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
                    placeholder="Tell other ravers your favorite genres, squad vibes, or how you like to party..."
                    className="bg-[#181818] border-white/10 rounded-xl min-h-[70px]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-foreground/80 block mb-1.5">Profile Photos (1-4)</label>
                  <div className="flex gap-2.5 flex-wrap">
                    {existingPhotoUrls.map((url, i) => (
                      <div key={`ex-${i}`} className="relative w-16 h-16 rounded-xl overflow-hidden border border-white/10">
                        <img src={url} alt="Profile" className="w-full h-full object-cover" />
                        <button
                          onClick={() => removeExistingPhoto(i)}
                          className="absolute top-1 right-1 bg-destructive rounded-full p-1 text-white"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                    {photoPreviews.map((url, i) => (
                      <div key={`new-${i}`} className="relative w-16 h-16 rounded-xl overflow-hidden border border-white/10">
                        <img src={url} alt="Profile preview" className="w-full h-full object-cover" />
                        <button
                          onClick={() => removeNewPhoto(i)}
                          className="absolute top-1 right-1 bg-destructive rounded-full p-1 text-white"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                    {existingPhotoUrls.length + photos.length < 4 && (
                      <label className="w-16 h-16 border-2 border-dashed border-white/15 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors text-muted-foreground hover:text-foreground">
                        <Upload size={16} />
                        <span className="text-[9px] mt-1">Add</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handlePhotoSelect}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  {profile && (
                    <Button
                      variant="outline"
                      className="flex-1 border-white/10"
                      disabled={submitting}
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    className="flex-1 bg-primary text-primary-foreground font-semibold hover:brightness-110"
                    disabled={submitting}
                    onClick={submitProfile}
                  >
                    {submitting ? <Loader2 className="animate-spin mr-2" size={16} /> : null}
                    Save & Submit Profile
                  </Button>
                </div>
              </div>
            </div>
          )}

          {session && !profileLoading && profile?.status === "pending" && !showForm && (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-8 text-center space-y-3 shadow-2xl animate-fade-up">
              <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 text-primary mx-auto flex items-center justify-center">
                <Loader2 className="animate-spin" size={24} />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground">Reviewing Profile...</h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-sm mx-auto">
                Safety verification in progress. Your profile goes live automatically in ~2 minutes!
              </p>
            </div>
          )}
        </main>

        <footer className="py-4 text-center text-[11px] text-muted-foreground border-t border-white/5">
          © 2026 Otown Party · RaveMeet Community
        </footer>
      </div>
    );
  }

  const myId: string = session.user.id;
  const matchFor = (userId: string) =>
    matches.find((m) => m.other?.user_id === userId) ?? null;

  const goTab = (t: typeof tab) => {
    setViewUserId(null);
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const openProfile = (userId: string) => {
    if (userId === myId) return goTab("profile");
    setViewUserId(userId);
    window.scrollTo({ top: 0 });
  };

  const suggestions = ravers.filter((r) => !addedIds.has(r.user_id));
  const showFeed = !viewUserId && (tab === "home" || tab === "explore");
  const myProfileData = {
    user_id: myId,
    display_name: profile.display_name,
    age: profile.age,
    gender: profile.gender,
    bio: profile.bio,
    looking_for: profile.looking_for,
    photo_urls: profile.photo_urls,
    verified_editions_count: profile.verified_editions_count,
  };

  const navItems: { id: typeof tab; label: string; icon: (active: boolean) => JSX.Element }[] = [
    { id: "home", label: "Home", icon: (a) => <Home size={26} strokeWidth={a ? 2.4 : 1.75} fill={a ? "currentColor" : "none"} /> },
    { id: "explore", label: "Search", icon: (a) => <Search size={26} strokeWidth={a ? 2.8 : 1.75} /> },
    { id: "inbox", label: "Messages", icon: (a) => <Send size={25} strokeWidth={a ? 2.4 : 1.75} fill={a ? "currentColor" : "none"} /> },
  ];
  const activeTab = viewUserId ? null : tab;

  return (
    <div
      className="min-h-screen bg-black text-white flex justify-center"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' }}
    >
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex flex-col justify-between w-[72px] lg:w-[244px] h-screen sticky top-0 border-r border-[#262626] px-3 pt-8 pb-5 shrink-0">
        <div className="space-y-2">
          <button onClick={() => goTab("home")} className="px-3 pb-6 block text-left">
            <span className="hidden lg:block text-[22px] font-bold tracking-tight">RaveMeet</span>
            <Flame className="lg:hidden" size={26} />
          </button>

          {navItems.map((n) => (
            <button
              key={n.id}
              onClick={() => goTab(n.id)}
              className="relative w-full flex items-center gap-4 p-3 rounded-lg hover:bg-white/10 transition-colors"
            >
              {n.icon(activeTab === n.id)}
              <span className={`hidden lg:block text-base ${activeTab === n.id ? "font-bold" : ""}`}>{n.label}</span>
              {n.id === "inbox" && totalUnread > 0 && (
                <span className="absolute top-2 left-7 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff3040] text-white text-[11px] font-semibold flex items-center justify-center">
                  {totalUnread}
                </span>
              )}
            </button>
          ))}

          <button
            onClick={() => setCreateOpen(true)}
            className="w-full flex items-center gap-4 p-3 rounded-lg hover:bg-white/10 transition-colors"
          >
            <Plus size={26} strokeWidth={1.75} />
            <span className="hidden lg:block text-base">Create</span>
          </button>

          <button
            onClick={() => goTab("profile")}
            className="w-full flex items-center gap-4 p-3 rounded-lg hover:bg-white/10 transition-colors"
          >
            <RaverAvatar
              src={profile.photo_urls?.[0]}
              name={profile.display_name}
              size={26}
              className={activeTab === "profile" ? "ring-2 ring-white" : ""}
            />
            <span className={`hidden lg:block text-base ${activeTab === "profile" ? "font-bold" : ""}`}>Profile</span>
          </button>
        </div>

        <div className="space-y-1">
          <Link to="/" className="w-full flex items-center gap-4 p-3 rounded-lg hover:bg-white/10 transition-colors">
            <ArrowLeft size={24} strokeWidth={1.75} />
            <span className="hidden lg:block text-base">Otown Party</span>
          </Link>
          <button
            onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center gap-4 p-3 rounded-lg hover:bg-white/10 transition-colors"
          >
            <LogOut size={24} strokeWidth={1.75} />
            <span className="hidden lg:block text-base">Log out</span>
          </button>
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <main
        className={`flex-1 w-full min-w-0 pb-28 md:pb-10 md:pt-4 ${
          tab === "home" && !viewUserId ? "max-w-[470px]" : "max-w-[630px]"
        }`}
      >
        {/* Home top bar */}
        {tab === "home" && !viewUserId && (
          <div className="md:hidden sticky top-0 z-30 bg-black h-12 px-4 flex items-center justify-between">
            <button onClick={() => setCreateOpen(true)} aria-label="New post" className="p-1 -ml-1">
              <Plus size={28} strokeWidth={1.75} />
            </button>
            <span className="text-[22px] font-bold tracking-tight">RaveMeet</span>
            <span className="w-7" />
          </div>
        )}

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

        {viewUserId && (
          <RaverProfileView
            key={viewUserId}
            userId={viewUserId}
            currentUserId={myId}
            isSelf={false}
            added={addedIds.has(viewUserId) || !!matchFor(viewUserId)}
            onAdd={() => addRaver(viewUserId)}
            match={matchFor(viewUserId)}
            onMessage={(m) => {
              setViewUserId(null);
              openChat(m);
            }}
            onBack={() => setViewUserId(null)}
            onBlocked={reloadRavers}
          />
        )}

        {!viewUserId && tab === "inbox" && (
          <Inbox
            title={profile.display_name}
            matches={matches}
            loading={inboxLoading}
            currentUserId={myId}
            onOpen={openChat}
            suggestions={suggestions.slice(0, 6)}
            addedIds={addedIds}
            onAdd={addRaver}
            onOpenProfile={openProfile}
            onCompose={() => goTab("explore")}
          />
        )}

        {!viewUserId && tab === "profile" && (
          <RaverProfileView
            userId={myId}
            currentUserId={myId}
            isSelf
            selfProfile={myProfileData}
            added={false}
            onAdd={() => {}}
            onMessage={() => {}}
            connectionsCount={matches.length}
            onCreate={() => setCreateOpen(true)}
            onMenu={() => setMenuOpen(true)}
            onEdit={() => setShowForm(true)}
            onShare={handleShareProfile}
          />
        )}
      </main>

      {/* DESKTOP RIGHT RAIL: real members only */}
      <aside className="hidden xl:block w-[319px] pl-16 pt-10 pr-4 shrink-0">
        <div className="sticky top-10 space-y-5">
          <button onClick={() => goTab("profile")} className="flex items-center gap-3 w-full text-left">
            <RaverAvatar src={profile.photo_urls?.[0]} name={profile.display_name} size={44} />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{profile.display_name}</p>
              <p className="text-sm text-[#a8a8a8]">Your profile</p>
            </div>
          </button>

          {suggestions.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-[#a8a8a8]">Suggested for you</span>
                <button onClick={() => goTab("explore")} className="text-xs font-semibold hover:text-[#a8a8a8]">
                  See all
                </button>
              </div>
              {suggestions.slice(0, 5).map((r) => (
                <div key={r.user_id} className="flex items-center justify-between py-2">
                  <button onClick={() => openProfile(r.user_id)} className="flex items-center gap-3 min-w-0 text-left">
                    <RaverAvatar src={r.photo_urls?.[0]} name={r.display_name} size={44} />
                    <span className="text-sm font-semibold truncate">{r.display_name}</span>
                  </button>
                  <button
                    onClick={() => addRaver(r.user_id)}
                    className="text-xs font-semibold text-[#0095f6] hover:text-white"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-[#737373]">© 2026 RaveMeet · Otown Party</p>
        </div>
      </aside>

      {/* MOBILE FLOATING NAV */}
      <nav className="md:hidden fixed left-4 right-4 bottom-4 z-40 h-[62px] rounded-full bg-[#0c1014]/95 backdrop-blur-md border border-white/10 px-2 flex items-center justify-between">
        {navItems.map((n) => (
          <button
            key={n.id}
            onClick={() => goTab(n.id)}
            aria-label={n.label}
            className={`relative flex-1 mx-0.5 h-[50px] rounded-full flex items-center justify-center transition-colors ${
              activeTab === n.id ? "bg-[#3a3b3f] text-white" : "text-white"
            }`}
          >
            {n.icon(activeTab === n.id)}
            {n.id === "inbox" && totalUnread > 0 && (
              <span className="absolute top-1 right-5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff3040] text-white text-[11px] font-semibold flex items-center justify-center">
                {totalUnread}
              </span>
            )}
          </button>
        ))}
        <button
          onClick={() => goTab("profile")}
          aria-label="Profile"
          className={`flex-1 mx-0.5 h-[50px] rounded-full flex items-center justify-center transition-colors ${
            activeTab === "profile" ? "bg-[#3a3b3f]" : ""
          }`}
        >
          <RaverAvatar
            src={profile.photo_urls?.[0]}
            name={profile.display_name}
            size={28}
            className={activeTab === "profile" ? "ring-2 ring-white" : ""}
          />
        </button>
      </nav>

      {/* PROFILE MENU */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end md:items-center justify-center" onClick={() => setMenuOpen(false)}>
          <div
            className="w-full md:w-80 bg-[#262626] rounded-t-2xl md:rounded-xl overflow-hidden divide-y divide-[#363636]"
            onClick={(e) => e.stopPropagation()}
          >
            <Link to="/" className="block text-center py-3.5 text-sm">
              Back to Otown Party
            </Link>
            <button
              onClick={() => supabase.auth.signOut()}
              className="block w-full text-center py-3.5 text-sm text-[#ff3040] font-semibold"
            >
              Log out
            </button>
            <button onClick={() => setMenuOpen(false)} className="block w-full text-center py-3.5 text-sm">
              Cancel
            </button>
          </div>
        </div>
      )}

      {openMatch && (
        <ChatPanel
          match={openMatch}
          currentUserId={myId}
          minimized={chatMinimized}
          onMinimize={() => setChatMinimized(true)}
          onMaximize={() => setChatMinimized(false)}
          onClose={() => setOpenMatch(null)}
          onUnmatch={() => {
            setOpenMatch(null);
            reload();
          }}
          onRead={() => markRead(openMatch.id)}
        />
      )}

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
