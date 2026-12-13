'use strict';

// Scheduled G10 refresh. Observation period and retrieval time are stored
// separately. Placeholder values are never promoted to LIVE by a successful run.

const providers = require('./macroDataProviders');
const extendedProviders = require('./extendedDataProviders');
const G10 = providers.G10;
const ensureCurrency = providers.ensureCurrency;
const setMeta = providers.setMeta;
const fs = require('fs');
const path = require('path');

const TWELVEDATA_API_KEY = process.env.TWELVEDATA_API_KEY;
const SNAPSHOT_DIR = process.env.DATA_SNAPSHOT_DIR || path.join(__dirname, 'data-snapshots');

if (!TWELVEDATA_API_KEY) {
  console.warn('[dataFetcher] TWELVEDATA_API_KEY not set — live gold quote unavailable.');
}

function ensureIntegrityModel(data) {
  data.indicatorMeta = data.indicatorMeta || {};
  data.liveFields = data.liveFields || {};
  const defaults = {
    policy_rate: 'BIS policy-rate feed has not supplied a verified observation yet.',
    cpi_yoy: 'OECD CPI feed has not supplied a verified observation yet.',
    unemployment: 'OECD unemployment feed has not supplied a verified observation yet.',
    gdp_growth: 'OECD GDP feed has not supplied a verified observation yet.',
    core_inflation: 'Not connected to a verified automatic source; seeded value is not live.',
    ppi_yoy: 'Not connected to a verified automatic source; seeded value is not live.',
    wage_growth: 'Not connected to a verified automatic source; seeded value is not live.',
    participation_rate: 'Not connected to a verified automatic source; seeded value is not live.',
    manufacturing_pmi: 'PMI requires a licensed/verified provider; seeded value is not live.',
    services_pmi: 'PMI requires a licensed/verified provider; seeded value is not live.',
    yield_2y: 'Two-year government yield feed is not connected; seeded value is not live.',
    yield_10y: 'OECD monthly nominal ten-year government yield.',
    real_yield_10y: 'Real ten-year government yield feed is not connected; seeded value is not live.',
    cot: 'CFTC positioning feed is not connected; seeded value is not live.'
  };
  for (const [ccy, config] of Object.entries(G10)) {
    const country = ensureCurrency(data, ccy);
    data.indicatorMeta[ccy] = data.indicatorMeta[ccy] || {};
    for (const [key, reason] of Object.entries(defaults)) {
      if (!data.indicatorMeta[ccy][key]) {
        data.indicatorMeta[ccy][key] = {
          status: 'unverified', reason, source: null, sourceUrl: null,
          period: null, retrievedAt: null
        };
      }
    }
    country.macroData = country.macroData || {};
    if (country.rate === undefined) country.rate = null;
    if (country.inflation === undefined) country.inflation = null;
  }
}

function recordFailure(data, ccy, key, error) {
  const meta = data.indicatorMeta[ccy][key] || {};
  data.indicatorMeta[ccy][key] = Object.assign({}, meta, {
    status: meta.retrievedAt ? 'stale' : 'error',
    lastError: String(error && error.message ? error.message : error).slice(0, 500)
  });
}

function updateCentralBankArray(data, ccy, value, meta) {
  if (!Array.isArray(data.centralBanks)) data.centralBanks = [];
  const aliases = { USD: ['US', 'USD'], EUR: ['EUR', 'EU', 'XM'], GBP: ['GBP', 'GB'],
    JPY: ['JPY', 'JP'], CAD: ['CAD', 'CA'], AUD: ['AUD', 'AU'], NZD: ['NZD', 'NZ'],
    CHF: ['CHF', 'CH'], SEK: ['SEK', 'SE'], NOK: ['NOK', 'NO'] };
  let row = data.centralBanks.find(item => aliases[ccy].includes(String(item.currency || item.country || '').toUpperCase()));
  const bankNames = { USD: 'Federal Reserve', EUR: 'European Central Bank', GBP: 'Bank of England',
    JPY: 'Bank of Japan', CAD: 'Bank of Canada', AUD: 'Reserve Bank of Australia',
    NZD: 'Reserve Bank of New Zealand', CHF: 'Swiss National Bank',
    SEK: 'Sveriges Riksbank', NOK: 'Norges Bank' };
  if (!row) {
    row = { country: ccy, currency: ccy, bank: bankNames[ccy] };
    data.centralBanks.push(row);
  }
  Object.assign(row, {
    country: ccy, currency: ccy, bank: bankNames[ccy],
    rate: value, source: meta.source, sourceUrl: meta.sourceUrl,
    observationDate: meta.period, lastVerifiedAt: meta.retrievedAt,
    rateDefinition: meta.definition || meta.note || null
  });
}

async function fetchFrankfurterRates(base) {
  const response = await fetch('https://api.frankfurter.app/latest?from=' + encodeURIComponent(base || 'USD'));
  if (!response.ok) throw new Error('Frankfurter HTTP ' + response.status);
  const json = await response.json();
  if (!json.rates || !json.date) throw new Error('Frankfurter response missing rates/date');
  return {
    base: base || 'USD', rates: json.rates, period: json.date,
    retrievedAt: new Date().toISOString(),
    source: 'Frankfurter API (ECB reference exchange rates)',
    sourceUrl: 'https://www.frankfurter.app/docs/'
  };
}

