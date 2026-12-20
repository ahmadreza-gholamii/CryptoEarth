export const isValidHolding = (holding) =>
  Boolean(
    holding &&
    typeof holding.coinId === "string" &&
    holding.coinId.length > 0 &&
    holding.coinId.trim() === holding.coinId &&
    Number.isFinite(holding.quantity) &&
    holding.quantity > 0 &&
    Number.isFinite(holding.averagePurchasePrice) &&
    holding.averagePurchasePrice >= 0 &&
    Number.isFinite(holding.quantity * holding.averagePurchasePrice),
  );

export const sanitizeHoldings = (value) => {
  if (!Array.isArray(value)) return { holdings: [], invalid: true };

  const seen = new Set();
  const holdings = [];
  let invalid = false;

  value.forEach((holding) => {
    if (!isValidHolding(holding) || seen.has(holding.coinId)) {
      invalid = true;
      return;
    }

    if (
      Object.keys(holding).some(
        (key) => !["coinId", "quantity", "averagePurchasePrice"].includes(key),
      )
    )
      invalid = true;

    seen.add(holding.coinId);
    holdings.push({
      coinId: holding.coinId,
      quantity: holding.quantity,
      averagePurchasePrice: holding.averagePurchasePrice,
    });
  });

  return { holdings, invalid };
};

const sumFinite = (values) => {
  let total = 0;
  for (const value of values) {
    if (!Number.isFinite(value) || !Number.isFinite(total + value)) return null;
    total += value;
  }
  return total;
};

export const calculatePortfolio = (holdings, marketsById) => {
  const assets = holdings.map((holding) => {
    const market = marketsById[holding.coinId];
    const currentPrice = Number.isFinite(market?.current_price)
      ? market.current_price
      : null;
    const investedValue = holding.quantity * holding.averagePurchasePrice;
    const currentValue =
      currentPrice === null
        ? null
        : Number.isFinite(holding.quantity * currentPrice)
          ? holding.quantity * currentPrice
          : null;
    const profitLoss =
      currentValue === null
        ? null
        : Number.isFinite(currentValue - investedValue)
          ? currentValue - investedValue
          : null;

    return {
      ...holding,
      name: market?.name || holding.coinId,
      symbol: market?.symbol || "",
      image: market?.image || "",
      currentPrice,
      currentValue,
      investedValue,
      profitLoss,
      returnPercentage:
        investedValue > 0 &&
        profitLoss !== null &&
        Number.isFinite((profitLoss / investedValue) * 100)
          ? (profitLoss / investedValue) * 100
          : null,
    };
  });

  const allPricesAvailable = assets.every(
    (asset) => asset.currentValue !== null && asset.profitLoss !== null,
  );
  const totalInvested = sumFinite(assets.map((asset) => asset.investedValue));
  const totalCurrentValue = allPricesAvailable
    ? sumFinite(assets.map((asset) => asset.currentValue))
    : null;
  const calculatedProfitLoss =
    totalCurrentValue !== null && totalInvested !== null
      ? totalCurrentValue - totalInvested
      : null;
  const totalProfitLoss = Number.isFinite(calculatedProfitLoss)
    ? calculatedProfitLoss
    : null;

  return {
    assets,
    totalInvested,
    totalCurrentValue,
    totalProfitLoss,
    returnPercentage:
      totalInvested > 0 &&
      totalProfitLoss !== null &&
      Number.isFinite((totalProfitLoss / totalInvested) * 100)
        ? (totalProfitLoss / totalInvested) * 100
        : null,
    missingPriceCount: assets.filter((asset) => asset.currentValue === null)
      .length,
  };
};
