import { useState } from "react";
import {
  Activity,
  BriefcaseBusiness,
  LayoutDashboard,
  Menu,
  Search,
  Star,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import GlobalSearch from "./GlobalSearch";

const Name = ({
  onWatchlist,
  watchlistActive = false,
  portfolioActive = false,
  analyticsActive = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const handleSearch = () => {
    setSearchOpen(true);
    setMenuOpen(false);
  };
  const handleWatchlist = () => {
    setMenuOpen(false);
    if (onWatchlist) onWatchlist();
    else window.location.assign("/watchlist");
  };
  const handlePortfolio = () => window.location.assign("/portfolio");
  const handleAnalytics = () => window.location.assign("/analytics");

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-300 items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            className="flex items-center gap-3 text-foreground"
            aria-label="CryptoEarth home"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-white shadow-lg shadow-accent/20">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-6 w-6"
              >
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M3.7 12h16.6M12 3a14.5 14.5 0 0 1 0 18M12 3a14.5 14.5 0 0 0 0 18"
                  stroke="currentColor"
                  strokeOpacity=".55"
                  strokeWidth="1.2"
                />
                <path
                  d="m7.5 15.5 3-3 2.2 1.8 4.3-5.1m0 0v3m0-3h-3"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.8"
                />
              </svg>
            </span>
            <span className="text-lg font-semibold tracking-tight">
              CryptoEarth
            </span>
          </a>

          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Primary navigation"
          >
            <a
              href="/#markets"
              className="flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-sm font-medium text-accent"
            >
              <LayoutDashboard size={16} /> Markets
            </a>
            <button
              type="button"
              onClick={handleWatchlist}
              aria-current={watchlistActive ? "page" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-card ${watchlistActive ? "bg-accent/10 text-accent" : "text-muted hover:text-foreground"}`}
            >
              <Star size={16} /> Watchlist
            </button>
            <button
              type="button"
              onClick={handlePortfolio}
              aria-current={portfolioActive ? "page" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-card ${portfolioActive ? "bg-accent/10 text-accent" : "text-muted hover:text-foreground"}`}
            >
              <BriefcaseBusiness size={16} /> Portfolio
            </button>
            <button
              type="button"
              onClick={handleAnalytics}
              aria-current={analyticsActive ? "page" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-card ${analyticsActive ? "bg-accent/10 text-accent" : "text-muted hover:text-foreground"}`}
            >
              <Activity size={16} /> Analytics
            </button>
            <button
              type="button"
              onClick={handleSearch}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-card hover:text-foreground"
            >
              <Search size={16} /> Search
            </button>
          </nav>

          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-foreground md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.nav
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -4 }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.16,
                ease: "easeOut",
              }}
              className="border-t border-line px-4 py-3 md:hidden"
              aria-label="Mobile navigation"
            >
              <div className="mx-auto grid max-w-300 grid-cols-3 gap-2 sm:grid-cols-5">
                <a
                  href="/#markets"
                  className="flex flex-col items-center gap-1 rounded-lg bg-accent/10 px-2 py-3 text-xs font-medium text-accent"
                >
                  <LayoutDashboard size={18} /> Markets
                </a>
                <button
                  type="button"
                  onClick={handleWatchlist}
                  aria-current={watchlistActive ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 rounded-lg px-2 py-3 text-xs font-medium ${watchlistActive ? "bg-accent/10 text-accent" : "text-muted"}`}
                >
                  <Star size={18} /> Watchlist
                </button>
                <button
                  type="button"
                  onClick={handlePortfolio}
                  aria-current={portfolioActive ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 rounded-lg px-2 py-3 text-xs font-medium ${portfolioActive ? "bg-accent/10 text-accent" : "text-muted"}`}
                >
                  <BriefcaseBusiness size={18} /> Portfolio
                </button>
                <button
                  type="button"
                  onClick={handleAnalytics}
                  aria-current={analyticsActive ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 rounded-lg px-2 py-3 text-xs font-medium ${analyticsActive ? "bg-accent/10 text-accent" : "text-muted"}`}
                >
                  <Activity size={18} /> Analytics
                </button>
                <button
                  type="button"
                  onClick={handleSearch}
                  className="flex flex-col items-center gap-1 rounded-lg px-2 py-3 text-xs font-medium text-muted"
                >
                  <Search size={18} /> Search
                </button>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

export default Name;