async function fetchTwelveDataPrice(symbol) {
  if (!TWELVEDATA_API_KEY) throw new Error('TWELVEDATA_API_KEY not configured');
  const url = 'https://api.twelvedata.com/price?symbol=' + encodeURIComponent(symbol) +
    '&apikey=' + encodeURIComponent(TWELVEDATA_API_KEY);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Twelve Data HTTP ' + response.status);
  const json = await response.json();
  if (json.status === 'error' || json.price === undefined) throw new Error(json.message || 'No price returned');
  const value = Number(json.price);
  if (!Number.isFinite(value)) throw new Error('Twelve Data price is not numeric');
  return value;
}

function saveDailySnapshot(data) {
  try {
    if (!fs.existsSync(SNAPSHOT_DIR)) fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
    const today = new Date().toISOString().slice(0, 10);
    const file = path.join(SNAPSHOT_DIR, today + '.json');
    if (fs.existsSync(file)) return;
    const snapshot = { date: today, indicators: {} };
    for (const [ccy, country] of Object.entries(data.g10Data || {})) {
      snapshot.indicators[ccy] = {
        policyRate: country.rate,
        headlineCpiYoy: country.macroData && country.macroData.cpi_yoy,
        unemployment: country.macroData && country.macroData.unemployment,
        gdpGrowth: country.macroData && country.macroData.gdpGrowth,
        metadata: data.indicatorMeta && data.indicatorMeta[ccy]
      };
    }
    fs.writeFileSync(file, JSON.stringify(snapshot, null, 2));
  } catch (error) {
    console.error('[dataFetcher] Snapshot write failed:', error.message);
  }
}

