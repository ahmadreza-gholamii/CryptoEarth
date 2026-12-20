const BASE_URL = (
  import.meta.env.VITE_COINGECKO_API_URL || "/coingecko"
).replace(/\/$/, "");
const DEMO_API_KEY = import.meta.env.VITE_COINGECKO_API_KEY;
const CACHE_TIME = 60_000;
const cache = new Map();
const pendingRequests = new Map();
let rateLimitUntil = 0;
let rateLimitAttempts = 0;
const SUPPORTED_OHLC_DAYS = new Set(["1", "7", "30", "90", "365"]);

const getRetryAfterSeconds = (response) => {
  const header = response.headers.get("retry-after");
  if (!header) return 0;
  if (Number.isFinite(Number(header))) return Math.max(0, Number(header));

  const retryDate = Date.parse(header);
  return Number.isNaN(retryDate)
    ? 0
    : Math.max(0, Math.ceil((retryDate - Date.now()) / 1000));
};

const createRateLimitError = (seconds) => {
  const error = new Error(
    `CoinGecko rate limit reached. Wait about ${seconds} seconds, then retry.`,
  );
  error.status = 429;
  error.retryAfter = seconds;
  return error;
};

const buildUrl = (path, params = {}) => {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "")
      url.searchParams.set(key, value);
  });
  return url.toString();
};

const abortError = () => {
  const error = new Error("The request was cancelled.");
  error.name = "AbortError";
  return error;
};

const subscribeToRequest = (entry, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }

    entry.subscribers += 1;
    let settled = false;
    const release = () => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      entry.subscribers -= 1;
      if (!entry.done && entry.subscribers === 0) {
        globalThis.setTimeout(() => {
          if (!entry.done && entry.subscribers === 0) entry.controller.abort();
        }, 0);
      }
    };
    const onAbort = () => {
      release();
      reject(abortError());
    };

    signal?.addEventListener("abort", onAbort, { once: true });
    entry.promise.then(
      (data) => {
        if (settled) return;
        release();
        resolve(data);
      },
      (error) => {
        if (settled) return;
        release();
        reject(error);
      },
    );
  });

const request = async (path, params = {}, options = {}) => {
  const cacheKey = buildUrl(path, params);
  const cached = cache.get(cacheKey);
  if (!options.force && cached && Date.now() - cached.time < CACHE_TIME)
    return cached.data;
  if (Date.now() < rateLimitUntil) {
    throw createRateLimitError(Math.ceil((rateLimitUntil - Date.now()) / 1000));
  }

  let entry = pendingRequests.get(cacheKey);
  if (!entry) {
    const controller = new AbortController();
    const headers = DEMO_API_KEY ? { "x-cg-demo-api-key": DEMO_API_KEY } : {};
    entry = { controller, subscribers: 0, done: false, promise: null };
    entry.promise = (async () => {
      let response;
      try {
        response = await fetch(buildUrl(path, params), {
          signal: controller.signal,
          headers: { ...headers, ...options.headers },
        });
      } catch (requestError) {
        if (requestError.name === "AbortError") throw requestError;
        throw new Error(
          "Could not reach CoinGecko. Check your connection or API key and try again.",
        );
      }

      if (response.status === 429) {
        const now = Date.now();
        if (now >= rateLimitUntil) rateLimitAttempts += 1;
        const exponentialDelay = Math.min(
          30 * 2 ** (rateLimitAttempts - 1),
          300,
        );
        const retryAfter = Math.max(
          exponentialDelay,
          getRetryAfterSeconds(response),
        );
        rateLimitUntil = Math.max(rateLimitUntil, now + retryAfter * 1000);
        throw createRateLimitError(Math.ceil((rateLimitUntil - now) / 1000));
      }
      if (!response.ok) {
        const error = new Error(
          `CoinGecko request failed (${response.status}).`,
        );
        error.status = response.status;
        throw error;
      }

      const data = await response.json();
      if (Date.now() >= rateLimitUntil) {
        rateLimitAttempts = 0;
        rateLimitUntil = 0;
      }
      cache.set(cacheKey, { data, time: Date.now() });
      return data;
    })().then(
      (data) => {
        entry.done = true;
        pendingRequests.delete(cacheKey);
        return data;
      },
      (error) => {
        entry.done = true;
        pendingRequests.delete(cacheKey);
        throw error;
      },
    );
    pendingRequests.set(cacheKey, entry);
  }

  return subscribeToRequest(entry, options.signal);
};

export const getMarkets = (currency = "usd", page = 1, signal, perPage = 20) =>
  request(
    "/coins/markets",
    {
      vs_currency: String(currency).toLowerCase(),
      order: "market_cap_desc",
      per_page: perPage,
      page,
      sparkline: true,
      locale: "en",
      price_change_percentage: "24h",
    },
    { signal },
  );

export const getMarketsByIds = (ids, currency = "usd", signal) => {
  if (!ids.length) return Promise.resolve([]);
  return request(
    "/coins/markets",
    {
      vs_currency: String(currency).toLowerCase(),
      ids: [...ids].sort().join(","),
      order: "market_cap_desc",
      per_page: Math.min(ids.length, 250),
      page: 1,
      sparkline: false,
      locale: "en",
      price_change_percentage: "24h",
    },
    { signal },
  );
};

export const searchCoins = (query, signal) =>
  request("/search", { query }, { signal });

export const getTrending = (signal) =>
  request("/search/trending", {}, { signal });

export const getGlobal = (signal) => request("/global", {}, { signal });

export const getCoin = (id, signal) =>
  request(
    `/coins/${encodeURIComponent(id)}`,
    {
      localization: false,
      tickers: false,
      market_data: true,
      community_data: false,
      developer_data: false,
      sparkline: false,
    },
    { signal },
  );

export const getCoinChart = (id, currency = "usd", days = 7, signal) =>
  request(
    `/coins/${encodeURIComponent(id)}/market_chart`,
    {
      vs_currency: String(currency).toLowerCase(),
      days,
    },
    { signal },
  );

export const getCoinOhlc = (id, currency = "usd", days = "7", signal) => {
  const timeframe = String(days);
  if (!SUPPORTED_OHLC_DAYS.has(timeframe)) {
    return Promise.reject(new Error("Unsupported OHLC timeframe."));
  }

  return request(
    `/coins/${encodeURIComponent(id)}/ohlc`,
    {
      vs_currency: String(currency).toLowerCase(),
      days: timeframe,
    },
    { signal },
  );
};

export { buildUrl };
