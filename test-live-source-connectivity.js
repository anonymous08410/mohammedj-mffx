'use strict';

// Live connectivity diagnostic for official, keyless macro data sources.
// This is intentionally separate from the deterministic mocked test suite.
const providers = require('./macroDataProviders');

async function probe(name, action) {
  const started = Date.now();
  try {
    const result = await action();
    const currencies = Object.keys(result || {}).filter(key => /^[A-Z]{3}$/.test(key));
    const warnings = Array.isArray(result && result._feedWarnings)
      ? result._feedWarnings
      : (result && result.reason ? [result.reason] : []);
    const report = {
      feed: name,
      status: currencies.length ? (warnings.length ? 'partial' : 'ok') : 'empty',
      countries: currencies,
      count: currencies.length,
      warnings: warnings.slice(0, 12),
      durationMs: Date.now() - started
    };
    process.stdout.write(JSON.stringify(report) + '\n');
    return currencies.length > 0;
  } catch (error) {
    process.stdout.write(JSON.stringify({
      feed: name, status: 'error',
      error: String(error && error.message || error).slice(0, 500),
      durationMs: Date.now() - started
    }) + '\n');
    return false;
  }
}


async function rawProbe(name, url) {
  const started = Date.now();
  try {
    const response = await fetch(url, {
      headers: { Accept: 'text/csv, application/json;q=0.9, */*;q=0.8' }
    });
    const body = (await response.text()).slice(0, 1200);
    process.stdout.write(JSON.stringify({
      diagnostic: name, httpStatus: response.status,
      ok: response.ok, body: body.replace(/\\s+/g, ' ').slice(0, 700),
      durationMs: Date.now() - started
    }) + '\\n');
  } catch (error) {
    process.stdout.write(JSON.stringify({
      diagnostic: name, error: String(error && error.message || error),
      durationMs: Date.now() - started
    }) + '\\n');
  }
}


(async () => {
  const checks = [
    ['OECD headline CPI + official fallbacks', providers.fetchOecdCpi],
    ['OECD unemployment + official fallbacks', providers.fetchOecdUnemployment],
    ['OECD real GDP + official fallbacks', providers.fetchOecdGdp],
    ['OECD 10Y yields + official fallbacks', providers.fetchOecdLongTermYields]
  ];
  await rawProbe('OECD single-country CPI control query',
    'https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0/USA.M.N.CPI.PA._T.N.GY?startPeriod=2021-01&dimensionAtObservation=AllDimensions&format=csvfile');
  await rawProbe('Eurostat HICP control query',
    'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?format=JSON&lang=en&freq=M&unit=RCH_A&coicop=CP00&geo=EA20');
  await rawProbe('Statistics Norway CPI metadata',
    'https://data.ssb.no/api/pxwebapi/v2/tables/14700/metadata?lang=en');
  let available = 0;
  for (const [name, action] of checks) {
    if (await probe(name, action)) available++;
  }
  process.stdout.write(JSON.stringify({
    summary: 'Live source connectivity probe complete',
    feedsWithObservations: available,
    feedsChecked: checks.length
  }) + '\n');
  // Diagnostics should report outages without making routine CI flaky.
})().catch(error => {
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exitCode = 1;
});
