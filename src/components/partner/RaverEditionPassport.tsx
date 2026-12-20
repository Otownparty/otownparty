import { Award, Flame, Info, Sparkles } from "lucide-react";

interface RaverEditionPassportProps {
  displayName?: string;
  count?: number;
  verifiedEditionsCount?: number;
}

export const RaverEditionPassport = ({
  displayName = "Raver",
  count,
  verifiedEditionsCount,
}: RaverEditionPassportProps) => {
  const visits = count ?? verifiedEditionsCount ?? 0;

  const getBadge = (v: number) => {
    if (v >= 5) return { name: "Otown Legend", color: "from-amber-400 to-yellow-600", desc: "True rave royalty" };
    if (v >= 3) return { name: "Heavy Stepper", color: "from-pink-500 to-rose-600", desc: "Core party veteran" };
    if (v >= 1) return { name: "Rave Explorer", color: "from-sky-400 to-blue-600", desc: "Official party member" };
    return { name: "Rave Rookie", color: "from-zinc-500 to-zinc-700", desc: "Ready for the next rave" };
  };

  const badge = getBadge(visits);

  return (
    <div className="bg-[#121212] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            Raver Passport & Loyalty
          </p>
          <h4 className="text-lg font-display font-bold text-foreground flex items-center gap-2">
            {displayName}'s Journey <Sparkles size={16} className="text-primary" />
          </h4>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-bold text-white bg-gradient-to-r ${badge.color}`}>
          {badge.name}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card/70 border border-white/5 rounded-xl p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <Flame size={20} />
          </div>
          <div>
            <div className="text-2xl font-bold font-display text-primary">{visits}</div>
            <div className="text-[11px] text-muted-foreground">Editions Verified</div>
          </div>
        </div>

        <div className="bg-card/70 border border-white/5 rounded-xl p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
            <Award size={20} />
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">{badge.name}</div>
            <div className="text-[11px] text-muted-foreground">{badge.desc}</div>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3.5 flex items-start gap-2.5 text-xs text-amber-200/90 leading-relaxed">
        <Info size={16} className="text-primary shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-primary">Official Count Notice:</span> Due to entrance gate sales and third-party ticket bookings at past editions, all attendees' official loyalty counts start afresh from the <strong>next edition</strong>. Check in with your ticket QR at the gate to level up your passport!
        </div>
      </div>
    </div>
  );
};

export default RaverEditionPassport;
