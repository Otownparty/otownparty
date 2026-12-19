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
import SwipeDeck from "@/components/partner/SwipeDeck";
import Inbox from "@/components/partner/Inbox";
import ChatPanel from "@/components/partner/ChatPanel";
import NewMatchPopup from "@/components/partner/NewMatchPopup";
import { RaverSocialFeed } from "@/components/partner/RaverSocialFeed";
import { RaverEditionPassport } from "@/components/partner/RaverEditionPassport";
import { usePartnerInbox, type InboxMatch } from "@/hooks/usePartnerInbox";
import { 
  Loader2, 
  Upload, 
  X, 
  Heart, 
  MessageSquare, 
  Flame, 
  ArrowLeft, 
  Grid, 
  Sparkles,
  Share2,
  LogOut,
  ShieldCheck,
  CheckCircle2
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

const SUGGESTED_RAVERS = [
  {
    name: "DJ Skales",
    role: "Resident DJ",
    avatar: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=150&auto=format&fit=crop&q=80",
    mutual: "Edition 20.0 DJ",
  },
  {
    name: "Tobi_Vibes",
    role: "Heavy Stepper",
    avatar: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80",
    mutual: "4 mutual connections",
  },
  {
    name: "Kemi_Raves",
    role: "Rave Explorer",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    mutual: "Port Harcourt Ravers",
  },
];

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

  const [tab, setTab] = useState<"feed" | "explore" | "swipe" | "inbox" | "profile">("feed");
  const [profileSubTab, setProfileSubTab] = useState<"posts" | "passport">("passport");
  const [openMatch, setOpenMatch] = useState<InboxMatch | null>(null);
  const [chatMinimized, setChatMinimized] = useState(false);

  const { matches, loading: inboxLoading, totalUnread, markRead, newMatch, clearNewMatch, reload } =
    usePartnerInbox(session?.user?.id, chatMinimized ? null : openMatch?.id ?? null);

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
      toast.success("Welcome to Find A Raver!");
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
        title: "Find A Raver - Otown Party",
        text: `Vibe with me on Find A Raver!`,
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
            FIND A RAVER 👥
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
                <h1 className="font-display font-bold text-2xl text-foreground">Welcome to Find A Raver</h1>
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
                  You must be 18 or older to use Find A Raver. Be respectful, meet in public spots, tell your squad where you're going, and keep the rave energy safe and positive.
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
          © 2026 Otown Party · Find A Raver Community
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000] text-foreground flex flex-col md:flex-row justify-center">
      {/* DESKTOP LEFT SIDEBAR */}
      <aside className="hidden md:flex flex-col justify-between w-64 lg:w-72 h-screen sticky top-0 border-r border-white/10 p-5 bg-[#000000]/95 z-30">
        <div className="space-y-8">
          <Link to="/" className="block px-2 group">
            <span className="font-display font-black text-xl lg:text-2xl text-gradient-brand tracking-wider">
              FIND A RAVER
            </span>
            <span className="block text-[10px] uppercase font-bold tracking-[0.25em] text-muted-foreground group-hover:text-primary transition-colors">
              Otown Community
            </span>
          </Link>

          <nav className="space-y-1.5">
            <button
              onClick={() => setTab("feed")}
              className={`w-full flex items-center gap-4 px-3.5 py-3 rounded-xl font-medium text-sm transition-all ${
                tab === "feed"
                  ? "bg-primary/15 text-primary font-bold border border-primary/20"
                  : "text-foreground/80 hover:bg-white/5 hover:text-foreground"
              }`}
            >
              <Flame size={20} className={tab === "feed" ? "text-primary" : ""} />
              <span>Feed</span>
            </button>

            <button
              onClick={() => setTab("swipe")}
              className={`w-full flex items-center gap-4 px-3.5 py-3 rounded-xl font-medium text-sm transition-all ${
                tab === "swipe"
                  ? "bg-primary/15 text-primary font-bold border border-primary/20"
                  : "text-foreground/80 hover:bg-white/5 hover:text-foreground"
              }`}
            >
              <Heart size={20} className={tab === "swipe" ? "text-primary fill-primary" : ""} />
              <span>Connect & Swipe</span>
            </button>

            <button
              onClick={() => setTab("inbox")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-medium text-sm transition-all ${
                tab === "inbox"
                  ? "bg-primary/15 text-primary font-bold border border-primary/20"
                  : "text-foreground/80 hover:bg-white/5 hover:text-foreground"
              }`}
            >
              <div className="flex items-center gap-4">
                <MessageSquare size={20} className={tab === "inbox" ? "text-primary" : ""} />
                <span>Messages</span>
              </div>
              {totalUnread > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  {totalUnread}
                </span>
              )}
            </button>

            <button
              onClick={() => setTab("profile")}
              className={`w-full flex items-center gap-4 px-3.5 py-3 rounded-xl font-medium text-sm transition-all ${
                tab === "profile"
                  ? "bg-primary/15 text-primary font-bold border border-primary/20"
                  : "text-foreground/80 hover:bg-white/5 hover:text-foreground"
              }`}
            >
              <div className="w-5 h-5 rounded-full overflow-hidden border border-white/30">
                <img
                  src={profile.photo_urls[0] || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"}
                  alt={profile.display_name}
                  className="w-full h-full object-cover"
                />
              </div>
              <span>My Profile</span>
            </button>
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/10">
          <Link
            to="/"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-primary hover:bg-white/5 transition-all"
          >
            <ArrowLeft size={16} />
            <span>Return to Otown Party</span>
          </Link>

          <button
            onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* MOBILE TOP BAR */}
      <header className="md:hidden sticky top-0 z-40 bg-[#000000]/95 border-b border-white/10 px-4 h-14 flex items-center justify-between backdrop-blur-md">
        <Link to="/" className="font-display font-black text-lg text-gradient-brand tracking-wider">
          FIND A RAVER
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setTab("inbox")}
            className="relative p-1.5 text-foreground hover:text-primary"
          >
            <MessageSquare size={20} />
            {totalUnread > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {totalUnread}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* CENTER MAIN FEED */}
      <main className="flex-1 max-w-[620px] px-3 sm:px-4 py-4 md:py-8 overflow-y-auto">
        {tab === "feed" && (
          <RaverSocialFeed
            currentUserId={session.user.id}
            currentUserProfile={{
              display_name: profile.display_name,
              photo_urls: profile.photo_urls || [],
            }}
          />
        )}

        {tab === "swipe" && (
          <div className="space-y-4 animate-fade-up">
            <div className="text-center mb-4">
              <h2 className="font-display font-bold text-xl text-foreground">Connect with Ravers</h2>
              <p className="text-xs text-muted-foreground">
                Swipe right to connect. When you both match, you can chat anytime!
              </p>
            </div>
            <SwipeDeck currentUserId={session.user.id} />
          </div>
        )}

        {tab === "inbox" && (
          <div className="space-y-4 animate-fade-up">
            <Inbox
              matches={matches}
              loading={inboxLoading}
              currentUserId={session.user.id}
              onOpen={openChat}
              onDiscover={() => setTab("swipe")}
            />
          </div>
        )}

        {tab === "profile" && (
          <div className="space-y-6 animate-fade-up">
            <div className="bg-[#101010] border border-white/10 rounded-2xl p-6 space-y-5">
              <div className="flex items-center gap-5 sm:gap-8">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-[2.5px] bg-gradient-to-tr from-[#f5a623] via-[#e8728a] to-[#7fb8e8] flex-shrink-0">
                  <img
                    src={profile.photo_urls[0] || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"}
                    alt={profile.display_name}
                    className="w-full h-full rounded-full object-cover border-2 border-background"
                  />
                </div>

                <div className="flex-1">
                  <div className="flex justify-around text-center py-1">
                    <div>
                      <div className="text-base sm:text-lg font-bold font-display text-foreground">
                        {profile.photo_urls?.length || 1}
                      </div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Posts</div>
                    </div>
                    <div>
                      <div className="text-base sm:text-lg font-bold font-display text-foreground">
                        {matches.length}
                      </div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Ravers</div>
                    </div>
                    <div>
                      <div className="text-base sm:text-lg font-bold font-display text-primary">
                        {profile.verified_editions_count || 0}
                      </div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Editions</div>
                    </div>
                  </div>

                  <div className="flex gap-2 mt-3">
                    <Button
                      size="sm"
                      onClick={() => setShowForm(true)}
                      className="flex-1 bg-white/10 hover:bg-white/20 text-foreground text-xs h-8 font-semibold rounded-lg"
                    >
                      Edit Profile
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleShareProfile}
                      className="px-3 bg-white/10 hover:bg-white/20 text-foreground text-xs h-8 font-semibold rounded-lg"
                    >
                      <Share2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-bold text-base text-foreground">
                    {profile.display_name}, {profile.age}
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 font-semibold">
                    {profile.gender}
                  </span>
                </div>
                <p className="text-xs text-foreground/80 leading-relaxed">{profile.bio}</p>
                <p className="text-[11px] text-muted-foreground">
                  Vibing for: <span className="text-foreground">{profile.looking_for.join(", ")}</span>
                </p>
              </div>
            </div>

            <div className="flex border-b border-white/10">
              <button
                onClick={() => setProfileSubTab("passport")}
                className={`flex-1 py-3 text-xs font-bold font-display tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all ${
                  profileSubTab === "passport"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sparkles size={14} /> Edition Passport & Badges
              </button>
              <button
                onClick={() => setProfileSubTab("posts")}
                className={`flex-1 py-3 text-xs font-bold font-display tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all ${
                  profileSubTab === "posts"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Grid size={14} /> My Photos ({profile.photo_urls?.length || 0})
              </button>
            </div>

            {profileSubTab === "passport" ? (
              <RaverEditionPassport
                displayName={profile.display_name}
                count={profile.verified_editions_count || 0}
              />
            ) : (
              <div className="grid grid-cols-3 gap-1 rounded-xl overflow-hidden">
                {profile.photo_urls?.map((url, i) => (
                  <div key={i} className="aspect-square bg-[#181818] overflow-hidden">
                    <img src={url} alt="Profile photo" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* DESKTOP RIGHT SIDEBAR */}
      <aside className="hidden xl:block w-72 h-screen sticky top-0 p-6 space-y-6 border-l border-white/10 bg-[#000000]/95 text-xs">
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#121212] border border-white/5">
          <img
            src={profile.photo_urls[0] || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"}
            alt={profile.display_name}
            className="w-10 h-10 rounded-full object-cover border border-primary"
          />
          <div className="flex-1 min-w-0">
            <p className="font-bold text-foreground truncate">{profile.display_name}</p>
            <p className="text-[10px] text-primary truncate">Raver Member</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-muted-foreground font-semibold text-[11px]">
            <span>Suggested for you</span>
            <button onClick={() => setTab("swipe")} className="hover:text-foreground text-[10px]">
              See All
            </button>
          </div>

          <div className="space-y-2.5">
            {SUGGESTED_RAVERS.map((raver, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img src={raver.avatar} alt={raver.name} className="w-8 h-8 rounded-full object-cover" />
                  <div>
                    <p className="font-bold text-foreground">{raver.name}</p>
                    <p className="text-[10px] text-muted-foreground">{raver.mutual}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => setTab("swipe")}
                  className="h-7 text-[10px] px-2.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 font-semibold"
                >
                  Connect
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#121212] border border-white/5 space-y-1.5 text-muted-foreground">
          <div className="flex items-center gap-1.5 text-foreground font-semibold">
            <CheckCircle2 size={14} className="text-primary" /> Safe Raving Reminder
          </div>
          <p className="text-[11px] leading-relaxed">
            All conversations are now permanent! Stay in touch with your squad across editions.
          </p>
        </div>
      </aside>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-[#000000]/95 border-t border-white/10 px-4 flex items-center justify-around z-40 backdrop-blur-md">
        <button
          onClick={() => setTab("feed")}
          className={`p-2 transition-colors ${tab === "feed" ? "text-primary" : "text-muted-foreground"}`}
        >
          <Flame size={22} />
        </button>

        <button
          onClick={() => setTab("swipe")}
          className={`p-2 transition-colors ${tab === "swipe" ? "text-primary" : "text-muted-foreground"}`}
        >
          <Heart size={22} className={tab === "swipe" ? "fill-primary" : ""} />
        </button>

        <button
          onClick={() => setTab("inbox")}
          className={`p-2 relative transition-colors ${tab === "inbox" ? "text-primary" : "text-muted-foreground"}`}
        >
          <MessageSquare size={22} />
          {totalUnread > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
              {totalUnread}
            </span>
          )}
        </button>

        <button
          onClick={() => setTab("profile")}
          className={`p-1.5 rounded-full transition-all ${
            tab === "profile" ? "ring-2 ring-primary" : "opacity-70"
          }`}
        >
          <div className="w-6 h-6 rounded-full overflow-hidden">
            <img
              src={profile.photo_urls[0] || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"}
              alt={profile.display_name}
              className="w-full h-full object-cover"
            />
          </div>
        </button>
      </nav>

      {openMatch && session && (
        <ChatPanel
          match={openMatch}
          currentUserId={session.user.id}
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

      {newMatch && session && !openMatch && (
        <NewMatchPopup
          match={newMatch}
          onSayHi={() => openChat(newMatch)}
          onKeepSwiping={() => clearNewMatch()}
        />
      )}
    </div>
  );
};

export default Partner;
