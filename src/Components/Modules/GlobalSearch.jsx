import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import toast from "react-hot-toast";
import { searchCoins } from "../../Services/API";

const GlobalSearch = ({ open, onClose, onSelect }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    const searchTerm = query.trim();
    setResults([]);
    setError("");

    if (!open || searchTerm.length < 2) {
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    const timeoutId = window.setTimeout(() => {
      searchCoins(searchTerm, controller.signal)
        .then((data) => setResults((data.coins || []).slice(0, 8)))
        .catch((requestError) => {
          if (requestError.name !== "AbortError") {
            setError(requestError.message);
            toast.error("Coin search could not be completed.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 350);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [open, query]);

  const clearSearch = () => {
    setQuery("");
    inputRef.current?.focus();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
          className="fixed inset-0 z-60 bg-canvas/75 px-4 pt-20 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            initial={
              shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.99 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: shouldReduceMotion ? 0 : 5, scale: 1 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.18,
              ease: "easeOut",
            }}
            className="mx-auto max-w-xl overflow-hidden rounded-2xl border border-line bg-card shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={
              onSelect ? "Choose a cryptocurrency" : "Search cryptocurrencies"
            }
          >
            <div className="mx-3 mt-3 flex items-center gap-3 rounded-xl border border-line bg-canvas px-3 transition-colors focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/20">
              <Search size={18} className="shrink-0 text-muted" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by coin name or symbol"
                className="modal-search-input h-12 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
                aria-label="Search by coin name or symbol"
                aria-busy={loading}
              />
              {loading && (
                <LoaderCircle size={18} className="animate-spin text-muted" />
              )}
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="grid h-8 w-8 place-items-center rounded-lg text-foreground hover:bg-line/50"
                  aria-label="Clear search"
                >
                  <X size={17} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:text-foreground"
                aria-label="Close search"
              >
                Esc
              </button>
            </div>

            <div
              className="max-h-[min(60vh,440px)] overflow-y-auto p-2"
              aria-live="polite"
            >
              {query.trim().length < 2 ? (
                <p className="px-3 py-8 text-center text-sm text-muted">
                  Type at least 2 characters to search.
                </p>
              ) : loading ? (
                <div className="space-y-2 p-2">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-12 animate-pulse rounded-lg bg-line/50"
                    />
                  ))}
                </div>
              ) : error ? (
                <p className="px-3 py-8 text-center text-sm text-negative">
                  {error}
                </p>
              ) : results.length ? (
                results.map((coin) => (
                  <a
                    key={coin.id}
                    href={`/coin/${encodeURIComponent(coin.id)}`}
                    onClick={(event) => {
                      if (onSelect) {
                        event.preventDefault();
                        onSelect(coin);
                      }
                      onClose();
                    }}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-line/40"
                  >
                    {coin.thumb ? (
                      <img
                        src={coin.thumb}
                        alt=""
                        className="coin-logo h-8 w-8 rounded-full"
                      />
                    ) : (
                      <span
                        className="h-8 w-8 rounded-full bg-line"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {coin.name}
                      </span>
                      <span className="block text-xs uppercase text-muted">
                        {coin.symbol}
                      </span>
                    </span>
                    {coin.market_cap_rank && (
                      <span className="text-xs text-muted">
                        #{coin.market_cap_rank}
                      </span>
                    )}
                  </a>
                ))
              ) : (
                <p className="px-3 py-8 text-center text-sm text-muted">
                  No coins match “{query.trim()}”.
                </p>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GlobalSearch;
