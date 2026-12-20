import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ExternalLink,
  Star,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import toast from "react-hot-toast";
import { getCoin } from "../../Services/API";
import CoinPriceChart from "../Modules/CoinPriceChart";
import Header from "../Modules/Header";
import Footer from "../Modules/Footer";
import PageMotion from "../Modules/Motion";

const CoinCandlestickChart = lazy(
  () => import("../Modules/CoinCandlestickChart"),
);

const CURRENCY_OPTIONS = ["USD", "EUR", "JPY"];
const FAVORITES_STORAGE_KEY = "CryptoEarth-favorites";

const formatMoney = (value, currency) => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
};

const formatCompactMoney = (value, currency) => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
};

const formatAmount = (value) =>
  Number.isFinite(value)
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value)
    : "—";

const plainText = (html) => {
  if (!html) return "";
  return (
    new DOMParser()
      .parseFromString(html, "text/html")
      .body.textContent?.trim() || ""
  );
};

const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse rounded-lg bg-line/60 ${className}`} />
);

const Stat = ({ label, value }) => (
  <div className="rounded-xl border border-line bg-card p-4">
    <p className="text-xs text-muted">{label}</p>
    <p className="mt-2 break-words text-base font-semibold tabular-nums text-foreground sm:text-lg">
      {value}
    </p>
  </div>
);

const CoinDetailsPage = ({ coinId }) => {
  const shouldReduceMotion = useReducedMotion();
  const [currency, setCurrency] = useState("USD");
  const [coin, setCoin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [chartType, setChartType] = useState("line");
  const [isFavorite, setIsFavorite] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY));
      return Array.isArray(saved) && saved.includes(coinId);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError("");

    getCoin(coinId, controller.signal)
      .then(setCoin)
      .catch((requestError) => {
        if (requestError.name === "AbortError") return;
        if (requestError.status === 404) setNotFound(true);
        else setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [coinId, retry]);

  const market = coin?.market_data;
  const currencyKey = currency.toLowerCase();
  const price = market?.current_price?.[currencyKey];
  const priceChange = market?.price_change_percentage_24h;
  const description = useMemo(() => plainText(coin?.description?.en), [coin]);
  const officialWebsite = coin?.links?.homepage?.find(Boolean);
  const officialLinks = [
    { label: "Website", url: officialWebsite },
    { label: "Explorer", url: coin?.links?.blockchain_site?.find(Boolean) },
    {
      label: "Source code",
      url: coin?.links?.repos_url?.github?.find(Boolean),
    },
  ].filter((link) => link.url);

  const metrics = market
    ? [
        [
          "Market capitalization",
          formatCompactMoney(market.market_cap?.[currencyKey], currency),
        ],
        [
          "24h trading volume",
          formatCompactMoney(market.total_volume?.[currencyKey], currency),
        ],
        ["24h high", formatMoney(market.high_24h?.[currencyKey], currency)],
        ["24h low", formatMoney(market.low_24h?.[currencyKey], currency)],
        [
          "Circulating supply",
          `${formatAmount(market.circulating_supply)} ${coin.symbol?.toUpperCase() || ""}`,
        ],
        ...(market.total_supply == null
          ? []
          : [
              [
                "Total supply",
                `${formatAmount(market.total_supply)} ${coin.symbol?.toUpperCase() || ""}`,
              ],
            ]),
        ...(market.max_supply == null
          ? []
          : [
              [
                "Max supply",
                `${formatAmount(market.max_supply)} ${coin.symbol?.toUpperCase() || ""}`,
              ],
            ]),
        ["All-time high", formatMoney(market.ath?.[currencyKey], currency)],
        ["All-time low", formatMoney(market.atl?.[currencyKey], currency)],
      ]
    : [];

  const toggleFavorite = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY));
      const favorites = Array.isArray(saved) ? saved : [];
      const updated = isFavorite
        ? favorites.filter((id) => id !== coin.id)
        : [...new Set([...favorites, coin.id])];
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated));
      setIsFavorite(!isFavorite);
      toast.success(
        isFavorite
          ? `${coin.name} removed from watchlist`
          : `${coin.name} added to watchlist`,
      );
    } catch {
      toast.error("Watchlist could not be saved in this browser.");
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <PageMotion className="mx-auto w-full max-w-300 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <a
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft size={16} /> Back to markets
        </a>

        {loading ? (
          <div className="space-y-5">
            <section className="rounded-2xl border border-line bg-card p-5 sm:p-7">
              <Skeleton className="mb-5 h-12 w-56" />
              <Skeleton className="h-10 w-48" />
            </section>
            <Skeleton className="h-[400px] w-full rounded-2xl" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 9 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          </div>
        ) : notFound ? (
          <section className="rounded-2xl border border-line bg-card px-6 py-20 text-center">
            <h1 className="text-xl font-semibold">Coin not found</h1>
            <p className="mt-2 text-sm text-muted">
              We couldn’t find “{coinId}” on CoinGecko.
            </p>
            <a
              href="/"
              className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
            >
              Back to markets
            </a>
          </section>
        ) : error ? (
          <section className="rounded-2xl border border-negative/30 bg-negative/10 px-6 py-12 text-center">
            <h1 className="font-semibold text-negative">
              Unable to load coin details
            </h1>
            <p className="mt-2 text-sm text-muted">{error}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-4 rounded-lg border border-negative/40 px-4 py-2 text-sm text-negative"
            >
              Try again
            </button>
          </section>
        ) : coin ? (
          <>
            <section className="mb-5 rounded-2xl border border-line bg-card p-5 sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-4">
                  <img
                    src={coin.image?.large || coin.image?.small}
                    alt=""
                    className="coin-logo h-14 w-14 rounded-full bg-panel sm:h-16 sm:w-16"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                        {coin.name}
                      </h1>
                      <span className="rounded-md border border-line px-2 py-1 text-xs font-medium text-muted">
                        {coin.symbol?.toUpperCase()}
                      </span>
                      {coin.market_cap_rank && (
                        <span className="rounded-md bg-accent/10 px-2 py-1 text-xs font-medium text-accent">
                          Rank #{coin.market_cap_rank}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {coin.categories?.filter(Boolean).slice(0, 3).join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start">
                  <motion.button
                    type="button"
                    onClick={toggleFavorite}
                    aria-label={
                      isFavorite
                        ? `Remove ${coin.name} from watchlist`
                        : `Add ${coin.name} to watchlist`
                    }
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.88 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.12 }}
                    className={`grid h-10 w-10 place-items-center rounded-lg border border-line transition-colors ${isFavorite ? "text-accent" : "text-muted hover:text-foreground"}`}
                  >
                    <Star
                      size={17}
                      fill={isFavorite ? "currentColor" : "none"}
                    />
                  </motion.button>
                  <div className="relative">
                    <select
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                      className="h-10 appearance-none rounded-lg border border-line bg-canvas pl-3 pr-9 text-sm text-foreground outline-none focus:border-accent"
                      aria-label="Currency"
                    >
                      {CURRENCY_OPTIONS.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                      size={14}
                    />
                  </div>
                </div>
              </div>
              <div className="mt-7 border-t border-line pt-5">
                <p className="text-sm text-muted">Current price</p>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <motion.p
                    key={`${currency}-${price}`}
                    initial={shouldReduceMotion ? false : { opacity: 0.7 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.16,
                      ease: "easeOut",
                    }}
                    className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl"
                  >
                    {formatMoney(price, currency)}
                  </motion.p>
                  {Number.isFinite(priceChange) && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-semibold ${priceChange >= 0 ? "bg-positive/10 text-positive" : "bg-negative/10 text-negative"}`}
                    >
                      {priceChange >= 0 ? (
                        <ArrowUp size={14} />
                      ) : (
                        <ArrowDown size={14} />
                      )}
                      {Math.abs(priceChange).toFixed(2)}%
                    </span>
                  )}
                </div>
              </div>
            </section>

            <div className="mb-5">
              <div className="mb-3 flex justify-end">
                <div
                  className="inline-flex rounded-xl border border-line bg-panel p-1"
                  role="group"
                  aria-label="Price chart type"
                >
                  <button
                    type="button"
                    onClick={() => setChartType("line")}
                    aria-pressed={chartType === "line"}
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${chartType === "line" ? "bg-card text-foreground shadow-sm" : "text-muted hover:text-foreground"}`}
                  >
                    Line chart
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType("candlestick")}
                    aria-pressed={chartType === "candlestick"}
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${chartType === "candlestick" ? "bg-card text-foreground shadow-sm" : "text-muted hover:text-foreground"}`}
                  >
                    Candlestick
                  </button>
                </div>
              </div>
              {chartType === "line" ? (
                <CoinPriceChart coinId={coin.id} currency={currency} />
              ) : (
                <Suspense
                  fallback={
                    <Skeleton className="h-[400px] w-full rounded-2xl" />
                  }
                >
                  <CoinCandlestickChart coinId={coin.id} currency={currency} />
                </Suspense>
              )}
            </div>

            <section className="mb-5">
              <h2 className="mb-3 text-lg font-semibold">Market statistics</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {metrics.map(([label, value]) => (
                  <Stat key={label} label={label} value={value} />
                ))}
              </div>
            </section>

            {(description || officialLinks.length > 0) && (
              <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
                <h2 className="mb-3 text-lg font-semibold">
                  About {coin.name}
                </h2>
                {description && (
                  <p className="max-w-4xl whitespace-pre-line text-sm leading-7 text-muted">
                    {description}
                  </p>
                )}
                {officialLinks.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {officialLinks.map((link) => (
                      <a
                        key={`${link.label}-${link.url}`}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-foreground hover:border-accent/60"
                      >
                        {link.label}{" "}
                        <ExternalLink size={14} className="text-muted" />
                      </a>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}
      </PageMotion>
      <Footer />
    </div>
  );
};

export default CoinDetailsPage;
