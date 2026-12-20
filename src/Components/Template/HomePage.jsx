import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import toast from "react-hot-toast";

import {
  getGlobal,
  getMarkets,
  getMarketsByIds,
  getTrending,
} from "../../Services/API";
import Header from "../Modules/Header";
import Footer from "../Modules/Footer";
import PageMotion from "../Modules/Motion";

const FAVORITES_STORAGE_KEY = "CryptoEarth-favorites";

const compactNumber = (value, currency = "USD") => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
};

const priceNumber = (value, currency = "USD") => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value < 1 ? 4 : 2,
  }).format(value);
};

const getPaginationItems = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 4) return [1, 2, 3, 4, 5, "end-gap", totalPages];
  if (currentPage >= totalPages - 3) {
    return [
      1,
      "start-gap",
      ...Array.from({ length: 5 }, (_, index) => totalPages - 4 + index),
    ];
  }
  return [
    1,
    "start-gap",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "end-gap",
    totalPages,
  ];
};

const MiniSparkline = ({ points = [], positive }) => {
  const values = Array.isArray(points) ? points.filter(Number.isFinite) : [];
  if (!values.length) return <span className="text-xs text-muted">—</span>;
  const step = Math.max(1, Math.ceil(values.length / 48));
  const sampled = values.filter((_, index) => index % step === 0);
  if (sampled[sampled.length - 1] !== values[values.length - 1])
    sampled.push(values[values.length - 1]);
  const min = Math.min(...sampled);
  const range = Math.max(...sampled) - min || 1;
  const coordinates = sampled
    .map(
      (value, index) =>
        `${(index / Math.max(1, sampled.length - 1)) * 80},${28 - ((value - min) / range) * 24}`,
    )
    .join(" ");
  return (
    <svg className="h-8 w-20" viewBox="0 0 80 32" aria-hidden="true">
      <polyline
        fill="none"
        points={coordinates}
        stroke={positive ? "#22C55E" : "#EF4444"}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse rounded-lg bg-line/60 ${className}`} />
);

const HighlightList = ({
  title,
  items,
  icon: Icon,
  positive,
  loading,
  shouldReduceMotion,
}) => (
  <motion.section
    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
    transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
    className="min-w-0 rounded-2xl border border-line bg-card p-4"
  >
    <div className="mb-4 flex items-center gap-2">
      <span
        className={`grid h-8 w-8 place-items-center rounded-lg ${positive ? "bg-positive/10 text-positive" : "bg-negative/10 text-negative"}`}
      >
        <Icon size={17} />
      </span>
      <h2 className="font-semibold text-foreground">{title}</h2>
    </div>
    <div className="space-y-1">
      {loading ? (
        [1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-12 w-full" />
        ))
      ) : items.length ? (
        items.map((coin) => (
          <a
            key={coin.id}
            href={`/coin/${coin.id}`}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-line/40"
          >
            <img
              src={coin.image}
              alt=""
              loading="lazy"
              decoding="async"
              className="coin-logo h-7 w-7 rounded-full"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {coin.name}
              </p>
              <p className="text-xs text-muted">{coin.symbol.toUpperCase()}</p>
            </div>
            <span
              className={`text-sm font-semibold ${coin.price_change_percentage_24h >= 0 ? "text-positive" : "text-negative"}`}
            >
              {coin.price_change_percentage_24h >= 0 ? "+" : ""}
              {coin.price_change_percentage_24h.toFixed(2)}%
            </span>
          </a>
        ))
      ) : (
        <p className="px-2 py-6 text-center text-xs text-muted">
          No {positive ? "top gainers" : "top losers"} available right now.
        </p>
      )}
    </div>
  </motion.section>
);

const HomePage = ({ watchlistView = false }) => {
  const shouldReduceMotion = useReducedMotion();
  const [currency, setCurrency] = useState("USD");
  const [coins, setCoins] = useState([]);
  const [globalData, setGlobalData] = useState(null);
  const [trending, setTrending] = useState([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("rank");
  const [page, setPage] = useState(1);
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const marketsRef = useRef(null);
  const shouldScrollToMarkets = useRef(false);
  useEffect(() => {
    if (watchlistView) return undefined;
    const controller = new AbortController();
    setLoading(true);

    getMarkets(currency, 1, controller.signal, 250)
      .then((marketData) => {
        setCoins(marketData);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [currency, watchlistView]);

  useEffect(() => {
    if (watchlistView) return undefined;
    const controller = new AbortController();
    setOverviewLoading(true);

    Promise.allSettled([
      getGlobal(controller.signal),
      getTrending(controller.signal),
    ])
      .then(([globalResult, trendingResult]) => {
        if (controller.signal.aborted) return;
        const failures = [];
        if (globalResult.status === "fulfilled")
          setGlobalData(globalResult.value.data);
        else failures.push(globalResult.reason);
        if (trendingResult.status === "fulfilled")
          setTrending(trendingResult.value.coins?.slice(0, 5) || []);
        else failures.push(trendingResult.reason);
        setOverviewError(failures.map((failure) => failure.message).join(" "));
      })
      .finally(() => {
        if (!controller.signal.aborted) setOverviewLoading(false);
      });

    return () => controller.abort();
  }, [watchlistView]);

  useEffect(() => {
    if (!watchlistView) return undefined;
    if (!favorites.length) {
      setCoins([]);
      setError("");
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    getMarketsByIds(favorites, currency, controller.signal)
      .then((marketData) => setCoins(marketData))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
          toast.error("Could not load your watchlist.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [currency, favorites, watchlistView]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      toast.error("Watchlist could not be saved in this browser.");
    }
  }, [favorites]);

  const toggleFavorite = (coin) => {
    const isFavorite = favorites.includes(coin.id);
    setFavorites((current) =>
      isFavorite
        ? current.filter((favorite) => favorite !== coin.id)
        : [...current, coin.id],
    );
    toast.success(
      isFavorite
        ? `${coin.name} removed from watchlist`
        : `${coin.name} added to watchlist`,
    );
  };

  const visibleCoins = useMemo(() => {
    const query = search.trim().toLowerCase();
    let result = coins.filter(
      (coin) =>
        (!watchlistView || favorites.includes(coin.id)) &&
        (!query ||
          coin.name.toLowerCase().includes(query) ||
          coin.symbol.toLowerCase().includes(query)),
    );

    result = [...result].sort((a, b) => {
      if (sort === "price") return b.current_price - a.current_price;
      if (sort === "change")
        return b.price_change_percentage_24h - a.price_change_percentage_24h;
      if (sort === "volume") return b.total_volume - a.total_volume;
      if (sort === "marketCap") return b.market_cap - a.market_cap;
      return (a.market_cap_rank || 999) - (b.market_cap_rank || 999);
    });
    return result;
  }, [coins, search, sort, favorites, watchlistView]);

  const perPage = 20;
  const totalPages = Math.max(1, Math.ceil(visibleCoins.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paginatedCoins = visibleCoins.slice(
    (safePage - 1) * perPage,
    safePage * perPage,
  );
  const paginationItems = getPaginationItems(safePage, totalPages);
  const { gainers, losers } = useMemo(() => {
    const movers = coins.filter((coin) =>
      Number.isFinite(coin.price_change_percentage_24h),
    );
    return {
      gainers: [...movers]
        .sort(
          (a, b) =>
            b.price_change_percentage_24h - a.price_change_percentage_24h,
        )
        .slice(0, 4),
      losers: [...movers]
        .sort(
          (a, b) =>
            a.price_change_percentage_24h - b.price_change_percentage_24h,
        )
        .slice(0, 4),
    };
  }, [coins]);

  useEffect(
    () => setPage(1),
    [search, sort, favorites, watchlistView, currency],
  );

  useEffect(() => {
    if (!shouldScrollToMarkets.current) return;
    shouldScrollToMarkets.current = false;
    marketsRef.current?.scrollIntoView({
      behavior: shouldReduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [safePage, shouldReduceMotion]);

  const goToPage = (nextPage) => {
    const boundedPage = Math.max(1, Math.min(totalPages, nextPage));
    if (boundedPage === safePage) return;
    shouldScrollToMarkets.current = true;
    setPage(boundedPage);
  };

  const statCards = globalData
    ? [
        {
          label: "Market capitalization",
          value: compactNumber(
            globalData.total_market_cap?.[currency.toLowerCase()],
            currency,
          ),
        },
        {
          label: "24h trading volume",
          value: compactNumber(
            globalData.total_volume?.[currency.toLowerCase()],
            currency,
          ),
        },
        {
          label: "Bitcoin dominance",
          value: `${globalData.market_cap_percentage?.btc?.toFixed(1) ?? "—"}%`,
        },
        {
          label: "Ethereum dominance",
          value: `${globalData.market_cap_percentage?.eth?.toFixed(1) ?? "—"}%`,
        },
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        onWatchlist={() => {
          if (!watchlistView) window.location.assign("/watchlist");
        }}
        watchlistActive={watchlistView}
      />
      <PageMotion className="mx-auto w-full max-w-300 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <section className="mb-6">
          <p className="mb-1 text-sm font-medium text-accent">
            {watchlistView ? "Your collection" : "Market overview"}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {watchlistView ? "Watchlist" : "Cryptocurrency markets"}
          </h1>
          {watchlistView && (
            <p className="mt-2 text-sm text-muted">
              Your saved coins and their latest market data.
            </p>
          )}
        </section>

        {(error || overviewError) && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative">
            <span>{error || overviewError}</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ml-4 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {!watchlistView && (
          <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {loading || overviewLoading
              ? [1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-line bg-card p-4"
                  >
                    <Skeleton className="mb-3 h-3 w-24" />
                    <Skeleton className="h-7 w-32" />
                  </div>
                ))
              : statCards.map((card, index) => (
                  <motion.div
                    key={card.label}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 7 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.18,
                      delay: shouldReduceMotion ? 0 : index * 0.035,
                      ease: "easeOut",
                    }}
                    className="rounded-2xl border border-line bg-card p-4 shadow-sm"
                  >
                    <p className="mb-2 text-xs text-muted">{card.label}</p>
                    <p className="text-lg font-semibold tabular-nums sm:text-xl">
                      {card.value}
                    </p>
                  </motion.div>
                ))}
          </section>
        )}

        {!watchlistView && (
          <section className="mb-6 grid gap-4 lg:grid-cols-3">
            <HighlightList
              title="Top gainers"
              items={gainers}
              icon={TrendingUp}
              positive
              loading={loading || overviewLoading}
              shouldReduceMotion={shouldReduceMotion}
            />
            <HighlightList
              title="Top losers"
              items={losers}
              icon={TrendingDown}
              loading={loading || overviewLoading}
              shouldReduceMotion={shouldReduceMotion}
            />
            <motion.section
              whileHover={shouldReduceMotion ? undefined : { y: -2 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
              className="min-w-0 rounded-2xl border border-line bg-card p-4"
            >
              <div className="mb-4 flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent">
                  <ArrowUp size={17} />
                </span>
                <h2 className="font-semibold">Trending</h2>
              </div>
              <div className="space-y-1">
                {loading || overviewLoading ? (
                  [1, 2, 3, 4, 5].map((item) => (
                    <Skeleton key={item} className="h-12 w-full" />
                  ))
                ) : trending.length ? (
                  trending.map(({ item }) => (
                    <a
                      key={item.id}
                      href={`/coin/${item.id}`}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-line/40"
                    >
                      <img
                        src={item.large}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="coin-logo h-7 w-7 rounded-full"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted">{item.symbol}</p>
                      </div>
                      <span className="text-xs text-muted">
                        #{item.market_cap_rank || "—"}
                      </span>
                    </a>
                  ))
                ) : (
                  <p className="px-2 py-6 text-center text-xs text-muted">
                    No trending coins available right now.
                  </p>
                )}
              </div>
            </motion.section>
          </section>
        )}

        <section
          ref={marketsRef}
          id="markets"
          className="scroll-mt-20 overflow-hidden rounded-2xl border border-line bg-card"
        >
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">
                {watchlistView
                  ? "Saved cryptocurrencies"
                  : "All cryptocurrencies"}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {visibleCoins.length} assets
              </p>
            </div>
            <div className="flex flex-col gap-2 xs:flex-row sm:flex-row">
              <label className="relative block">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  size={16}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Filter loaded coins"
                  className="h-10 w-full rounded-lg border border-line bg-canvas pl-9 pr-3 text-sm outline-none focus:border-accent sm:w-52"
                />
              </label>
              <div className="flex gap-2">
                <div className="relative">
                  <select
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value)}
                    className="h-10 appearance-none rounded-lg border border-line bg-canvas pl-3 pr-9 text-sm outline-none"
                    aria-label="Currency"
                  >
                    <option>USD</option>
                    <option>EUR</option>
                    <option>JPY</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                    size={14}
                  />
                </div>
                <div className="relative">
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value)}
                    className="h-10 appearance-none rounded-lg border border-line bg-canvas pl-3 pr-8 text-sm outline-none"
                    aria-label="Sort markets"
                  >
                    <option value="rank">Rank</option>
                    <option value="price">Price</option>
                    <option value="change">24h change</option>
                    <option value="volume">Volume</option>
                    <option value="marketCap">Market cap</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                    size={14}
                  />
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-4">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <Skeleton key={item} className="mb-3 h-14 w-full" />
              ))}
            </div>
          ) : paginatedCoins.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-175 border-collapse">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                    <th className="w-12 px-4 py-3"></th>
                    <th className="w-16 px-2 py-3">#</th>
                    <th className="px-2 py-3">Coin</th>
                    <th className="px-2 py-3 text-right">Price</th>
                    <th className="px-2 py-3 text-right">24h</th>
                    {!watchlistView && (
                      <th className="px-2 py-3 text-right">7d</th>
                    )}
                    <th className="px-4 py-3 text-right">Market cap</th>
                    <th className="px-4 py-3 text-right">Volume</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedCoins.map((coin) => (
                    <tr
                      key={coin.id}
                      className="border-b border-line/70 text-sm transition-colors last:border-0 hover:bg-line/20"
                    >
                      <td className="px-4 py-3">
                        <motion.button
                          type="button"
                          onClick={() => toggleFavorite(coin)}
                          aria-label={
                            favorites.includes(coin.id)
                              ? `Remove ${coin.name} from watchlist`
                              : `Add ${coin.name} to watchlist`
                          }
                          whileTap={
                            shouldReduceMotion ? undefined : { scale: 0.88 }
                          }
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.12,
                          }}
                          className={`rounded-md transition-colors ${favorites.includes(coin.id) ? "text-accent" : "text-muted hover:text-foreground"}`}
                        >
                          <Star
                            size={16}
                            fill={
                              favorites.includes(coin.id)
                                ? "currentColor"
                                : "none"
                            }
                          />
                        </motion.button>
                      </td>
                      <td className="px-2 py-3 text-muted">
                        {coin.market_cap_rank}
                      </td>
                      <td className="px-2 py-3">
                        <a
                          href={`/coin/${coin.id}`}
                          className="flex items-center gap-3 text-left"
                        >
                          <img
                            src={coin.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="coin-logo h-8 w-8 rounded-full"
                          />
                          <div>
                            <p className="font-semibold">{coin.name}</p>
                            <p className="text-xs text-muted">
                              {coin.symbol.toUpperCase()}
                            </p>
                          </div>
                        </a>
                      </td>
                      <td className="px-2 py-3 text-right font-medium tabular-nums">
                        {priceNumber(coin.current_price, currency)}
                      </td>
                      <td
                        className={`px-2 py-3 text-right font-semibold tabular-nums ${coin.price_change_percentage_24h >= 0 ? "text-positive" : "text-negative"}`}
                      >
                        <span className="inline-flex items-center justify-end gap-1">
                          {coin.price_change_percentage_24h >= 0 ? (
                            <ArrowUp size={13} />
                          ) : (
                            <ArrowDown size={13} />
                          )}
                          {Math.abs(
                            coin.price_change_percentage_24h || 0,
                          ).toFixed(2)}
                          %
                        </span>
                      </td>
                      {!watchlistView && (
                        <td className="px-2 py-3">
                          <div className="flex justify-end">
                            <MiniSparkline
                              points={coin.sparkline_in_7d?.price}
                              positive={
                                (coin.price_change_percentage_24h || 0) >= 0
                              }
                            />
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3 text-right tabular-nums">
                        {compactNumber(coin.market_cap, currency)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted">
                        {compactNumber(coin.total_volume, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-16 text-center">
              <Star className="mx-auto mb-3 text-muted" size={24} />
              <p className="font-medium">
                {watchlistView ? "Your watchlist is empty" : "No coins found"}
              </p>
              <p className="mt-1 text-sm text-muted">
                {watchlistView
                  ? "Use the star icon on a market row or coin details page to save coins."
                  : "Try changing your search."}
              </p>
            </div>
          )}

          {visibleCoins.length > perPage && (
            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-line px-3 py-3 sm:justify-between sm:px-4">
              <nav
                className="flex items-center gap-1"
                aria-label="Market pages"
              >
                <button
                  type="button"
                  aria-label="First page"
                  disabled={safePage === 1}
                  onClick={() => goToPage(1)}
                  className="hidden h-9 min-w-9 items-center justify-center rounded-lg border border-line text-muted disabled:opacity-40 sm:flex"
                >
                  <ChevronsLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={safePage === 1}
                  onClick={() => goToPage(safePage - 1)}
                  className="flex h-9 items-center gap-1 rounded-lg border border-line px-2 text-sm text-muted disabled:opacity-40 sm:px-3"
                >
                  <ChevronLeft size={15} />
                  <span className="hidden sm:inline">Previous</span>
                </button>
                {paginationItems.map((item, index) => {
                  if (typeof item === "string") {
                    return (
                      <span
                        key={`${item}-${index}`}
                        aria-hidden="true"
                        className="px-1 text-sm text-muted"
                      >
                        …
                      </span>
                    );
                  }
                  const mobileVisible =
                    item === 1 ||
                    item === safePage - 1 ||
                    item === safePage ||
                    item === safePage + 1 ||
                    item === totalPages;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-label={`Go to page ${item}`}
                      aria-current={item === safePage ? "page" : undefined}
                      onClick={() => goToPage(item)}
                      className={`${mobileVisible ? "" : "hidden sm:inline-flex"} h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm ${
                        item === safePage
                          ? "border-accent bg-accent font-semibold text-white"
                          : "border-line text-muted hover:border-accent/50 hover:text-foreground"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={safePage === totalPages}
                  onClick={() => goToPage(safePage + 1)}
                  className="flex h-9 items-center gap-1 rounded-lg border border-line px-2 text-sm text-muted disabled:opacity-40 sm:px-3"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Last page"
                  disabled={safePage === totalPages}
                  onClick={() => goToPage(totalPages)}
                  className="hidden h-9 min-w-9 items-center justify-center rounded-lg border border-line text-muted disabled:opacity-40 sm:flex"
                >
                  <ChevronsRight size={16} />
                </button>
              </nav>
              <span className="w-full text-center text-xs text-muted sm:w-auto sm:text-right">
                Page {safePage} of {totalPages}
              </span>
            </div>
          )}
        </section>
      </PageMotion>
      <Footer />
    </div>
  );
};

export default HomePage;
