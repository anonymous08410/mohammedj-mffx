# Deployment Guide — G10 Macro Intelligence Dashboard

This repository contains a static frontend and a separate Node.js backend. The frontend loads the source-verified data API configured in \`dashboardApp.js\`.

## Requirements

- Node.js 18 or later.
- GitHub Pages or another static host for the frontend.
- Render, Railway, a VPS or another Node host for the API backend.

## 1. Test locally

\`\`\`bash
npm install
npm test
\`\`\`

The test suite uses mocked provider responses. It validates parsing, G10 coverage, employment-rate/CPS data handling, CFTC Legacy/TFF parsing, indicator provenance and stale-feed behavior. It does not prove that third-party APIs are currently available or that your optional provider keys work.

## 2. Configure provider credentials

Copy \`.env.example\` to \`.env\` for local development, or add these values as environment variables in your backend host:

| Variable | Purpose |
|---|---|
| \`FRED_API_KEY\` | U.S. PCE, Treasury/TIPS yields and unemployment claims |
| \`BLS_API_KEY\` | Optional registered BLS v2 access with higher API limits |
| \`TWELVEDATA_API_KEY\` | FX/asset quotes and on-demand hourly historical reactions |
| \`FMP_API_KEY\` | Economic calendar |
| \`FINNHUB_API_KEY\` | Forex news |
| \`GEMINI_API_KEY\` | Optional statement summaries based on fetched official central-bank text |
| \`PORT\` | Hosted backend port (usually injected by the host) |
| \`DATA_SNAPSHOT_DIR\` | Optional persistent folder for daily snapshots |

BIS, OECD, Frankfurter and public CFTC data are fetched without private keys. BLS public API v1 works without registration but has lower request limits; a registered BLS v2 key is optional. Provider plan restrictions may limit calendar, news, quotes or intraday-history access.

Never commit real API keys to GitHub.

## 3. Start the backend

\`\`\`bash
npm start
\`\`\`

Check:

- \`http://localhost:5000/api/health\`
- \`http://localhost:5000/api/dashboard\`

The initial source refresh runs on startup. Market quotes and news are checked every 15 minutes; FRED and calendar hourly; OECD employment/participation and CFTC positioning every six hours; BLS labour twice daily. Core BIS/OECD macro feeds are polled by the main refresh cycle. Economic-statistics values still change only when their providers publish new observations.

## 4. Deploy the backend

For Render or a similar Node host:

1. Create a Web Service from this repository.
2. Use the repository root as the service root.
3. Set build command to \`npm install\`.
4. Set start command to \`npm start\`.
5. Add the selected provider credentials as environment variables.
6. Deploy, then inspect \`/api/health\` and \`/api/dashboard\`.

A successful HTTP response does not mean all optional integrations are configured. The Data Quality workspace lists each feed's status and any errors.

## 5. Configure the frontend API URL

Set \`MACRO_API_BASE\` in the page environment if supported, or update the API base constant in \`dashboardApp.js\` to the deployed backend origin.

For local work, use \`http://localhost:5000\`.

## 6. Publish the frontend

1. Open repository **Settings → Pages**.
2. Select the intended publication branch and folder.
3. Save and wait for GitHub Pages to publish.
4. Check the nine-tab terminal and Data Quality workspace.

Publishing the static frontend does not deploy the backend unless the backend host has its own auto-deploy integration. Do not merge the draft upgrade PR or change the live branch until the branch has been reviewed and provider keys have been configured.

## Data coverage and known limits

| Indicator | Current automated coverage |
|---|---|
| Policy rates | BIS main policy rate, all 10 G10 |
| CPI/HICP | OECD national headline CPI and euro-area HICP |
| Unemployment | OECD harmonised monthly, 10 G10 |
| Employment rate / participation | OECD harmonised quarterly series, 10 G10 |
| U.S. labour | BLS CPS, NFP/payrolls, earnings, weekly hours and JOLTS series; ADP not connected |
| GDP | OECD real GDP YoY, 10 G10 |
| Nominal yields | OECD monthly 10Y, 10 G10; U.S. 2Y/10Y/30Y via FRED |
| Real yields / breakevens | U.S. 5Y/10Y TIPS and breakevens via FRED |
| PCE / Core PCE | U.S. BEA series via FRED |
| COT | CFTC TFF plus Legacy, futures-only reports |
| FX / intermarket quotes | Twelve Data; symbol coverage depends on plan |
| Calendar | FMP economic releases; account-plan access applies |
| News | Finnhub forex headlines |
| Intraday release reaction | On-demand Twelve Data hourly candles; history-plan access applies |

The G10 2Y yield cells outside the U.S., market-implied policy-rate probabilities, ADP, and many country-specific CPI/PPI/wage/PMI series remain unavailable until a validated feed is configured. These fields are intentionally not populated with sample data.

Official CPI, labour, GDP and yield observations are published on their own schedules. Polling more frequently does not make them real-time.

## Troubleshooting

- Inspect \`/api/health\` and the Data Quality workspace.
- \`LIVE\` means a dated source observation was received.
- \`STALE\` means a previously verified value was retained after a feed failure.
- \`UNVERIFIED\` means no validated observation is available for that metric.
- Check provider credentials and plan permissions if a feed reports \`not_configured\`, \`error\` or \`partial\`.
- Verify observation/reference periods as well as the retrieval time.

See [README.md](./README.md) for source definitions and complete feature notes.
