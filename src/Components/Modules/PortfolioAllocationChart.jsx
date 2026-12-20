import { useMemo } from "react";
import { useReducedMotion } from "motion/react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

const CHART_COLORS = [
  "#6366F1",
  "#22C55E",
  "#38BDF8",
  "#F59E0B",
  "#EC4899",
  "#A78BFA",
  "#14B8A6",
];

const formatMoney = (value) => {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
};

const PortfolioAllocationChart = ({
  assets = [],
  missingPriceCount = 0,
  loading = false,
  error = "",
}) => {
  const shouldReduceMotion = useReducedMotion();
  const allocation = useMemo(
    () =>
      assets.filter(
        (asset) =>
          Number.isFinite(asset.currentValue) && asset.currentValue > 0,
      ),
    [assets],
  );
  const totalValue = allocation.reduce(
    (total, asset) => total + asset.currentValue,
    0,
  );

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="mb-3">
        <h2 className="font-semibold">Portfolio allocation</h2>
        <p className="mt-1 text-xs text-muted">
          Based on current value
          {missingPriceCount
            ? `; excludes ${missingPriceCount} unpriced ${missingPriceCount === 1 ? "asset" : "assets"}`
            : ""}
          .
        </p>
      </div>
      {loading ? (
        <div className="h-56 animate-pulse rounded-lg bg-line/60" />
      ) : error ? (
        <div className="grid h-56 place-items-center px-4 text-center text-sm text-negative">
          {error}
        </div>
      ) : allocation.length ? (
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(180px,1fr)_minmax(140px,0.9fr)]">
          <div className="h-56 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={allocation}
                  dataKey="currentValue"
                  nameKey="name"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={2}
                  stroke="none"
                  isAnimationActive={!shouldReduceMotion}
                  animationDuration={220}
                >
                  {allocation.map((asset, index) => (
                    <Cell
                      key={asset.coinId}
                      fill={CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [
                    formatMoney(Number(value)),
                    "Current value",
                  ]}
                  contentStyle={{
                    background: "#151C2C",
                    border: "1px solid #263247",
                    borderRadius: 12,
                  }}
                  itemStyle={{ color: "#F1F5F9" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-2">
            {allocation.map((asset, index) => {
              const percentage =
                totalValue > 0 ? (asset.currentValue / totalValue) * 100 : 0;
              return (
                <li
                  key={asset.coinId}
                  className="flex min-w-0 items-center gap-2 text-sm"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        CHART_COLORS[index % CHART_COLORS.length],
                    }}
                  />
                  <span className="min-w-0 flex-1 truncate">{asset.name}</span>
                  <span className="tabular-nums text-muted">
                    {percentage.toFixed(1)}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="grid h-56 place-items-center rounded-xl border border-dashed border-line text-center text-sm text-muted">
          Add assets with available market prices to see allocation.
        </div>
      )}
    </section>
  );
};

export default PortfolioAllocationChart;
