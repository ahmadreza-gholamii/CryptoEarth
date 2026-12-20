import { useEffect, useMemo, useState } from "react";
import { Activity, ChevronDown, Plus, Search, X } from "lucide-react";
import PageMotion from "../Modules/Motion";
import Footer from "../Modules/Footer";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import toast from "react-hot-toast";

import { getCoinChart, getMarketsByIds } from "../../Services/API";
import {
  buildComparisonData,
  normalizeHistoricalSeries,
} from "../../Services/Analytics";
import { calculatePortfolio, sanitizeHoldings } from "../../Services/Portfolio";
import GlobalSearch from "../Modules/GlobalSearch";
import Header from "../Modules/Header";
import PortfolioAllocationChart from "../Modules/PortfolioAllocationChart";

const CURRENCIES = ["USD", "EUR", "JPY"];
const TIMEFRAMES = [
  { label: "24H", days: "1" },
  { label: "7D", days: "7" },
  { label: "30D", days: "30" },
  { label: "90D", days: "90" },
  { label: "1Y", days: "365" },
];
const LINE_COLORS = ["#6366F1", "#22C55E", "#38BDF8"];
const BITCOIN = { id: "bitcoin", name: "Bitcoin", symbol: "BTC" };

const formatCurrency = (value, currency, compact = false) => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    ...(compact ? { notation: "compact" } : {}),
    maximumFractionDigits: value < 1 ? 4 : 2,
  }).format(value);
};

const formatPercentage = (value) => {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
};

const formatDate = (time, days) => {
  const date = new Date(time * 1000);
  const options =
    days === "1"
      ? { hour: "numeric", minute: "2-digit", timeZone: "UTC" }
      : days === "365"
        ? { month: "short", year: "2-digit", timeZone: "UTC" }
        : { month: "short", day: "numeric", timeZone: "UTC" };
  return new Intl.DateTimeFormat("en-US", options).format(date);
};

const HistoryTooltip = ({ active, payload, label, currency, days }) => {
  const point = payload?.find((item) => Number.isFinite(item.value));
  if (!active || !point) return null;

  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 text-muted">{formatDate(Number(label), days)}</p>
      <p className="font-semibold">{formatCurrency(point.value, currency)}</p>
    </div>
  );
};

