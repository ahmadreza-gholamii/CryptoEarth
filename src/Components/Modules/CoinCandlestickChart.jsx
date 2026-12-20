import { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  createChart,
} from "lightweight-charts";

import { getCoinOhlc } from "../../Services/API";
import { normalizeOhlcData } from "../../Services/OHLC";

const TIMEFRAMES = [
  { label: "1D", days: "1", granularity: "30-minute candles" },
  { label: "7D", days: "7", granularity: "4-hour candles" },
  { label: "30D", days: "30", granularity: "4-hour candles" },
  { label: "90D", days: "90", granularity: "4-day candles" },
  { label: "1Y", days: "365", granularity: "4-day candles" },
];

const formatPrice = (value, currency) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);

const dateFromTime = (time) => {
  if (typeof time === "number") return new Date(time * 1000);
  return new Date(Date.UTC(time.year, time.month - 1, time.day));
};

const formatCandleTime = (time, days) => {
  const options =
    days === "1"
      ? {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: "UTC",
        }
      : days === "365"
        ? { month: "short", year: "numeric", timeZone: "UTC" }
        : { month: "short", day: "numeric", hour: "numeric", timeZone: "UTC" };
  return new Intl.DateTimeFormat("en-US", options).format(dateFromTime(time));
};

const toCandleSummary = (candle, days) => ({
  ...candle,
  timeLabel: `${formatCandleTime(candle.time, days)} UTC`,
});

const CandleSkeleton = () => (
  <div className="h-[340px] animate-pulse rounded-xl bg-line/50" />
);

const CoinCandlestickChart = ({ coinId, currency = "USD" }) => {
  const [days, setDays] = useState("7");
  const [rawData, setRawData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [activeCandle, setActiveCandle] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setRawData(null);
    setActiveCandle(null);

    getCoinOhlc(coinId, currency, days, controller.signal)
      .then(setRawData)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [coinId, currency, days, retry]);

  const candles = useMemo(() => normalizeOhlcData(rawData), [rawData]);
  const selectedTimeframe = TIMEFRAMES.find(
    (timeframe) => timeframe.days === days,
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || loading || error || !candles.length) return undefined;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: "#151C2C" },
        textColor: "#94A3B8",
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
      },
      grid: {
        vertLines: { color: "rgba(38, 50, 71, 0.65)" },
        horzLines: { color: "rgba(38, 50, 71, 0.65)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "#94A3B8", labelBackgroundColor: "#6366F1" },
        horzLine: { color: "#94A3B8", labelBackgroundColor: "#6366F1" },
      },
      rightPriceScale: { borderColor: "#263247" },
      timeScale: {
        borderColor: "#263247",
        timeVisible: days === "1" || days === "7" || days === "30",
        secondsVisible: false,
        tickMarkFormatter: (time) => formatCandleTime(time, days),
      },
      localization: {
        priceFormatter: (value) => formatPrice(value, currency),
        timeFormatter: (time) => formatCandleTime(time, days),
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#22C55E",
      downColor: "#EF4444",
      borderUpColor: "#22C55E",
      borderDownColor: "#EF4444",
      wickUpColor: "#22C55E",
      wickDownColor: "#EF4444",
    });
    candleSeries.setData(candles);
    chart.timeScale().fitContent();

    setActiveCandle(toCandleSummary(candles[candles.length - 1], days));

    const handleCrosshairMove = (parameter) => {
      if (!parameter.time) return;
      const candle = parameter.seriesData.get(candleSeries);
      if (candle)
        setActiveCandle(
          toCandleSummary({ ...candle, time: parameter.time }, days),
        );
    };
    chart.subscribeCrosshairMove(handleCrosshairMove);

    const resizeChart = () => {
      if (container.clientWidth > 0 && container.clientHeight > 0) {
        chart.resize(container.clientWidth, container.clientHeight);
      }
    };
    let resizeObserver;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(resizeChart);
      resizeObserver.observe(container);
    } else {
      window.addEventListener("resize", resizeChart);
    }

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resizeChart);
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      chart.remove();
    };
  }, [candles, currency, days, error, loading]);

  return (
    <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Price history</h2>
          <p className="mt-1 text-xs text-muted">
            OHLC data ·{" "}
            {selectedTimeframe?.granularity || "automatic granularity"}
          </p>
        </div>
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Candlestick timeframe"
        >
          {TIMEFRAMES.map((timeframe) => (
            <button
              key={timeframe.days}
              type="button"
              onClick={() => setDays(timeframe.days)}
              aria-pressed={days === timeframe.days}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${days === timeframe.days ? "border-accent bg-accent text-white" : "border-line text-muted hover:text-foreground"}`}
            >
              {timeframe.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <CandleSkeleton />
      ) : error ? (
        <div className="grid h-[340px] place-items-center px-4 text-center">
          <div>
            <p className="text-sm text-negative">{error}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-3 text-sm font-medium text-accent underline"
            >
              Retry
            </button>
          </div>
        </div>
      ) : !candles.length ? (
        <div className="grid h-[340px] place-items-center text-center text-sm text-muted">
          No valid OHLC data is available for this timeframe.
        </div>
      ) : (
        <>
          <div
            ref={containerRef}
            className="h-[340px] min-w-0 overflow-hidden rounded-xl"
            role="img"
            aria-label={`Candlestick chart for ${coinId}, ${selectedTimeframe?.label}`}
          />
          {activeCandle && (
            <div
              className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-5"
              aria-live="polite"
            >
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-muted">Candle time</p>
                <p className="mt-1 text-sm font-medium">
                  {activeCandle.timeLabel}
                </p>
              </div>
              {[
                ["Open", activeCandle.open],
                ["High", activeCandle.high],
                ["Low", activeCandle.low],
                ["Close", activeCandle.close],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-muted">{label}</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">
                    {formatPrice(value, currency)}
                  </p>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-right text-xs text-muted">
            Trading volume is not provided by this OHLC endpoint. Charts by{" "}
            <a
              href="https://www.tradingview.com/"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              TradingView Lightweight Charts™
            </a>{" "}
            · Copyright © 2025 TradingView, Inc.
          </p>
        </>
      )}
    </section>
  );
};

export default CoinCandlestickChart;
