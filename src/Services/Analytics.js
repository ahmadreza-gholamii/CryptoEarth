export const normalizeHistoricalSeries = (points) => {
  if (!Array.isArray(points)) return [];

  const valuesByTime = new Map();
  points.forEach((point) => {
    if (!Array.isArray(point) || point.length < 2) return;
    const [timestamp, value] = point;
    if (
      !Number.isFinite(timestamp) ||
      !Number.isFinite(value) ||
      timestamp <= 0 ||
      value < 0
    )
      return;

    const time = Math.floor(timestamp / 1000);
    if (!Number.isSafeInteger(time) || time <= 0 || valuesByTime.has(time))
      return;
    valuesByTime.set(time, value);
  });

  return [...valuesByTime]
    .map(([time, value]) => ({ time, value }))
    .sort((left, right) => left.time - right.time);
};

export const buildComparisonData = (coinSeries) => {
  if (!Array.isArray(coinSeries)) return { series: [], data: [] };

  const normalizedSeries = coinSeries
    .map(({ coin, points }) => {
      const historical = normalizeHistoricalSeries(points);
      const baseIndex = historical.findIndex((point) => point.value > 0);
      if (baseIndex < 0) return null;

      const basePrice = historical[baseIndex].value;
      const values = historical
        .slice(baseIndex)
        .map((point) => ({
          time: point.time,
          value: (point.value / basePrice - 1) * 100,
        }))
        .filter((point) => Number.isFinite(point.value));

      return {
        coin,
        values,
        valuesByTime: new Map(values.map((point) => [point.time, point.value])),
      };
    })
    .filter(Boolean)
    .map((series, index) => ({ ...series, key: `series-${index}` }));

  const timestamps = [
    ...new Set(
      normalizedSeries.flatMap((series) =>
        series.values.map((point) => point.time),
      ),
    ),
  ].sort((left, right) => left - right);

  const data = timestamps.map((time) => {
    const point = { time };
    normalizedSeries.forEach((series) => {
      point[series.key] = series.valuesByTime.get(time) ?? null;
    });
    return point;
  });

  return {
    series: normalizedSeries.map(({ coin, key }) => ({ coin, key })),
    data,
  };
};
