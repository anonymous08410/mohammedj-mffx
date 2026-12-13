# G10 Macro Intelligence Dashboard

A source-aware research terminal for the ten major G10 currencies. The redesigned interface uses nine workspaces: Dashboard, Inflation, Labour, Growth & PMI, Rates & Yields, FX & Positioning, Economic Calendar, News, and Data Quality.

## Data integrity policy

A numeric value is shown as **LIVE** only when the backend has a dated observation and provider metadata for that exact indicator. Values without a verified source are withheld and appear as unavailable. A successful refresh attempt is not proof that every series updated.

Each observation keeps its reference period separate from the time it was retrieved. Missing observations, delayed releases, provider errors and optional integrations are surfaced in Data Quality rather than replaced with seeded sample values.

## Automated feeds

| Dataset | Provider | Scope and definition | Refresh check |
|---|---|---|---|
| Main policy rates | BIS Central Bank Policy Rates | 10 G10 economies; BIS-selected main policy instrument | Core refresh cycle |
| Headline inflation | OECD national CPI; OECD/Eurostat HICP | 10 G10 economies; euro area uses HICP; Australia/New Zealand quarterly | Core refresh cycle |
| Unemployment | OECD harmonised monthly unemployment | 10 G10 economies; age 15+, both sexes, seasonally adjusted | Core refresh cycle |
| Real GDP growth | OECD Quarterly National Accounts | 10 G10 economies; real GDP year-over-year (GY) | Core refresh cycle |
| 10-year nominal yields | OECD Financial Market | 10 G10 economies; monthly average government-bond yield | Core refresh cycle |
| Employment rate | OECD employment-population rate | 10 G10 economies; quarterly, ages 15–64, seasonally adjusted | Every 6 hours |
| Labour-force participation | OECD labour force participation | 10 G10 economies; quarterly source series | Every 6 hours |
| U.S. labour releases | U.S. Bureau of Labor Statistics | CPS unemployment/participation/employment-population ratio; establishment payrolls, hourly earnings, weekly hours and JOLTS openings/hires/quits/layoffs | Twice daily |
| U.S. PCE and Core PCE | BEA series via FRED | Headline and core PCE, monthly change and year-over-year change derived from index levels | Hourly |
| U.S. Treasury and TIPS | U.S. Treasury/FRED | 2Y, 10Y and 30Y nominal yields; 5Y and 10Y real yields; 5Y and 10Y breakeven inflation | Hourly |
| U.S. jobless claims | BLS series via FRED | Initial and continuing claims | Hourly |
| Currency-futures positioning | CFTC TFF and Legacy COT | Leveraged funds, asset managers, dealers, commercial, non-commercial and non-reportable net positioning; futures-only reports | Every 6 hours |
| Market quotes | Twelve Data | Configured G10 FX pairs, gold, WTI, DXY, VIX and S&P 500 symbols where supported by the account | Every 15 minutes |
| Economic calendar | Financial Modeling Prep | Actual, estimate/forecast, previous, impact and UTC release time; 60 days of past and 30 days forward | Hourly |
| Forex news | Finnhub | Forex-category headlines, publisher link, publication timestamp; event time is not inferred | Every 15 minutes |
| ECB reference FX rates | Frankfurter / ECB | Daily reference rates; not intraday spot quotes | Core refresh cycle |
| Central-bank statements | Official RSS/web pages plus Gemini summary | Source-linked statement analysis for banks with configured feeds | Daily |

The backend checks for new source data on these schedules. The schedules do **not** make monthly or quarterly economic releases real-time. CPI remains monthly even though the backend checks the source periodically.

## Important coverage limits

These limitations are deliberate. The dashboard does not fill missing indicators with estimates or another country's values.

- **ADP employment:** Not connected. ADP is a separate private-sector report and is not inferred from BLS nonfarm payrolls.
- **2-year sovereign yields outside the U.S.:** No validated common feed is configured yet. G10 2Y cells remain unavailable where an official observation is not connected.
- **10-year G10 yields:** OECD monthly nominal observations are available; they are not intraday yields.
- **Real yields and breakevens:** Automation covers U.S. TIPS/breakeven series only, not all G10 economies.
- **PCE:** U.S.-specific. Other economies continue to use their official CPI/HICP measures.
- **Core CPI, PPI, wage growth and PMI outside configured U.S. series:** Remain unavailable until a verified country-specific source is connected.
- **Policy-rate expectations:** Market-implied 3M/6M/12M probabilities are not published until a validated futures/OIS pricing source is connected. BIS current policy rates are not forward-rate expectations.
- **Central-bank meetings and votes:** Upcoming meetings/voting splits are shown only when a source-backed calendar/statement observation exists. RSS coverage is incomplete for some central banks.
- **Market instruments:** Twelve Data coverage depends on symbols and plan enabled by the API account. Unsupported symbols remain unavailable.
- **Historical event reactions:** Loaded on demand from stored past calendar releases and Twelve Data hourly candles. Availability depends on the account's intraday-history plan. Observed post-release changes are not proof of causation.
- **News event time:** Finnhub publication timestamps are displayed separately. If a source does not provide an independently established event time, the UI says so rather than treating publication time as event time.
- **Correlations:** Intermarket explanations describe common macro channels; they are not represented as fixed or causal correlations unless a measured time-series correlation is implemented.

