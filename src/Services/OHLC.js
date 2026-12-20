export const normalizeOhlcData = (response) => {
  if (!Array.isArray(response)) return [];

  const candles = [];
  let previousTime = 0;

  response.forEach((point) => {
    if (!Array.isArray(point) || point.length < 5) return;
    const [timestamp, open, high, low, close] = point;
    if (![timestamp, open, high, low, close].every(Number.isFinite)) return;
    if (timestamp <= 0 || open <= 0 || high <= 0 || low <= 0 || close <= 0)
      return;
    if (high < Math.max(open, low, close) || low > Math.min(open, high, close))
      return;

    const time = Math.floor(timestamp / 1000);
    if (!Number.isSafeInteger(time) || time <= previousTime) return;

    candles.push({ time, open, high, low, close });
    previousTime = time;
  });

  return candles;
};
