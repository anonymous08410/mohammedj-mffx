# G10 Macro & Forex Dashboard

A single-page macroeconomic dashboard for comparing the G10 economies and currencies. The existing dashboard sections are retained: overview, inflation, labour, PMI, yields, central banks, currency pairs, positioning, calendar, news, and trading tools.

## Data-quality policy

**A timestamped source observation is required before a figure is labelled LIVE.** A server refresh attempt by itself does not mean that the returned values are current. Open the dashboard's **Data Quality** tab to inspect the source, reference period, retrieval time, country coverage, and any feed errors.

### Automatically refreshed data

| Indicator | Provider | Coverage | Observation cadence / definition |
|---|---|---:|---|
| Main central-bank policy rate | BIS Central Bank Policy Rates | 10 G10 economies | Daily or monthly, as supplied by BIS; target or main policy instrument |
| Headline CPI / HICP inflation | OECD Consumer Price Indices and OECD/Eurostat HICP | 10 G10 economies | Euro area uses HICP; monthly for most economies and quarterly for Australia/New Zealand |
| Unemployment rate | OECD Monthly Unemployment Rates | 10 G10 economies | Monthly, age 15+, both sexes, seasonally adjusted |
| Real GDP growth | OECD Quarterly National Accounts | 10 G10 economies | Quarterly year-over-year growth (GY), not annualised quarter-on-quarter |
| 10-year government bond yield | OECD Financial Market | 10 G10 economies | Monthly average, nominal yield, percent per annum |
| Reference FX rates | Frankfurter / ECB reference rates | Currency pairs available from provider | Daily reference observations |
| Gold quote | Twelve Data | XAU/USD | Optional provider; requires `TWELVEDATA_API_KEY` |

The server attempts a refresh every 30 minutes. That is a **polling interval**, not a claim that every statistical series updates every 30 minutes. CPI, labour, GDP and government-yield observations are released at their own official schedules. The dashboard stores each source's reference period separately from the time it retrieved the observation.

### Explicitly unverified until a comparable source is configured

These fields remain visible in the existing dashboard, but are marked **UNVERIFIED** rather than presented as live data:

- Core CPI, PPI, wage growth and labour-force participation.
- Manufacturing, services and composite PMI.
- 2-year government bond yields and yield-curve spreads.
- Real yields, term premia, positioning/COT and credit spreads.
- Economic-surprise indices, calendar entries, example news, currency-strength rankings, pair outlooks and example trading setups.

Some of these series require country-specific definitions, a licensed survey/data provider, or a proper instrument mapping. The project deliberately does not substitute one country's series for another or treat sample values as current observations.

## Data definitions

- **Policy rate:** BIS-selected main policy instrument. Where the central bank uses a target band, BIS generally reports its midpoint unless the central bank specifies another representative rate. Refer to the BIS source metadata for instrument history and country-specific notes.
- **Euro area:** OECD's euro-area reference area is used for euro-area macro series; Germany is not used as a proxy. BIS's corresponding policy-rate reference area is selected separately.
- **Inflation:** Euro area uses all-items HICP year-over-year, the harmonised measure used for ECB price-stability analysis. Other economies use their headline national CPI year-over-year. Australia and New Zealand are reported quarterly by their national statistical systems.
- **GDP:** Real GDP, same quarter one year earlier. This differs from annualised quarter-on-quarter GDP growth.
- **Unemployment:** OECD harmonised monthly rate for persons aged 15+ of both sexes, seasonally adjusted.
- **10-year yield:** OECD long-term interest rate, representing 10-year government bonds as a monthly average. It is nominal, not a real yield.

## Architecture

- **Frontend:** static HTML/CSS/JavaScript in `index.html`, hosted with GitHub Pages.
- **Backend:** Node.js HTTP API in `server.js`, suitable for Render or another Node host.
- **Macro refresh:** `dataFetcher.js` and `macroDataProviders.js`.
- **Data provenance and audit UI:** `dataQuality.js`.
- **Central-bank statement summaries:** `centralBankAnalysis.js` (optional Gemini integration).
- **Offline feed-pipeline tests:** `test-data-pipeline.js`.

## Local setup

Requirements: Node.js 18 or later.

```bash
git clone https://github.com/anonymous08410/mohammedj-mffx.git
cd mohammedj-mffx
npm install
cp .env.example .env
npm test
npm start
```

The backend listens on `PORT` (default `5000`). For local frontend testing, change `API_URL` near the top of the dashboard's inline JavaScript in `index.html` to `http://localhost:5000`.

## Environment variables

| Variable | Required? | Purpose |
|---|---|---|
| `PORT` | Host-dependent | Backend listening port; hosting providers often assign this automatically |
| `TWELVEDATA_API_KEY` | Optional | Enables the XAU/USD quote |
| `GEMINI_API_KEY` | Optional | Enables central-bank statement summaries |
| `DATA_SNAPSHOT_DIR` | Optional | Overrides the local daily snapshot folder |

BIS, OECD and Frankfurter reference-rate requests do not require a private API key. Never commit real API keys to the repository.

## API endpoints

- `GET /api/dashboard` — current dashboard data and per-indicator provenance.
- `GET /api/health` — latest refresh result, feed status and errors.
- `GET /api/currency/:code` — one currency's data.
- `GET /api/indicator?type=policy_rate|cpi_yoy|gdp_growth|unemployment&currency=USD` — indicator explainer and current value.
- `GET /api/central-bank?currency=USD` — available central-bank statement analysis.

## Refresh and troubleshooting

- Refresh happens once when the backend starts and then every 30 minutes.
- Check `/api/health` and the dashboard's **Data Quality** tab before using any figure.
- `healthy` means every core feed returned dated data for all ten economies. `partial` means one or more feeds/countries did not meet that coverage. `degraded` means no core feed returned a valid observation.
- On feed failure, the last verified value is retained and marked stale. A never-verified field remains unverified.
- Statistical reference periods may be older than the retrieval date because official releases are periodic. Check the displayed period.

## Important limitation

This is a macro research dashboard, not a source of guaranteed real-time market prices or a trade execution system. The dashboard aggregates public statistical data and may have release delays, revisions or provider outages. Verify important observations against the linked primary source before making trading decisions. No dashboard score or example setup is investment advice.

## Sources

- [BIS — Central bank policy rates](https://data.bis.org/topics/CBPOL)
- [OECD Data Explorer — Consumer price indices](https://data-explorer.oecd.org/)
- [OECD Data Explorer — Monthly unemployment rates](https://data-explorer.oecd.org/)
- [OECD Data Explorer — Quarterly national accounts](https://data-explorer.oecd.org/)
- [OECD — Long-term interest rates](https://www.oecd.org/en/data/indicators/long-term-interest-rates.html)
- [Frankfurter API](https://www.frankfurter.app/docs/)
- [Twelve Data](https://twelvedata.com/docs)

## License

MIT License.
