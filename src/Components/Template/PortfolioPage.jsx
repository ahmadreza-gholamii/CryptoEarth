import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import toast from "react-hot-toast";

import { getMarketsByIds } from "../../Services/API";
import {
  calculatePortfolio,
  isValidHolding,
  sanitizeHoldings,
} from "../../Services/Portfolio";
import GlobalSearch from "../Modules/GlobalSearch";
import Header from "../Modules/Header";
import Footer from "../Modules/Footer";
import PageMotion from "../Modules/Motion";
import PortfolioAllocationChart from "../Modules/PortfolioAllocationChart";

const STORAGE_KEY = "CryptoEarth-portfolio";
const CURRENCY = "USD";

const formatMoney = (value) => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
};

const formatSignedMoney = (value) => {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${formatMoney(value)}`;
};

const formatQuantity = (value) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 8,
  }).format(value);

const formatPercentage = (value) =>
  Number.isFinite(value) ? `${value > 0 ? "+" : ""}${value.toFixed(2)}%` : "—";

const readPortfolio = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { holdings: [], invalid: false };
    return sanitizeHoldings(JSON.parse(stored));
  } catch {
    return { holdings: [], invalid: true };
  }
};

const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse rounded-lg bg-line/60 ${className}`} />
);

const MetricCard = ({ label, value, change, loading }) => (
  <section className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
    <p className="text-xs font-medium text-muted">{label}</p>
    {loading ? (
      <Skeleton className="mt-3 h-7 w-32" />
    ) : (
      <MetricValue value={value} change={change} />
    )}
  </section>
);

const MetricValue = ({ value, change }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.p
      key={value}
      initial={shouldReduceMotion ? false : { opacity: 0.65 }}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: "easeOut" }}
      className={`mt-2 truncate text-xl font-semibold tabular-nums sm:text-2xl ${change == null ? "text-foreground" : change >= 0 ? "text-positive" : "text-negative"}`}
    >
      {value}
    </motion.p>
  );
};