## Main features

- Nine streamlined workspaces with a dark research-terminal layout and cleaner indicator popups.
- Daily macro briefing and G10 snapshot using verified observations.
- Indicator popups with definitions, potential drivers of increases/decreases, economic and FX context, actual-versus-forecast comparison where the same release is available, source metadata and actual historical source observations.
- Historical chart ranges: 1M, 3M, 6M, 1Y, 5Y and maximum available history.
- Policy-rate comparison and policy-rate differentials across G10 currencies. Other indicator popups do not add a G10 side-by-side comparison.
- U.S. Treasury, TIPS real-yield and breakeven monitor.
- Labour-market panel showing the native frequency and units of each source series.
- FX watchlist stored in the current browser.
- CFTC Legacy and TFF positioning with weekly changes and 52-week positioning-range calculations.
- Economic calendar with impact/currency filters and selectable timezone (IST default).
- News with publication time separated from event time.
- Data Quality audit with feed status, source coverage, observation period and retrieval timestamps.

## Architecture

- Frontend: \`index.html\`, \`dashboardApp.js\`, \`dashboardEnhancements.css\`.
- Backend: Node.js HTTP server in \`server.js\`.
- BIS/OECD data: \`macroDataProviders.js\`.
- BLS/FRED/CFTC/market/calendar/news data: \`extendedDataProviders.js\`.
- Scheduled refresh and snapshots: \`dataFetcher.js\`.
- Provenance-safe data merge and legacy renderer compatibility: \`dataQuality.js\`.
- Central-bank statement summaries: \`centralBankAnalysis.js\`.
- Offline mocked tests: \`test-data-pipeline.js\`.
- CI: \`.github/workflows/data-pipeline-tests.yml\`.

## Setup

Requirements: Node.js 18 or later.

\`\`\`bash
git clone https://github.com/anonymous08410/mohammedj-mffx.git
cd mohammedj-mffx
npm install
cp .env.example .env
npm test
npm start
\`\`\`

The backend listens on \`PORT\` (default \`5000\`). For local frontend testing, set \`MACRO_API_BASE\` before serving the static page or change the API base constant in \`dashboardApp.js\`.

## Environment variables

| Variable | Required for | Notes |
|---|---|---|
| \`PORT\` | Hosted backend | Usually supplied by the host |
| \`FRED_API_KEY\` | U.S. PCE, Treasury/TIPS and jobless claims | Required for FRED requests |
| \`BLS_API_KEY\` | Higher-limit BLS requests | Optional; registered BLS v2. Without it, public v1 is used with lower daily/series limits |
| \`TWELVEDATA_API_KEY\` | FX/asset quotes and hourly event reactions | Required for market quotes and intraday history |
| \`FMP_API_KEY\` | Economic calendar | Calendar access depends on the FMP plan |
| \`FINNHUB_API_KEY\` | Forex news | News access depends on the Finnhub plan |
| \`GEMINI_API_KEY\` | AI-written central-bank statement summaries | Optional; only source-fetched official text is summarized |
| \`DATA_SNAPSHOT_DIR\` | Persistent daily snapshots | Optional path override |

BIS, OECD, Frankfurter and the public CFTC Socrata endpoints do not require private API keys. Do not commit real credentials to the repository.

## API endpoints

- \`GET /api/dashboard\` — current data, source metadata and feed health.
- \`GET /api/health\` — core and extended refresh status.
- \`GET /api/currency/:code\` — one G10 currency record.
- \`GET /api/indicator?type=cpi_yoy&currency=USD&months=12\` — source metadata, current observation, release comparison and selected historical series. Available history range is capped at 240 months.
- \`GET /api/central-bank?currency=USD\` — available source-linked central-bank statement analysis.
- \`GET /api/event-reactions?type=cpi_yoy&currency=USD\` — on-demand 1-hour/24-hour post-release changes when the calendar archive and Twelve Data intraday history are available.

## Testing and verification

\`npm test\` runs offline mocked-provider tests. The tests validate parsing, currency coverage, added employment-rate/CPS series, COT fields, provenance metadata and stale-feed handling. They do not prove that third-party APIs are currently available or that optional credentials have been configured.

After backend setup, check \`/api/health\`, \`/api/dashboard\` and the dashboard's **Data Quality** workspace. A successful HTTP response does not mean all integrations are configured. Confirm every desired feed's status and observation period.

## Sources

- [BIS — Central bank policy rates](https://data.bis.org/topics/CBPOL)
- [OECD Data Explorer](https://data-explorer.oecd.org/)
- [U.S. Bureau of Labor Statistics API](https://www.bls.gov/developers/)
- [FRED API](https://fred.stlouisfed.org/docs/api/fred/)
- [CFTC Commitments of Traders](https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm)
- [Frankfurter API](https://www.frankfurter.app/docs/)
- [Twelve Data](https://twelvedata.com/docs)
- [FMP Economic Calendar](https://site.financialmodelingprep.com/developer/docs/stable/economics-calendar)
- [Finnhub Forex News](https://finnhub.io/docs/api/market-news)

## Important notice

This is a macro research dashboard, not a real-time execution platform and not investment advice. Data can be delayed, revised or unavailable due to provider schedules, plan restrictions and outages. Always verify material observations against their linked primary source.

## License

MIT License.
