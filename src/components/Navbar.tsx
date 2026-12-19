import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, ShoppingBag } from "lucide-react";
import logo from "@/assets/logo-trans.png";
import { ShopComingSoonModal } from "@/components/ShopComingSoonModal";

const navLinks = [
  { label: "Home", path: "/" },
  { label: "Events", path: "/events" },
  { label: "About", path: "/about" },
  { label: "Gallery", path: "/gallery" },
  { label: "Find A Raver👥", path: "/partner" },
  { label: "Tickets", path: "/tickets" },
];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setMobileOpen(false), [location]);

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-background/80 backdrop-blur-xl border-b border-border"
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto flex items-center justify-between py-4 px-4 lg:px-8">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="Otown Party logo" className="h-14 w-auto" />
          </Link>

          {/* Desktop */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`text-sm font-medium tracking-wide transition-colors hover:text-primary ${
                  location.pathname === link.path
                    ? "text-primary"
                    : "text-foreground/70"
                }`}
              >
                {link.label}
              </Link>
            ))}

            {/* Shop Button */}
            <button
              onClick={() => setShopOpen(true)}
              className="text-sm font-medium tracking-wide text-foreground/70 hover:text-primary flex items-center gap-1.5 transition-colors"
            >
              <ShoppingBag size={15} /> Shop
              <span className="text-[10px] bg-primary/20 text-primary border border-primary/30 px-1.5 py-0.2 rounded-full font-bold">
                Soon
              </span>
            </button>
          </div>

          <Link
            to="/tickets"
            className="hidden md:inline-flex items-center px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:brightness-110 transition"
          >
            Get Tickets
          </Link>

          {/* Mobile toggle */}
          <button
            className="md:hidden text-foreground"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden bg-background/95 backdrop-blur-xl border-t border-border px-4 pb-6 pt-2 space-y-4">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`block text-base font-medium py-1 ${
                  location.pathname === link.path
                    ? "text-primary"
                    : "text-foreground/70"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <button
              onClick={() => {
                setMobileOpen(false);
                setShopOpen(true);
              }}
              className="w-full text-left text-base font-medium py-1 text-foreground/70 flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag size={18} /> Shop
              </span>
              <span className="text-xs bg-primary/20 text-primary border border-primary/30 px-2 py-0.5 rounded-full font-bold">
                Soon
              </span>
            </button>
            <Link
              to="/tickets"
              className="block text-center w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm"
            >
              Get Tickets
            </Link>
          </div>
        )}
      </nav>

      <ShopComingSoonModal open={shopOpen} onOpenChange={setShopOpen} />
    </>
  );
};

export default Navbar;
