# Deployment Guide — G10 Macro & Forex Dashboard

This repository contains a static GitHub Pages frontend and a separate Node.js backend. The frontend is `index.html`; it calls the backend URL configured in `API_URL` in that file.

## Requirements

- Node.js 18 or later for the backend.
- A GitHub account for the static frontend.
- A Node hosting provider such as Render, Railway or a VPS for the API backend.

## 1. Run the data-pipeline tests locally

```bash
npm install
npm test
```

The tests use mocked source responses. They validate parsing, all-ten-country coverage, the SEK/NOK additions, source periods, 10-year yields, and stale status when a feed fails. They do not test third-party uptime or current upstream values.

## 2. Configure the backend

Copy `.env.example` to `.env` for local development.

Optional variables:

```env
PORT=5000
TWELVEDATA_API_KEY=
GEMINI_API_KEY=
DATA_SNAPSHOT_DIR=
```

- BIS, OECD and Frankfurter data requests do not require API keys.
- `TWELVEDATA_API_KEY` enables the optional XAU/USD price.
- `GEMINI_API_KEY` enables central-bank statement summaries.
- `DATA_SNAPSHOT_DIR` can point daily JSON snapshots to a persistent or temporary directory.

Never commit actual keys to GitHub.

## 3. Start the backend locally

```bash
npm start
```

Check these endpoints:

- `http://localhost:5000/api/health`
- `http://localhost:5000/api/dashboard`

The initial source refresh runs on startup; another refresh is scheduled every 30 minutes.

## 4. Deploy the backend

For Render or a similar Node host:

1. Create a new Web Service from this GitHub repository.
2. Use the repository root as the service root.
3. Set the build command to `npm install`.
4. Set the start command to `npm start`.
5. Add optional environment variables described above.
6. Deploy and wait for the service to report healthy.

The host will usually inject `PORT`; do not hardcode the hosted port.

After deployment, verify `https://YOUR-BACKEND-URL/api/health` and `/api/dashboard`. A `healthy` result requires every core macro feed to return dated data for all ten currencies; `partial` and `degraded` indicate incomplete or failed coverage. Do not assume a successful HTTP response means every indicator is live.

## 5. Point the frontend to the backend

In `index.html`, find the `API_URL` constant and set it to your deployed backend URL, for example:

```js
const API_URL = 'https://YOUR-BACKEND-URL';
```

For local testing, set it to `http://localhost:5000`.

## 6. Deploy the frontend to GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select the branch and folder containing `index.html` (typically `main` and `/ (root)`).
4. Save and wait for GitHub Pages to publish.
5. Open the published site and inspect the **Data Quality** tab.

A frontend commit does not deploy or restart the backend unless the backend host is also configured for automatic deploys.

## 7. Validate after deployment

- The dashboard shows all ten G10 currencies, including SEK and NOK.
- The **Data Quality** tab shows feed-level status, country coverage, source names, reference periods and errors.
- Policy rate, headline CPI, unemployment, real GDP and 10-year government yield are the five core automated macro feeds.
- Two-year yields, core inflation, PPI, wages, PMI, real yields, COT, calendar/news samples and example trading tools remain marked unverified/illustrative until a properly defined source is configured.
- A failed refresh retains the last successfully sourced observation and marks it **STALE**, rather than presenting it as fresh.
- The observation period is not the same as the retrieval timestamp. Official macro series are updated according to their own release calendars.

## Data providers and definitions

| Data | Source | Definition |
|---|---|---|
| Policy rates | BIS Central Bank Policy Rates | Main policy instrument; BIS uses the middle of a target band where applicable unless instructed otherwise |
| Inflation | OECD national CPI and OECD/Eurostat HICP | Euro-area HICP; national headline CPI elsewhere; AU/NZ quarterly |
| Unemployment | OECD Monthly Unemployment Rates | Monthly, age 15+, both sexes, seasonally adjusted |
| GDP | OECD Quarterly National Accounts | Real GDP year-over-year (GY) |
| 10-year yields | OECD Financial Market | Monthly average of 10-year government bond yields |
| FX reference rates | Frankfurter / ECB | Daily reference rates |
| Gold quote | Twelve Data (optional) | XAU/USD quote |

Refresh polling is every 30 minutes; this does not make monthly/quarterly releases real-time. See the [README](./README.md) for current field coverage and source links.
