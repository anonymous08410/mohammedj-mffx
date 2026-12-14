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

(async () => {
  const checks = [
    ['OECD headline CPI + official fallbacks', providers.fetchOecdCpi],
    ['OECD unemployment + official fallbacks', providers.fetchOecdUnemployment],
    ['OECD real GDP + official fallbacks', providers.fetchOecdGdp],
    ['OECD 10Y yields + official fallbacks', providers.fetchOecdLongTermYields]
  ];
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
