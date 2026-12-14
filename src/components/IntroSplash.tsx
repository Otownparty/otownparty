import { useCallback, useEffect, useRef, useState } from "react";
import { SkipForward, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import introVideo from "@/assets/otown-intro.mp4.asset.json";

const IntroSplash = ({ onDone }: { onDone: () => void }) => {
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const finish = useCallback(() => {
    if (exitTimer.current !== null) return;
    setExiting(true);
    exitTimer.current = setTimeout(() => doneRef.current(), 600);
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimer.current !== null) clearTimeout(exitTimer.current);
    };
  }, []);

  const toggleSound = async () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    video.volume = 1;
    setMuted(video.muted);
    try {
      await video.play();
    } catch {
      video.muted = true;
      setMuted(true);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] overflow-hidden bg-background transition-opacity duration-[600ms] motion-reduce:transition-none ${exiting ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <video
        ref={videoRef}
        src={introVideo.url}
        autoPlay
        muted={muted}
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
        onVolumeChange={() => setMuted(videoRef.current?.muted ?? true)}
        aria-label="Otown Party intro video"
        className="absolute inset-0 h-full w-full object-contain"
      />
      {!exiting && (
        <div className="absolute inset-x-0 bottom-8 z-20 flex justify-center gap-3 px-4 pb-[env(safe-area-inset-bottom)] sm:bottom-10">
          <Button
            variant="outline"
            onClick={toggleSound}
            aria-label={muted ? "Tap to enable sound" : "Mute intro"}
            className="border-foreground/20 bg-background/80 text-foreground backdrop-blur-md hover:border-gold hover:bg-background hover:text-gold"
          >
            {muted ? <VolumeX /> : <Volume2 />}
            {muted ? "Tap for sound" : "Mute"}
          </Button>
          <Button
            variant="outline"
            onClick={finish}
            aria-label="Skip intro"
            className="border-foreground/20 bg-background/80 text-foreground backdrop-blur-md hover:border-gold hover:bg-background hover:text-gold"
          >
            <SkipForward />
            Skip intro
          </Button>
        </div>
      )}
    </div>
  );
};

export const shouldShowIntro = () => true;

export default IntroSplash;
