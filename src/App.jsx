import { lazy, Suspense } from "react";

import HomePage from "./Components/Template/HomePage";
import Footer from "./Components/Modules/Footer";

const CoinDetailsPage = lazy(
  () => import("./Components/Template/CoinDetailsPage"),
);
const PortfolioPage = lazy(() => import("./Components/Template/PortfolioPage"));
const AnalyticsPage = lazy(() => import("./Components/Template/AnalyticsPage"));

const coinRoute = window.location.pathname.match(/^\/coin\/([^/]+)\/?$/);
const watchlistRoute = /^\/watchlist\/?$/.test(window.location.pathname);
const portfolioRoute = /^\/portfolio\/?$/.test(window.location.pathname);
const analyticsRoute = /^\/analytics\/?$/.test(window.location.pathname);

const App = () => {
  if (coinRoute) {
    let coinId;
    try {
      coinId = decodeURIComponent(coinRoute[1]);
    } catch {
      coinId = "";
    }
    return coinId ? (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm text-muted">
            Loading coin details…
          </div>
        }
      >
        <CoinDetailsPage coinId={coinId} />
      </Suspense>
    ) : (
      <NotFoundPage />
    );
  }

  if (watchlistRoute) return <HomePage watchlistView />;
  if (portfolioRoute) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm text-muted">
            Loading portfolio…
          </div>
        }
      >
        <PortfolioPage />
      </Suspense>
    );
  }
  if (analyticsRoute) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm text-muted">
            Loading analytics…
          </div>
        }
      >
        <AnalyticsPage />
      </Suspense>
    );
  }
  if (window.location.pathname !== "/") return <NotFoundPage />;

  return <HomePage />;
};

const NotFoundPage = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="grid flex-1 place-items-center px-4 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Page not found</h1>
          <a
            href="/"
            className="mt-4 inline-flex text-sm text-accent hover:underline"
          >
            Back to CryptoEarth
          </a>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default App;