async function refreshLiveData(data) {
  const startedAt = new Date().toISOString();
  ensureIntegrityModel(data);
  const feedResults = {};
  const failures = [];
  let updatedIndicators = 0;

  async function runFeed(name, action) {
    try {
      feedResults[name] = Object.assign({ status: 'ok' }, await action());
      return feedResults[name];
    } catch (error) {
      feedResults[name] = { status: 'error', error: String(error.message || error).slice(0, 500) };
      failures.push(name + ': ' + feedResults[name].error);
      console.error('[dataFetcher] ' + name + ' failed:', feedResults[name].error);
      return null;
    }
  }

  const results = await Promise.all([
    runFeed('BIS policy rates', async () => { const rows = await providers.fetchBISPolicyRates(); if (!Object.keys(rows).length) throw new Error('BIS returned no matching G10 policy-rate observations'); return rows; }),
    runFeed('OECD headline CPI', async () => { const rows = await providers.fetchOecdCpi(); if (!Object.keys(rows).length) throw new Error('OECD returned no matching G10 CPI observations'); return rows; }),
    runFeed('OECD unemployment', async () => { const rows = await providers.fetchOecdUnemployment(); if (!Object.keys(rows).length) throw new Error('OECD returned no matching G10 unemployment observations'); return rows; }),
    runFeed('OECD real GDP', async () => { const rows = await providers.fetchOecdGdp(); if (!Object.keys(rows).length) throw new Error('OECD returned no matching G10 GDP observations'); return rows; }),
    runFeed('OECD 10Y government yields', async () => { const rows = await providers.fetchOecdLongTermYields(); if (!Object.keys(rows).length) throw new Error('OECD returned no matching G10 10Y yield observations'); return rows; }),
    runFeed('Frankfurter FX reference rates', () => fetchFrankfurterRates('USD'))
  ]);
  const policy = results[0];
  const cpi = results[1];
  const unemployment = results[2];
  const gdp = results[3];
  const yields10y = results[4];
  const fx = results[5];

  if (policy) {
    for (const [ccy, reading] of Object.entries(policy)) {
      if (!G10[ccy]) continue;
      ensureCurrency(data, ccy).rate = reading.value;
      setMeta(data, ccy, 'policy_rate', {
        period: reading.period, frequency: reading.frequency,
        source: reading.source, sourceUrl: reading.sourceUrl,
        definition: reading.note, refArea: reading.refArea,
        history: reading.history
      });
      updateCentralBankArray(data, ccy, reading.value, data.indicatorMeta[ccy].policy_rate);
      updatedIndicators++;
    }
  }
  if (cpi) {
    for (const [ccy, reading] of Object.entries(cpi)) {
      if (!G10[ccy]) continue;
      const country = ensureCurrency(data, ccy);
      country.inflation = reading.value;
      country.macroData.cpi_yoy = reading.value;
      setMeta(data, ccy, 'cpi_yoy', reading);
      updatedIndicators++;
    }
  }
  if (unemployment) {
    for (const [ccy, reading] of Object.entries(unemployment)) {
      if (!G10[ccy]) continue;
      ensureCurrency(data, ccy).macroData.unemployment = reading.value;
      setMeta(data, ccy, 'unemployment', reading);
      updatedIndicators++;
    }
  }
  if (gdp) {
    for (const [ccy, reading] of Object.entries(gdp)) {
      if (!G10[ccy]) continue;
      ensureCurrency(data, ccy).macroData.gdpGrowth = reading.value;
      setMeta(data, ccy, 'gdp_growth', reading);
      updatedIndicators++;
    }
  }
  if (yields10y) {
    for (const [ccy, reading] of Object.entries(yields10y)) {
      if (!G10[ccy]) continue;
      const country = ensureCurrency(data, ccy);
      country.yieldCurve = country.yieldCurve || {};
      country.yieldCurve['10Y'] = reading.value;
      setMeta(data, ccy, 'yield_10y', reading);
      updatedIndicators++;
    }
  }
  for (const [feedName, rows] of [
    ['BIS policy rates', policy],
    ['OECD headline CPI', cpi],
    ['OECD unemployment', unemployment],
    ['OECD real GDP', gdp],
    ['OECD 10Y government yields', yields10y]
  ]) {
    if (rows) feedResults[feedName].countriesUpdated = Object.keys(rows).filter(ccy => G10[ccy]).length;
  }

  if (fx) {
    data.fxRates = fx;
    updatedIndicators++;
  }

  const gold = await runFeed('Twelve Data gold quote', async () => ({
    value: await fetchTwelveDataPrice('XAU/USD'),
    period: null,
    retrievedAt: new Date().toISOString(),
    source: 'Twelve Data', sourceUrl: 'https://twelvedata.com/docs'
  }));
  if (gold && Number.isFinite(gold.value)) {
    data.commodities = data.commodities || {};
    data.commodities.gold = { price: gold.value, symbol: 'XAU/USD', updated: new Date().toISOString() };
    if (data.topStats && data.topStats.gold) data.topStats.gold.value = gold.value;
    updatedIndicators++;
  }

  const freshnessChecks = [
    ['BIS policy rates', 'policy_rate', policy],
    ['OECD headline CPI', 'cpi_yoy', cpi],
    ['OECD unemployment', 'unemployment', unemployment],
    ['OECD real GDP', 'gdp_growth', gdp],
    ['OECD 10Y government yields', 'yield_10y', yields10y]
  ];
  for (const [feedName, indicatorKey, rows] of freshnessChecks) {
    const feed = feedResults[feedName];
    for (const ccy of Object.keys(G10)) {
      if (!rows || !Object.prototype.hasOwnProperty.call(rows, ccy)) {
        const reason = feed && feed.error
          ? feed.error
          : 'No dated observation was returned for ' + ccy + ' by ' + feedName;
        recordFailure(data, ccy, indicatorKey, reason);
      }
    }
  }

  const coreFeeds = ['BIS policy rates', 'OECD headline CPI', 'OECD unemployment', 'OECD real GDP', 'OECD 10Y government yields'];
  const coverage = {};
  for (const name of coreFeeds) {
    const count = feedResults[name]?.countriesUpdated || 0;
    coverage[name] = { countriesUpdated: count, countriesExpected: 10 };
    if (feedResults[name]?.status === 'ok' && count < 10) feedResults[name].status = 'partial';
  }
  const coreOk = coreFeeds.filter(name =>
    feedResults[name]?.status === 'ok' && (feedResults[name]?.countriesUpdated || 0) === 10
  ).length;
  const anyCoverage = coreFeeds.some(name => (feedResults[name]?.countriesUpdated || 0) > 0);
  data.lastLiveUpdate = new Date().toISOString();
  data.liveDataHealth = {
    status: coreOk === coreFeeds.length ? 'healthy' : (anyCoverage ? 'partial' : 'degraded'),
    updatedIndicators: updatedIndicators,
    coreFeedsOk: coreOk,
    coreFeedsTotal: coreFeeds.length,
    countryCoverage: coverage,
    failures: failures,
    feeds: feedResults,
    lastRunStarted: startedAt,
    lastRun: data.lastLiveUpdate,
    note: 'LIVE means a dated observation was retrieved. Other seeded dashboard fields remain UNVERIFIED until a separate licensed or official feed is configured.'
  };
  // Extended feeds are isolated: a missing optional credential or an outage
  // must not invalidate the verified core observations above.
  try {
    await extendedProviders.refreshExtendedData(data);
  } catch (error) {
    data.extendedDataHealth = { status: 'error', lastRun: new Date().toISOString(),
      failures: [String(error.message || error)] };
  }
  saveDailySnapshot(data);
  console.log('[dataFetcher] Refresh ' + data.liveDataHealth.status + ': ' +
    updatedIndicators + ' core indicators updated; ' + failures.length + ' core feed errors.');
  return data.liveDataHealth;
}

function startLiveDataRefresh(data, intervalMinutes) {
  ensureIntegrityModel(data);
  refreshLiveData(data).catch(error => console.error('[dataFetcher] Initial refresh failed:', error.message));
  setInterval(() => {
    refreshLiveData(data).catch(error => console.error('[dataFetcher] Scheduled refresh failed:', error.message));
  }, (intervalMinutes || 15) * 60 * 1000);
}

module.exports = { startLiveDataRefresh, refreshLiveData, ensureIntegrityModel };