const ComparisonTooltip = ({ active, payload, label, days }) => {
  const points =
    payload?.filter(
      (item) => item.value !== null && Number.isFinite(item.value),
    ) || [];
  if (!active || !points.length) return null;

  return (
    <div className="min-w-36 rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-xl">
      <p className="mb-2 text-muted">{formatDate(Number(label), days)}</p>
      <div className="space-y-1">
        {points.map((point) => (
          <p
            key={point.dataKey}
            className="flex items-center justify-between gap-4"
          >
            <span style={{ color: point.color }}>{point.name}</span>
            <span className="font-semibold tabular-nums">
              {formatPercentage(Number(point.value))}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
};

const ChartSkeleton = () => (
  <div className="h-[300px] animate-pulse rounded-lg bg-line/50" />
);

const HistoryChart = ({
  title,
  points,
  currency,
  days,
  color,
  gradientId,
  loading,
  error,
}) => (
  <section className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
    <div className="mb-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-muted">
        {TIMEFRAMES.find((timeframe) => timeframe.days === days)?.label} ·{" "}
        {currency}
      </p>
    </div>
    {loading ? (
      <ChartSkeleton />
    ) : error ? (
      <div className="grid h-[300px] place-items-center px-4 text-center text-sm text-negative">
        {error}
      </div>
    ) : points.length ? (
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.28} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#263247"
              strokeOpacity={0.6}
              vertical={false}
            />
            <XAxis
              dataKey="time"
              type="number"
              domain={["dataMin", "dataMax"]}
              axisLine={false}
              tickLine={false}
              minTickGap={42}
              tickFormatter={(time) => formatDate(time, days)}
              tick={{ fill: "#94A3B8", fontSize: 11 }}
            />
            <YAxis
              domain={["auto", "auto"]}
              axisLine={false}
              tickLine={false}
              width={78}
              tickFormatter={(value) => formatCurrency(value, currency, true)}
              tick={{ fill: "#94A3B8", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ stroke: color, strokeOpacity: 0.35 }}
              content={<HistoryTooltip currency={currency} days={days} />}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    ) : (
      <div className="grid h-[300px] place-items-center text-center text-sm text-muted">
        No historical data is available for this period.
      </div>
    )}
  </section>
);

const readSavedPortfolio = () => {
  try {
    const stored = localStorage.getItem("CryptoEarth-portfolio");
    if (stored === null) return { holdings: [], invalid: false };
    return sanitizeHoldings(JSON.parse(stored));
  } catch {
    return { holdings: [], invalid: true };
  }
};

const AnalyticsPage = () => {
  const [coin, setCoin] = useState(BITCOIN);
  const [currency, setCurrency] = useState("USD");
  const [days, setDays] = useState("7");
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [historyRetry, setHistoryRetry] = useState(0);
  const [comparisonCoins, setComparisonCoins] = useState([BITCOIN]);
  const [comparisonResults, setComparisonResults] = useState([]);
  const [comparisonLoading, setComparisonLoading] = useState(true);
  const [comparisonRetry, setComparisonRetry] = useState(0);
  const [searchTarget, setSearchTarget] = useState(null);
  const [savedPortfolio] = useState(readSavedPortfolio);
  const [portfolioMarkets, setPortfolioMarkets] = useState({});
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [portfolioError, setPortfolioError] = useState("");
  const [portfolioRetry, setPortfolioRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryError("");
    setHistory(null);

    getCoinChart(coin.id, currency, days, controller.signal)
      .then(setHistory)
      .catch((requestError) => {
        if (requestError.name !== "AbortError")
          setHistoryError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false);
      });

    return () => controller.abort();
  }, [coin.id, currency, days, historyRetry]);

  const comparisonIds = useMemo(
    () => JSON.stringify(comparisonCoins.map((item) => item.id)),
    [comparisonCoins],
  );

  useEffect(() => {
    const coins = JSON.parse(comparisonIds);
    if (!coins.length) {
      setComparisonResults([]);
      setComparisonLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setComparisonLoading(true);
    setComparisonResults([]);

    Promise.all(
      comparisonCoins.map((selectedCoin) =>
        getCoinChart(selectedCoin.id, currency, days, controller.signal)
          .then((data) => ({ coin: selectedCoin, data }))
          .catch((error) => ({ coin: selectedCoin, error })),
      ),
    )
      .then((results) => {
        if (!controller.signal.aborted) setComparisonResults(results);
      })
      .finally(() => {
        if (!controller.signal.aborted) setComparisonLoading(false);
      });

    return () => controller.abort();
  }, [comparisonIds, currency, days, comparisonRetry]);

  const savedPortfolioIds = useMemo(
    () =>
      JSON.stringify(
        savedPortfolio.holdings.map((holding) => holding.coinId).sort(),
      ),
    [savedPortfolio],
  );

  useEffect(() => {
    const ids = JSON.parse(savedPortfolioIds);
    if (!ids.length) {
      setPortfolioMarkets({});
      setPortfolioError("");
      setPortfolioLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setPortfolioLoading(true);
    setPortfolioError("");
    setPortfolioMarkets({});

    getMarketsByIds(ids, "usd", controller.signal)
      .then((markets) => {
        setPortfolioMarkets(
          Object.fromEntries(
            (Array.isArray(markets) ? markets : []).map((market) => [
              market.id,
              market,
            ]),
          ),
        );
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError")
          setPortfolioError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setPortfolioLoading(false);
      });

    return () => controller.abort();
  }, [savedPortfolioIds, portfolioRetry]);

  const marketCapPoints = useMemo(
    () => normalizeHistoricalSeries(history?.market_caps),
    [history],
  );
  const volumePoints = useMemo(
    () => normalizeHistoricalSeries(history?.total_volumes),
    [history],
  );
  const comparison = useMemo(
    () =>
      buildComparisonData(
        comparisonResults
          .filter((result) => !result.error)
          .map((result) => ({
            coin: result.coin,
            points: result.data?.prices,
          })),
      ),
    [comparisonResults],
  );
  const comparisonErrors = comparisonResults.filter((result) => result.error);
  const portfolio = useMemo(
    () => calculatePortfolio(savedPortfolio.holdings, portfolioMarkets),
    [savedPortfolio, portfolioMarkets],
  );

  const openCoinSearch = (target) => setSearchTarget(target);
  const selectCoin = (selectedCoin) => {
    if (searchTarget === "market") {
      setCoin(selectedCoin);
    } else if (searchTarget === "comparison") {
      if (comparisonCoins.some((item) => item.id === selectedCoin.id)) {
        toast.error(`${selectedCoin.name} is already in the comparison.`);
      } else if (comparisonCoins.length >= 3) {
        toast.error("Compare up to 3 cryptocurrencies.");
      } else {
        setComparisonCoins((current) => [...current, selectedCoin]);
      }
    }
    setSearchTarget(null);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header analyticsActive />
      <PageMotion className="mx-auto w-full max-w-300 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <section className="mb-6">
          <p className="mb-1 text-sm font-medium text-accent">
            Market insights
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Analytics
          </h1>
          <p className="mt-2 text-sm text-muted">
            Explore historical market data and compare asset performance.
          </p>
        </section>

        <section className="mb-5 flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-muted">
              Historical market data
            </p>
            <button
              type="button"
              onClick={() => openCoinSearch("market")}
              className="flex max-w-full items-center gap-3 rounded-xl border border-line bg-canvas px-3 py-2.5 text-left hover:border-accent/60"
            >
              {coin.thumb ? (
                <img
                  src={coin.thumb}
                  alt=""
                  className="coin-logo h-8 w-8 rounded-full"
                />
              ) : (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-line text-xs font-semibold text-muted">
                  {coin.symbol?.slice(0, 2).toUpperCase() || (
                    <Search size={14} />
                  )}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {coin.name}
                </span>
                <span className="block text-xs uppercase text-muted">
                  {coin.symbol}
                </span>
              </span>
              <span className="ml-2 text-xs font-medium text-accent">
                Change
              </span>
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Analytics timeframe"
            >
              {TIMEFRAMES.map((timeframe) => (
                <button
                  key={timeframe.days}
                  type="button"
                  onClick={() => setDays(timeframe.days)}
                  aria-pressed={days === timeframe.days}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${days === timeframe.days ? "border-accent bg-accent text-white" : "border-line text-muted hover:text-foreground"}`}
                >
                  {timeframe.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              Currency
              <span className="relative inline-flex">
                <select
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="h-9 appearance-none rounded-lg border border-line bg-canvas pl-3 pr-9 text-sm text-foreground outline-none focus:border-accent"
                >
                  {CURRENCIES.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                  size={14}
                />
              </span>
            </label>
          </div>
        </section>

        {historyError && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative">
            <span>{historyError}</span>
            <button
              type="button"
              onClick={() => setHistoryRetry((value) => value + 1)}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        <section className="mb-6">
          <div className="mb-3">
            <h2 className="text-lg font-semibold">Market history</h2>
            <p className="mt-1 text-sm text-muted">
              {coin.name} ·{" "}
              {TIMEFRAMES.find((timeframe) => timeframe.days === days)?.label} ·{" "}
              {currency}
            </p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <HistoryChart
              title="Market capitalization"
              points={marketCapPoints}
              currency={currency}
              days={days}
              color="#6366F1"
              gradientId="market-cap-history-fill"
              loading={historyLoading}
              error={historyError}
            />
            <HistoryChart
              title="Trading volume"
              points={volumePoints}
              currency={currency}
              days={days}
              color="#22C55E"
              gradientId="trading-volume-history-fill"
              loading={historyLoading}
              error={historyError}
            />
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-line bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-semibold">Price performance comparison</h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">
                Each asset is normalized to its first available price in this
                period. Missing timestamps are left as gaps; no values are
                interpolated.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCoinSearch("comparison")}
              disabled={comparisonCoins.length >= 3}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-foreground hover:border-accent/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={16} /> Add coin
            </button>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {comparisonCoins.map((selectedCoin) => (
              <span
                key={selectedCoin.id}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs"
              >
                <span>
                  {selectedCoin.name}{" "}
                  <span className="uppercase text-muted">
                    {selectedCoin.symbol}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setComparisonCoins((current) =>
                      current.filter((item) => item.id !== selectedCoin.id),
                    )
                  }
                  aria-label={`Remove ${selectedCoin.name} from comparison`}
                  className="grid h-5 w-5 place-items-center rounded text-muted hover:text-foreground"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
            <span className="self-center text-xs text-muted">
              {comparisonCoins.length}/3 selected
            </span>
          </div>

          {comparisonErrors.length > 0 && (
            <p className="mb-3 rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
              Could not load history for{" "}
              {comparisonErrors.map((result) => result.coin.name).join(", ")}.
              Available series are shown where possible.
              <button
                type="button"
                onClick={() => setComparisonRetry((value) => value + 1)}
                className="ml-2 font-semibold underline"
              >
                Retry
              </button>
            </p>
          )}

          {comparisonLoading ? (
            <ChartSkeleton />
          ) : comparison.series.length ? (
            <>
              <div className="h-[320px] min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={comparison.data}
                    margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="#263247"
                      strokeOpacity={0.6}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="time"
                      type="number"
                      domain={["dataMin", "dataMax"]}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={42}
                      tickFormatter={(time) => formatDate(time, days)}
                      tick={{ fill: "#94A3B8", fontSize: 11 }}
                    />
                    <YAxis
                      domain={["auto", "auto"]}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={formatPercentage}
                      tick={{ fill: "#94A3B8", fontSize: 11 }}
                    />
                    <Tooltip content={<ComparisonTooltip days={days} />} />
                    {comparison.series.map((series, index) => (
                      <Line
                        key={series.key}
                        type="monotone"
                        dataKey={series.key}
                        name={`${series.coin.name} (${series.coin.symbol?.toUpperCase() || ""})`}
                        stroke={LINE_COLORS[index % LINE_COLORS.length]}
                        strokeWidth={2}
                        dot={false}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-3">
                {comparison.series.map((series, index) => (
                  <span
                    key={series.key}
                    className="inline-flex items-center gap-2 text-xs text-muted"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          LINE_COLORS[index % LINE_COLORS.length],
                      }}
                    />
                    {series.coin.name} ({series.coin.symbol?.toUpperCase()})
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="grid h-[320px] place-items-center text-center text-sm text-muted">
              {comparisonCoins.length
                ? "No usable historical price data is available for these assets in this period."
                : "Add up to 3 cryptocurrencies to compare their historical performance."}
            </div>
          )}
        </section>

        {savedPortfolio.invalid && (
          <p className="mb-4 rounded-xl border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative">
            Some saved portfolio entries are invalid. Visit Portfolio to review
            and clean them.
          </p>
        )}
        <PortfolioAllocationChart
          assets={portfolio.assets}
          missingPriceCount={portfolio.missingPriceCount}
          loading={portfolioLoading}
          error={portfolioError}
        />
        {portfolioError && (
          <button
            type="button"
            onClick={() => setPortfolioRetry((value) => value + 1)}
            className="mt-2 text-sm text-accent underline"
          >
            Retry portfolio allocation
          </button>
        )}
      </PageMotion>

      <Footer />
      <GlobalSearch
        open={searchTarget !== null}
        onClose={() => setSearchTarget(null)}
        onSelect={selectCoin}
      />
    </div>
  );
};

export default AnalyticsPage;