const HoldingModal = ({ mode, holding, onClose, onSave }) => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedCoin, setSelectedCoin] = useState(holding || null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quantity, setQuantity] = useState(
    holding ? String(holding.quantity) : "",
  );
  const [purchasePrice, setPurchasePrice] = useState(
    holding ? String(holding.averagePurchasePrice) : "",
  );
  const [validationError, setValidationError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const parsedQuantity = Number(quantity);
    const parsedPurchasePrice = Number(purchasePrice);

    if (!selectedCoin) {
      setValidationError("Choose a cryptocurrency first.");
      return;
    }

    const nextHolding = {
      coinId: selectedCoin.coinId || selectedCoin.id,
      quantity: parsedQuantity,
      averagePurchasePrice: parsedPurchasePrice,
    };

    if (!isValidHolding(nextHolding)) {
      setValidationError(
        "Enter a quantity above zero and a valid purchase price in USD.",
      );
      return;
    }

    if (onSave(nextHolding)) onClose();
  };

  return (
    <>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
        className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-canvas/80 p-4 backdrop-blur-sm"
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
          className="my-auto w-full max-w-lg rounded-2xl border border-line bg-card p-5 shadow-2xl sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="holding-modal-title"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-accent">
                {mode === "add" ? "Portfolio" : "Edit holding"}
              </p>
              <h2
                id="holding-modal-title"
                className="mt-1 text-xl font-semibold"
              >
                {mode === "add" ? "Add an asset" : "Update holding"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-foreground"
            >
              <X size={17} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <span className="mb-2 block text-sm font-medium">
                Cryptocurrency
              </span>
              {selectedCoin ? (
                <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3">
                  {selectedCoin.image || selectedCoin.thumb ? (
                    <img
                      src={selectedCoin.image || selectedCoin.thumb}
                      alt=""
                      className="coin-logo h-9 w-9 rounded-full"
                    />
                  ) : (
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-line text-xs font-semibold text-muted">
                      {selectedCoin.symbol?.slice(0, 2).toUpperCase() || "?"}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {selectedCoin.name || selectedCoin.coinId}
                    </span>
                    <span className="block text-xs uppercase text-muted">
                      {selectedCoin.symbol}
                    </span>
                  </span>
                  {mode === "add" && (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="text-sm font-medium text-accent hover:underline"
                    >
                      Change
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="flex h-12 w-full items-center gap-2 rounded-xl border border-line bg-canvas px-3 text-left text-sm text-muted hover:border-accent/60 hover:text-foreground"
                >
                  <Plus size={16} /> Search for a cryptocurrency
                </button>
              )}
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-medium">
                Quantity owned
              </span>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="e.g. 0.5"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm outline-none focus:border-accent"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium">
                Average purchase price (USD)
              </span>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={purchasePrice}
                onChange={(event) => setPurchasePrice(event.target.value)}
                placeholder="e.g. 42000"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm outline-none focus:border-accent"
              />
              <span className="mt-1.5 block text-xs text-muted">
                Enter your average cost per coin in USD.
              </span>
            </label>

            {validationError && (
              <p role="alert" className="text-sm text-negative">
                {validationError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent/90"
              >
                {mode === "add" ? "Add asset" : "Save changes"}
              </button>
            </div>
          </form>
        </motion.section>
      </motion.div>

      <GlobalSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={(coin) => setSelectedCoin(coin)}
      />
    </>
  );
};

const DeleteConfirmation = ({ name, onCancel, onConfirm }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
      className="fixed inset-0 z-50 grid place-items-center bg-canvas/80 p-4 backdrop-blur-sm"
      role="presentation"
    >
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: shouldReduceMotion ? 0 : 5, scale: 1 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.18,
          ease: "easeOut",
        }}
        className="w-full max-w-sm rounded-2xl border border-line bg-card p-5 shadow-2xl"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
      >
        <h2 id="delete-title" className="text-lg font-semibold">
          Remove asset?
        </h2>
        <p id="delete-description" className="mt-2 text-sm text-muted">
          Remove {name} and its holding details from your portfolio?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-line px-4 py-2 text-sm text-muted hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-negative px-4 py-2 text-sm font-semibold text-white hover:bg-negative/90"
          >
            Remove
          </button>
        </div>
      </motion.section>
    </motion.div>
  );
};

const PortfolioPage = () => {
  const shouldReduceMotion = useReducedMotion();
  const [initialPortfolio] = useState(readPortfolio);
  const [holdings, setHoldings] = useState(initialPortfolio.holdings);
  const [storageError, setStorageError] = useState("");
  const [marketsById, setMarketsById] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (!initialPortfolio.invalid) return;
    toast.error("Invalid saved portfolio data was reset.", {
      id: "portfolio-invalid-data",
    });
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(initialPortfolio.holdings),
      );
    } catch {
      setStorageError("Portfolio data cannot be saved in this browser.");
    }
  }, [initialPortfolio]);

  const idsKey = useMemo(
    () =>
      JSON.stringify(
        [...new Set(holdings.map((holding) => holding.coinId))].sort(),
      ),
    [holdings],
  );

  useEffect(() => {
    const ids = JSON.parse(idsKey);
    if (!ids.length) {
      setMarketsById({});
      setError("");
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    setMarketsById({});

    getMarketsByIds(ids, CURRENCY.toLowerCase(), controller.signal)
      .then((markets) => {
        const nextMarkets = Object.fromEntries(
          (Array.isArray(markets) ? markets : []).map((market) => [
            market.id,
            market,
          ]),
        );
        setMarketsById(nextMarkets);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [idsKey, retry]);

  const portfolio = useMemo(
    () => calculatePortfolio(holdings, marketsById),
    [holdings, marketsById],
  );

  const marketStatus = error
    ? { label: "Unavailable", className: "text-negative" }
    : loading
      ? { label: "Updating", className: "text-muted" }
      : holdings.length
        ? { label: "Prices loaded", className: "text-positive" }
        : { label: "Not requested", className: "text-muted" };

  const persistHoldings = (nextHoldings) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextHoldings));
      setHoldings(nextHoldings);
      setStorageError("");
      return true;
    } catch {
      setStorageError("Portfolio data cannot be saved in this browser.");
      toast.error("Your portfolio could not be saved.");
      return false;
    }
  };

  const saveHolding = (nextHolding) => {
    const existing = modal?.mode === "edit";
    if (
      !existing &&
      holdings.some((holding) => holding.coinId === nextHolding.coinId)
    ) {
      toast.error(
        "This cryptocurrency is already in your portfolio. Edit its existing holding instead.",
      );
      return false;
    }

    const nextHoldings = existing
      ? holdings.map((holding) =>
          holding.coinId === nextHolding.coinId ? nextHolding : holding,
        )
      : [...holdings, nextHolding];

    if (!persistHoldings(nextHoldings)) return false;
    toast.success(
      existing
        ? "Portfolio holding updated."
        : "Asset added to your portfolio.",
    );
    return true;
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (
      persistHoldings(
        holdings.filter((holding) => holding.coinId !== deleteTarget.coinId),
      )
    ) {
      toast.success(`${deleteTarget.name} removed from your portfolio.`);
    }
    setDeleteTarget(null);
  };

  const metrics = [
    { label: "Total balance", value: formatMoney(portfolio.totalCurrentValue) },
    { label: "Total invested", value: formatMoney(portfolio.totalInvested) },
    {
      label: "Total profit / loss",
      value: formatSignedMoney(portfolio.totalProfitLoss),
      change: portfolio.totalProfitLoss,
    },
    {
      label: "Overall return",
      value: formatPercentage(portfolio.returnPercentage),
      change: portfolio.returnPercentage,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <Header portfolioActive />
      <PageMotion className="mx-auto w-full max-w-300 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-sm font-medium text-accent">
              Your investments
            </p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Portfolio
            </h1>
            <p className="mt-2 text-sm text-muted">
              Track your holdings and performance using live market prices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal({ mode: "add" })}
            className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-accent/90 sm:self-auto"
          >
            <Plus size={17} /> Add asset
          </button>
        </section>

        {(error || storageError) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative">
            <span>{error || storageError}</span>
            {error && (
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
                className="font-semibold underline"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map((metric) => (
            <MetricCard
              key={metric.label}
              {...metric}
              loading={loading && holdings.length > 0}
            />
          ))}
        </section>

        {portfolio.missingPriceCount > 0 && !loading && !error && (
          <p className="mb-5 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-muted">
            Live prices are unavailable for {portfolio.missingPriceCount}{" "}
            {portfolio.missingPriceCount === 1 ? "asset" : "assets"}. Portfolio
            totals are hidden until all current prices are available.
          </p>
        )}

        <div className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
          <PortfolioAllocationChart
            assets={portfolio.assets}
            missingPriceCount={portfolio.missingPriceCount}
            loading={loading}
            error={error}
          />
          <section className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/10 text-accent">
                <BriefcaseBusiness size={18} />
              </span>
              <div>
                <h2 className="font-semibold">Portfolio snapshot</h2>
                <p className="mt-0.5 text-xs text-muted">
                  {holdings.length} {holdings.length === 1 ? "asset" : "assets"}{" "}
                  tracked in USD
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-3 text-sm">
                <span className="text-muted">Live market data</span>
                <span className={marketStatus.className}>
                  {marketStatus.label}
                </span>
              </div>
              <p className="text-sm leading-6 text-muted">
                Current value and performance use CoinGecko market prices.
                Purchase amounts stay in this browser and are not sent to an
                account or backend.
              </p>
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="font-semibold">Your assets</h2>
              <p className="mt-1 text-xs text-muted">
                {holdings.length} holdings
              </p>
            </div>
            <span className="text-xs text-muted">All amounts in USD</span>
          </div>

          {!holdings.length ? (
            <div className="px-6 py-14 text-center sm:py-16">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-accent">
                <BriefcaseBusiness size={22} />
              </span>
              <h3 className="mt-4 font-semibold">Your portfolio is empty</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
                Add a cryptocurrency, quantity, and average purchase price to
                start tracking its live value.
              </p>
              <button
                type="button"
                onClick={() => setModal({ mode: "add" })}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent/90"
              >
                <Plus size={16} /> Add your first asset
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3 p-4">
              {holdings.map((holding) => (
                <Skeleton key={holding.coinId} className="h-14 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="grid min-h-40 place-items-center px-5 text-center text-sm text-muted">
              Market values could not be loaded. Your saved holdings are
              unchanged.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                    <th className="px-4 py-3 font-medium">Cryptocurrency</th>
                    <th className="px-3 py-3 text-right font-medium">
                      Quantity
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Avg. buy price
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Current price
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Current value
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      Profit / loss
                    </th>
                    <th className="px-3 py-3 text-right font-medium">Return</th>
                    <th className="px-4 py-3 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {portfolio.assets.map((asset) => (
                      <motion.tr
                        key={asset.coinId}
                        initial={
                          shouldReduceMotion ? false : { opacity: 0, y: 4 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.16,
                          ease: "easeOut",
                        }}
                        className="border-b border-line/70 transition-colors last:border-0 hover:bg-line/20"
                      >
                        <td className="px-4 py-3">
                          <a
                            href={`/coin/${encodeURIComponent(asset.coinId)}`}
                            className="flex min-w-0 items-center gap-3"
                          >
                            {asset.image ? (
                              <img
                                src={asset.image}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="coin-logo h-8 w-8 rounded-full"
                              />
                            ) : (
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-line text-xs font-semibold text-muted">
                                {asset.symbol.slice(0, 2).toUpperCase() || "?"}
                              </span>
                            )}
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">
                                {asset.name}
                              </span>
                              <span className="block text-xs uppercase text-muted">
                                {asset.symbol || asset.coinId}
                              </span>
                            </span>
                          </a>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {formatQuantity(asset.quantity)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {formatMoney(asset.averagePurchasePrice)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {formatMoney(asset.currentPrice)}
                        </td>
                        <td className="px-3 py-3 text-right font-medium tabular-nums">
                          {formatMoney(asset.currentValue)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-medium tabular-nums ${asset.profitLoss == null ? "text-muted" : asset.profitLoss >= 0 ? "text-positive" : "text-negative"}`}
                        >
                          {formatSignedMoney(asset.profitLoss)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-medium tabular-nums ${asset.returnPercentage == null ? "text-muted" : asset.returnPercentage >= 0 ? "text-positive" : "text-negative"}`}
                        >
                          {formatPercentage(asset.returnPercentage)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setModal({ mode: "edit", holding: asset })
                              }
                              aria-label={`Edit ${asset.name}`}
                              className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-line/50 hover:text-foreground"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  coinId: asset.coinId,
                                  name: asset.name,
                                })
                              }
                              aria-label={`Remove ${asset.name}`}
                              className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-negative/10 hover:text-negative"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </section>
      </PageMotion>

      <Footer />
      <AnimatePresence initial={false}>
        {modal && (
          <HoldingModal
            key={`${modal.mode}-${modal.holding?.coinId || "new"}`}
            mode={modal.mode}
            holding={modal.holding}
            onClose={() => setModal(null)}
            onSave={saveHolding}
          />
        )}
        {deleteTarget && (
          <DeleteConfirmation
            key={`delete-${deleteTarget.coinId}`}
            name={deleteTarget.name}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={confirmDelete}
          />
        )}
      </AnimatePresence>
      {loading && (
        <span className="sr-only" role="status">
          <LoaderCircle aria-hidden="true" /> Loading portfolio prices
        </span>
      )}
    </div>
  );
};

export default PortfolioPage;
