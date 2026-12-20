# CryptoEarth

CryptoEarth is a responsive cryptocurrency dashboard built around live CoinGecko market data. It brings market discovery, coin research, a personal watchlist, portfolio tracking, and historical analytics into one focused interface.

## Features

- **Markets:** Global market overview, trending assets, gainers and losers, searchable and sortable coin table, pagination, and watchlist controls.
- **Coin details:** Live price and market statistics, project links, price history, and OHLC candlestick charts.
- **Watchlist:** Save coins locally and review their latest available market data.
- **Portfolio:** Track quantities and average purchase prices, with live valuation and profit/loss calculations.
- **Analytics:** Historical market capitalization and trading volume, normalized performance comparisons for up to three coins, and portfolio allocation.
- **Responsive interface:** Dark theme, keyboard-friendly controls, and motion that respects reduced-motion preferences.

All financial figures and charts use CoinGecko responses; the application does not generate market data.

## Technology

- React 19 and Vite
- Tailwind CSS 4
- Recharts and TradingView Lightweight Charts
- Motion for React
- Lucide React and React Hot Toast
- Native `fetch` with shared request caching and deduplication

## Run locally

**Requirements:** Node.js `^20.19.0` or `>=22.12.0` and npm.

```bash
npm install
```

Create a local environment file from the example:

```bash
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

The default API URL uses the Vite development proxy. A CoinGecko Demo API key is optional:

```dotenv
VITE_COINGECKO_API_URL=/coingecko
VITE_COINGECKO_API_KEY=
```

Start the development server:

```bash
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Build and deployment

Create and preview a production build:

```bash
npm run build
npm run preview
```

The production files are written to `dist/`. Deploy that directory to a static host. Configure a single-page-app fallback so direct visits and refreshes work for `/coin/:id`, `/watchlist`, `/portfolio`, and `/analytics`.

The `/coingecko` proxy in `vite.config.js` is for local development. Production deployments should configure the equivalent proxy on their hosting platform or server. Vite `VITE_` variables are included in browser code and are **not secrets**; never put a private or Pro API key in them. CoinGecko may rate-limit requests depending on the API plan.

## Data and privacy

- Market data is requested from CoinGecko endpoints for markets, global statistics, search, trending assets, coin details, market charts, and OHLC charts.
- Watchlist IDs and portfolio holdings are saved in browser `localStorage`; no account or backend is used.
- API responses are cached in memory to reduce duplicate requests.

## Project structure

```text
src/
  Components/
    Modules/     Shared UI, search, charts, and navigation
    Template/    Market, coin, portfolio, and analytics pages
  Services/      CoinGecko API and financial data helpers
  App.jsx        Page routing
  global.css     Tailwind theme and global styles
```
