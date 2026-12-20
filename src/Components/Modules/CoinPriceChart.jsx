import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getCoinChart } from "../../Services/API";
import { convertData } from "../Helpers/Help";

const TIMEFRAMES = [
  { label: "24H", value: "1" },
  { label: "7D", value: "7" },
  { label: "30D", value: "30" },
  { label: "90D", value: "90" },
  { label: "1Y", value: "365" },
];

const formatPrice = (value, currency) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value < 1 ? 4 : 2,
  }).format(value);

const formatDate = (timestamp, days) => {
  const date = new Date(timestamp);
  if (days === "1") {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }
  if (days === "365") {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "2-digit",
    }).format(date);
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
};

const ChartTooltip = ({ active, payload, currency, days }) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 text-muted">{formatDate(point.date, days)}</p>
      <p className="font-semibold">{formatPrice(point.prices, currency)}</p>
    </div>
  );
};

const Skeleton = () => (
  <div className="h-full w-full animate-pulse rounded-lg bg-line/60" />
);

const CoinPriceChart = ({ coinId, currency = "USD" }) => {
  const [days, setDays] = useState("7");
  const [chart, setChart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");

    getCoinChart(coinId, currency, days, controller.signal)
      .then(setChart)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [coinId, currency, days, retry]);

  const data = useMemo(() => convertData(chart, "prices"), [chart]);
  const performance = useMemo(() => {
    if (!data.length || !data[0].prices) return null;
    const first = data[0].prices;
    const last = data[data.length - 1].prices;
    return { current: last, change: ((last - first) / first) * 100 };
  }, [data]);

  return (
    <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Price history</h2>
        <div className="flex flex-wrap gap-1.5">
          {TIMEFRAMES.map((timeframe) => (
            <button
              key={timeframe.value}
              type="button"
              onClick={() => setDays(timeframe.value)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${days === timeframe.value ? "border-accent bg-accent text-white" : "border-line text-muted hover:text-foreground"}`}
            >
              {timeframe.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-[320px]">
          <Skeleton />
        </div>
      ) : error ? (
        <div className="grid h-[320px] place-items-center text-center">
          <div>
            <p className="text-sm text-negative">{error}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-2 text-sm text-accent underline"
            >
              Retry
            </button>
          </div>
        </div>
      ) : data.length ? (
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="coinPriceArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366F1" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#263247"
                strokeOpacity={0.6}
                vertical={false}
              />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                minTickGap={42}
                tickFormatter={(value) => formatDate(value, days)}
                tick={{ fill: "#94A3B8", fontSize: 11 }}
              />
              <YAxis
                domain={["auto", "auto"]}
                axisLine={false}
                tickLine={false}
                width={70}
                tickFormatter={(value) => formatPrice(value, currency)}
                tick={{ fill: "#94A3B8", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ stroke: "#6366F1", strokeOpacity: 0.35 }}
                content={<ChartTooltip currency={currency} days={days} />}
              />
              <Area
                type="monotone"
                dataKey="prices"
                stroke="#6366F1"
                strokeWidth={2}
                fill="url(#coinPriceArea)"
                dot={false}
                activeDot={{
                  r: 4,
                  fill: "#6366F1",
                  stroke: "#F1F5F9",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="grid h-[320px] place-items-center text-sm text-muted">
          No historical data available for this period.
        </div>
      )}

      {!loading && !error && performance && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <div>
            <p className="text-xs text-muted">Current price</p>
            <p className="mt-1 font-semibold">
              {formatPrice(performance.current, currency)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">
              Past{" "}
              {days === "365"
                ? "year"
                : `${days} day${days === "1" ? "" : "s"}`}
            </p>
            <p
              className={`mt-1 font-semibold ${performance.change >= 0 ? "text-positive" : "text-negative"}`}
            >
              {performance.change >= 0 ? "+" : ""}
              {performance.change.toFixed(2)}%
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export default CoinPriceChart;
