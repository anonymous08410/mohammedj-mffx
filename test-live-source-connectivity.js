'use strict';

// Live connectivity diagnostic for official, keyless macro data sources.
// This is intentionally separate from the deterministic mocked test suite.
const providers = require('./macroDataProviders');

// Bound every diagnostic request so a slow upstream cannot occupy a CI runner
// indefinitely. Provider adapters have their own timeouts; these cover raw probes.
async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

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
    return report.status;
  } catch (error) {
    process.stdout.write(JSON.stringify({
      feed: name, status: 'error',
      error: String(error && error.message || error).slice(0, 500),
      durationMs: Date.now() - started
    }) + '\n');
    return 'error';
  }
}


async function inspectMetadata(name, url, kind) {
  const started = Date.now();
  try {
    const response = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
    const payload = await response.json();
    let structure;
    if (kind === 'ssb') {
      structure = {
        id: payload.id,
        dimensions: Object.fromEntries((payload.id || []).map(id => {
          const dimension = payload.dimension && payload.dimension[id] || {};
          const category = dimension.category || {};
          const index = category.index || {};
          const labels = category.label || {};
          const codes = Array.isArray(index) ? index : Object.keys(index).sort((a,b) => Number(index[a])-Number(index[b]));
          return [id, codes.map(code => ({ code, label: labels[code] || '' })).slice(0, 100)];
        }))
      };
    } else {
      const geo = payload.dimension && payload.dimension.geo && payload.dimension.geo.category || {};
      const geoIndex = geo.index || {};
      const geoCodes = Array.isArray(geoIndex) ? geoIndex : Object.keys(geoIndex).sort((a,b) => Number(geoIndex[a])-Number(geoIndex[b]));
      const dimensions = payload.dimension || {};
      structure = {
        keys: Object.keys(payload || {}), id: payload.id,
        size: payload.size,
        dimensionIds: Object.keys(dimensions),
        geoCount: geoCodes.length,
        geoCodes: geoCodes.slice(0, 100),
        geoLabels: Object.fromEntries(geoCodes.slice(0, 100).map(code => [code, (geo.label || {})[code] || ''])),
        categorySamples: Object.fromEntries(Object.entries(dimensions).map(([id, dimension]) => {
          const category = dimension && dimension.category || {};
          const index = category.index || {};
          const codes = Array.isArray(index) ? index : Object.keys(index).sort((a,b) => Number(index[a])-Number(index[b]));
          return [id, codes.slice(0, 45).map(code => ({code,label:(category.label || {})[code] || ''}))];
        }))
      };
    }
    process.stdout.write(JSON.stringify({
      diagnostic: name, httpStatus: response.status, ok: response.ok,
      structure, durationMs: Date.now() - started
    }) + '\n');
  } catch (error) {
    process.stdout.write(JSON.stringify({
      diagnostic: name, error: String(error && error.message || error),
      durationMs: Date.now() - started
    }) + '\n');
  }
}

async function rawProbe(name, url) {
  const started = Date.now();
  try {
    const response = await fetchWithTimeout(url, {
      headers: { Accept: 'text/csv, application/json;q=0.9, */*;q=0.8' }
    });
    const body = (await response.text()).slice(0, 1200);
    process.stdout.write(JSON.stringify({
      diagnostic: name, httpStatus: response.status,
      ok: response.ok, body: body.replace(/\s+/g, ' ').slice(0, 700),
      durationMs: Date.now() - started
    }) + '\n');
  } catch (error) {
    process.stdout.write(JSON.stringify({
      diagnostic: name, error: String(error && error.message || error),
      durationMs: Date.now() - started
    }) + '\n');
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
  const metadataChecks = [
    inspectMetadata('Eurostat HICP dataset structure',
      'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?format=JSON&lang=en&geo=EA20', 'eurostat'),
    ...[['une_rt_m','unemployment'],['namq_10_gdp','GDP'],['irt_lt_mcby_m','10Y yields']].map(([code, name]) =>
      inspectMetadata('Eurostat ' + name + ' unfiltered geography metadata',
        'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/' + code + '?format=JSON&lang=en', 'eurostat')),
    inspectMetadata('Statistics Norway CPI metadata dimensions',
      'https://data.ssb.no/api/pxwebapi/v2/tables/14700/metadata?lang=en', 'ssb')
  ];
  await Promise.all(metadataChecks);
  // Provider checks are independent; run concurrently to keep CI duration
  // bounded by the slowest adapter rather than the sum of all four adapters.
  const results = await Promise.all(checks.map(([name, action]) => probe(name, action)));
  const healthy = results.filter(status => status === 'ok').length;
  const partial = results.filter(status => status === 'partial').length;
  const emptyOrError = results.length - healthy - partial;
  const summaryStatus = healthy === checks.length ? 'healthy' :
    (healthy + partial > 0 ? 'degraded' : 'unavailable');
  process.stdout.write(JSON.stringify({
    summary: 'Live source connectivity probe complete',
    status: summaryStatus,
    feedsHealthy: healthy,
    feedsPartial: partial,
    feedsEmptyOrError: emptyOrError,
    feedsChecked: checks.length
  }) + '\n');
  // Live outages are reported distinctly without making routine CI flaky.
})().catch(error => {
  process.stderr.write(String(error && error.stack || error) + '\n');
  process.exitCode = 1;
});
