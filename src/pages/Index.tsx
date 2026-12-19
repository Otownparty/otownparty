import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import IntroSplash from "@/components/IntroSplash";
import CountdownTimer from "@/components/CountdownTimer";
import ScrollReveal from "@/components/ScrollReveal";
import { ShopComingSoonModal } from "@/components/ShopComingSoonModal";
import { Calendar, MapPin, Sparkles, Music, Users, Shield, Award, Flame, ShoppingBag } from "lucide-react";
import { useEventEdition } from "@/hooks/useEventEdition";
import { supabase } from "@/integrations/supabase/client";

interface EditionRow {
  id: string;
  edition_number: number;
  theme_title: string;
  event_date: string;
  flyer_url: string | null;
  venue: string | null;
}

const highlights = [
  { icon: Music, title: "Curated Soundscapes", desc: "Afrobeats, Amapiano, Afro-House & Highlife curated by Africa's finest DJs." },
  { icon: Flame, title: "Unmatched Energy", desc: "Laser shows, immersive visual art, and high-octane crowd euphoria." },
  { icon: Users, title: "Find A Raver", desc: "Connect with like-minded party lovers before you even hit the dance floor." },
  { icon: Shield, title: "Safe & Vibrant", desc: "Top-tier security, verified crowd, and pure positive vibrations only." },
];

const Index = () => {
  const { event } = useEventEdition();
  const [editions, setEditions] = useState<EditionRow[]>([]);
  const [shopOpen, setShopOpen] = useState(false);

  useEffect(() => {
    supabase
      .from("event_editions")
      .select("id, edition_number, theme_title, event_date, flyer_url, venue")
      .eq("status", "published")
      .order("edition_number", { ascending: true })
      .then(({ data }) => {
        if (data) setEditions(data);
      });
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <IntroSplash />
      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="relative min-h-screen flex items-center justify-center px-4 pt-20">
          <div className="absolute inset-0 bg-radial-gradient pointer-events-none" />
          <div className="container mx-auto max-w-4xl text-center relative z-10 animate-fade-up">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20 mb-6">
              <Sparkles size={12} /> The Biggest African Urban Rave
            </span>
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-display font-extrabold tracking-tight mb-4">
              MUSIC. GAMES. DANCE. DRINK. <span className="text-gradient-brand">CONNECT.</span>
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-4">
              Otown Party {event.num}.0 · {event.title} · {event.date}
            </p>
            <div className="w-full flex flex-col items-center gap-4 py-4">
              <CountdownTimer />
              <div className="flex flex-wrap gap-4 justify-center text-xs sm:text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5"><Calendar size={14} className="text-primary" /> {event.date} · {event.time}</span>
                <span className="flex items-center gap-1.5"><MapPin size={14} className="text-primary" /> {event.venue}</span>
              </div>
            </div>

            {/* Hero CTAs: Get Tickets, Find A Raver, and Shop */}
            <div className="flex flex-col sm:flex-row gap-3.5 justify-center pt-2 items-center">
              <Link
                to="/tickets"
                className="w-full sm:w-auto px-8 py-3.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:brightness-110 transition-all text-center shadow-lg shadow-primary/20"
              >
                Get Tickets Now 🎫
              </Link>
              <Link
                to="/partner"
                className="w-full sm:w-auto px-8 py-3.5 rounded-lg border border-foreground/30 text-foreground font-semibold text-sm hover:border-primary hover:text-primary transition-all text-center"
              >
                Find A Raver👥
              </Link>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="w-full sm:w-auto px-7 py-3.5 rounded-lg border border-white/15 bg-card/60 backdrop-blur-md text-foreground font-semibold text-sm hover:border-primary/80 hover:text-primary transition-all flex items-center justify-center gap-2 group"
              >
                <ShoppingBag size={16} className="text-primary group-hover:scale-110 transition-transform" />
                <span>Shop</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/30">
                  Soon
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* The Movement */}
        <section className="py-24 px-4">
          <div className="container mx-auto max-w-6xl">
            <ScrollReveal>
              <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-2">The Movement</p>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-foreground mb-4">Africa's Premier Rave Experience</h2>
              <p className="text-muted-foreground max-w-2xl mb-12 leading-relaxed">
                What started as a bold vision has grown into {editions.length} iconic editions — each one more electrifying than the last. Otown Party is more than an event. It's a movement.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlights.map((item, i) => (
                <ScrollReveal key={item.title} delay={i * 100}>
                  <div className="p-6 rounded-xl border border-border bg-card/50 backdrop-blur-sm hover:border-primary/40 transition-all group">
                    <item.icon className="w-10 h-10 text-primary mb-4 group-hover:scale-110 transition-transform" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Editions Timeline */}
        <section className="py-24 px-4 bg-secondary/30">
          <div className="container mx-auto max-w-6xl">
            <ScrollReveal>
              <div className="text-center mb-16">
                <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-2">Our Legacy</p>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-foreground">Every Beat Tells A Story</h2>
              </div>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {editions.map((ed, i) => (
                <ScrollReveal key={ed.id} delay={i * 80}>
                  <div className="group relative rounded-xl overflow-hidden border border-border bg-card/40 aspect-[4/5] flex flex-col justify-end p-6 hover:border-primary/50 transition-all">
                    {ed.flyer_url ? (
                      <img
                        src={ed.flyer_url}
                        alt={`Otown Party ${ed.edition_number}.0`}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
                    <div className="relative z-10">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        Edition {ed.edition_number}.0
                      </span>
                      <h3 className="text-xl font-display font-bold text-foreground mt-1">
                        {ed.theme_title}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        {ed.event_date} {ed.venue ? `· ${ed.venue}` : ""}
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-24 px-4 text-center">
          <div className="container mx-auto max-w-3xl">
            <ScrollReveal>
              <h2 className="text-3xl sm:text-5xl font-display font-bold text-foreground mb-6">
                Ready to Experience the Rave?
              </h2>
              <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
                Secure your pass to the next edition. Don't hear about it — be there when the bass drops.
              </p>
              <Link
                to="/tickets"
                className="inline-flex px-10 py-4 rounded-lg bg-primary text-primary-foreground font-semibold text-base hover:brightness-110 transition-all shadow-lg shadow-primary/25"
              >
                Get Tickets Now 🎫
              </Link>
            </ScrollReveal>
          </div>
        </section>
      </main>

      <Footer />
      <ShopComingSoonModal open={shopOpen} onOpenChange={setShopOpen} />
    </div>
  );
};

export default Index;
