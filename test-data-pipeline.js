'use strict';

// Offline integration test for the G10 macro data pipeline.
// Runs with: npm test
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.TWELVEDATA_API_KEY = 'test-key';
process.env.TWELVEDATA_REQUEST_SPACING_MS = '0'; // keep offline mocked tests fast
process.env.BLS_API_KEY = 'offline-test-key';
delete process.env.FRED_API_KEY;
delete process.env.FMP_API_KEY;
delete process.env.FINNHUB_API_KEY;
process.env.DATA_SNAPSHOT_DIR = path.join(os.tmpdir(), 'g10-macro-tests-' + process.pid);

const areas = ['USA','EA','GBR','JPN','CAN','AUS','NZL','CHE','SWE','NOR'];
const bisAreas = ['US','XM','GB','JP','CA','AU','NZ','CH','SE','NO'];

function response(text) {
  return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) };
}

function csv(headers, rows) {
  return [headers].concat(rows).join('\n');
}

let failGDP = false;
let omitJPYFromCPI = false;
let blsV1FallbackCalls = 0;
global.fetch = async function (url, options) {
  if (String(url).includes('api.bls.gov/publicAPI/v2/timeseries/data/')) {
    return response(JSON.stringify({
      status: 'REQUEST_NOT_PROCESSED',
      message: ['Daily threshold for total number of requests allocated to the user with registration key has been reached.']
    }));
  }
  if (String(url).includes('api.bls.gov/publicAPI/v1/timeseries/data/')) {
    blsV1FallbackCalls++;
    const request = JSON.parse(options.body);
    const series = request.seriesid.map(id => {
      const values = {
        LNS14000000: ['4.1','4.2'], LNS11300000: ['62.5','62.4'],
        LNS12300000: ['60.1','60.0'], CES0000000001: ['159000','158850'],
        CES0500000003: ['36.0','35.0'], CES0500000002: ['34.3','34.2'],
        JTS100000000000000JOL: ['7200','7100'], JTS100000000000000HIL: ['5400','5300'],
        JTS100000000000000QUL: ['3200','3150'], JTS100000000000000LDL: ['1600','1500']
      };
      const data = (values[id] || ['1','1']).map((value, index) => ({
        year: index === 0 ? '2026' : (id === 'CES0500000003' ? '2025' : '2026'),
        period: index === 0 ? 'M11' : (id === 'CES0500000003' ? 'M11' : 'M10'),
        periodName: index === 0 ? 'November' : 'October',
        value,
        footnotes: []
      }));
      return { seriesID: id, data };
    });
    return response(JSON.stringify({ status: 'REQUEST_SUCCEEDED', Results: { series } }));
  }
  if (String(url).includes('DF_IALFS_LF_WAP_Q')) {
    return response(csv('REF_AREA,TIME_PERIOD,OBS_VALUE',
      areas.map(area => area + ',2026-Q3,64.5')));
  }
  if (String(url).includes('DF_IALFS_EMP_WAP_Q')) {
    return response(csv('REF_AREA,TIME_PERIOD,OBS_VALUE',
      areas.map(area => area + ',2026-Q3,60.5')));
  }
  if (String(url).includes('publicreporting.cftc.gov/resource/6dca-aqww.json')) {
    const names = ['U.S. DOLLAR INDEX','EURO FX','BRITISH POUND','JAPANESE YEN',
      'CANADIAN DOLLAR','AUSTRALIAN DOLLAR','NEW ZEALAND DOLLAR','SWISS FRANC',
      'SWEDISH KRONA','NORWEGIAN KRONE'];
    const rows = [];
    names.forEach((name, i) => {
      ['2026-12-08','2026-12-01'].forEach((date, week) => rows.push({
        contract_market_name: name,
        market_and_exchange_names: name + ' - CHICAGO MERCANTILE EXCHANGE',
        report_date_as_yyyy_mm_dd: date,
        open_interest_all: '10000',
        comm_positions_long_all: String(4000 + i + week * 10),
        comm_positions_short_all: '3000',
        noncomm_positions_long_all: '5000',
        noncomm_positions_short_all: String(3500 + week * 20),
        nonrept_positions_long_all: '500',
        nonrept_positions_short_all: '600'
      }));
    });
    return response(JSON.stringify(rows));
  }
  if (String(url).includes('publicreporting.cftc.gov/resource/gpe5-46if.json')) {
    const names = ['U.S. DOLLAR INDEX','EURO FX','BRITISH POUND','JAPANESE YEN',
      'CANADIAN DOLLAR','AUSTRALIAN DOLLAR','NEW ZEALAND DOLLAR','SWISS FRANC',
      'SWEDISH KRONA','NORWEGIAN KRONE'];
    return response(JSON.stringify(names.map((name, i) => ({
      contract_market_name: name,
      market_and_exchange_names: name + ' - CHICAGO MERCANTILE EXCHANGE',
      report_date_as_yyyy_mm_dd: '2026-12-08',
      open_interest_all: '10000',
      lev_money_positions_long: String(5000 + i),
      lev_money_positions_short: '3000',
      asset_mgr_positions_long: '2000',
      asset_mgr_positions_short: '1500',
      dealer_positions_long_all: '3500',
      dealer_positions_short_all: '4000',
      other_rept_positions_long: '500',
      other_rept_positions_short: '600'
    }))));
  }
  if (String(url).includes('api.twelvedata.com/quote')) {
    return response(JSON.stringify({ close: '1.2345', change: '0.01', percent_change: '0.8', timestamp: 1796774400 }));
  }
  if (url.includes('WS_CBPOL')) {
    return response(csv(
      'FREQ,REF_AREA,UNIT_MEASURE,UNIT_MULT,TITLE,TIME_PERIOD,OBS_VALUE',
      bisAreas.map((area, i) => 'D,' + area + ',368,0,"Policy rate ' + area + '",2026-12-10,' + (3.0 + i / 10))
    ));
  }
  if (url.includes('DF_PRICES_HICP')) {
    return response(csv(
      'REF_AREA,TIME_PERIOD,OBS_VALUE',
      ['EA,2026-11,2.4']
    ));
  }
  if (url.includes('DF_PRICES_ALL') && url.includes('.M.')) {
    return response(csv(
      'REF_AREA,TIME_PERIOD,OBS_VALUE',
      ['USA','EA','GBR','JPN','CAN','CHE','SWE','NOR'].filter(area => !(omitJPYFromCPI && area === 'JPN')).map(area => area + ',2026-11,2.5')
    ));
  }
  if (url.includes('DF_PRICES_ALL') && url.includes('.Q.')) {
    return response(csv(
      'REF_AREA,TIME_PERIOD,OBS_VALUE',
      ['AUS','NZL'].map(area => area + ',2026-Q3,3.2')
    ));
  }
  if (url.includes('DF_IALFS_UNE_M')) {
    return response(csv(
      'REF_AREA,TIME_PERIOD,OBS_VALUE',
      areas.map(area => area + ',2026-10,4.1')
    ));
  }
  if (url.includes('DF_QNA_EXPENDITURE_GROWTH_OECD')) {
    if (failGDP) throw new Error('simulated OECD GDP outage');
    return response(csv(
      'REF_AREA,TIME_PERIOD,OBS_VALUE',
      areas.map(area => area + ',2026-Q3,1.4')
    ));
  }
  if (url.includes('DF_FINMARK')) {
    return response(csv(
      'REF_AREA,TIME_PERIOD,OBS_VALUE',
      areas.map(area => area + ',2026-10,3.8')
    ));
  }
  if (url.includes('api.frankfurter.app')) {
    return response(JSON.stringify({ date: '2026-12-11', rates: { EUR: 0.9, GBP: 0.8 } }));
  }
  if (url.includes('api.twelvedata.com')) {
    return response(JSON.stringify({ price: '4300.50' }));
  }
  throw new Error('Unexpected test URL: ' + url);
};

const template = {
  name: 'Switzerland',
  flag: '🇨🇭',
  rate: 1.0,
  inflation: 1.0,
  macroData: {
    cpi_yoy: 1.0, unemployment: 2.0, gdpGrowth: 0.5,
    coreInflation: 0.8, ppi_yoy: 0.2, wageGrowth: 2.0,
    participationRate: 65.0, manufacturingPmi: 49.0,
    servicesPmi: 50.0, compositePmi: 49.5
  },
  yieldCurve: { '2Y': 0.5, '5Y': 0.7, '10Y': 1.0, spread_2s10s: 50 },
  realYields: { rea_10y: 0.5, nom_10y: 1.0 },
  cot: { commercialNet: -1, largeSpecNet: 2, commercialPercent: -1 },
  surprises: { cisiEconomicSurpriseIndex: 2 }
};

function makeData() {
  const currencies = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF'];
  const g10Data = {};
  currencies.forEach(code => { g10Data[code] = JSON.parse(JSON.stringify(template)); });
  return { g10Data, centralBanks: [] };
}

async function main() {
  const { refreshLiveData } = require('./dataFetcher');
  const data = makeData();

  const healthy = await refreshLiveData(data);
  assert.equal(healthy.status, 'healthy', 'all five primary data feeds should report healthy');
  assert.equal(healthy.coreFeedsOk, 5);
  assert.ok(blsV1FallbackCalls >= 1, 'BLS should fall back to public v1 when the registered v2 daily quota is exhausted');
  assert.equal(Object.keys(data.g10Data).length, 10, 'SEK and NOK should be added');
  assert.equal(healthy.countryCoverage['BIS policy rates'].countriesUpdated, 10);
  assert.equal(healthy.countryCoverage['OECD headline CPI'].countriesUpdated, 10);
  assert.equal(healthy.countryCoverage['OECD unemployment'].countriesUpdated, 10);
  assert.equal(healthy.countryCoverage['OECD real GDP'].countriesUpdated, 10);
  assert.equal(healthy.countryCoverage['OECD 10Y government yields'].countriesUpdated, 10);
  assert.equal(data.indicatorMeta.USD.policy_rate.status, 'live');
  assert.equal(data.indicatorMeta.EUR.cpi_yoy.period, '2026-11');
  assert.match(data.indicatorMeta.EUR.cpi_yoy.source, /HICP/);
  assert.equal(data.indicatorMeta.AUD.cpi_yoy.period, '2026-Q3');
  assert.equal(data.indicatorMeta.NOK.gdp_growth.status, 'live');
  assert.equal(data.indicatorMeta.SEK.yield_10y.status, 'live');
  assert.equal(data.g10Data.USD.yieldCurve['10Y'], 3.8);
  assert.equal(data.centralBanks.length, 10);
  assert.equal(data.indicatorMeta.USD.employment_change.status, 'live');
  assert.equal(data.g10Data.USD.labour.employmentChange, 150);
  assert.equal(data.indicatorMeta.USD.wage_growth.status, 'live');
  assert.equal(data.indicatorMeta.USD.job_openings.status, 'live');
  assert.equal(data.indicatorMeta.NOK.participation_rate.status, 'live');
  assert.equal(data.indicatorMeta.NOK.employment_rate.status, 'live');
  assert.equal(data.g10Data.NOK.labour.employmentRate, 60.5);
  assert.equal(data.indicatorMeta.USD.us_unemployment_cps.status, 'live');
  assert.equal(data.legacyCotData.USD.latest.commercialNet, 1000);
  assert.equal(data.legacyCotData.USD.latest.nonCommercialNet, 1500);
  assert.equal(data.legacyCotData.USD.history.length, 2);
  assert.equal(data.cotData.USD.latest.leveragedNet, 2000);
  assert.equal(data.marketData.quotes['EUR/USD'].price, 1.2345);
  assert.equal(data.extendedDataHealth.feeds['FRED US macro and Treasury'].status, 'not_configured');

  // Advance the release-feed cache window because this test deliberately
  // simulates a fresh provider response within the same test process.
  data.coreFeedLastAttempt = {};
  // An individual country missing from a source response must be marked STALE.
  omitJPYFromCPI = true;
  const countryPartial = await refreshLiveData(data);
  assert.equal(countryPartial.status, 'partial');
  assert.equal(countryPartial.countryCoverage['OECD headline CPI'].countriesUpdated, 9);
  assert.equal(data.indicatorMeta.JPY.cpi_yoy.status, 'stale');

  // Force a new feed cycle for the outage scenario as well.
  data.coreFeedLastAttempt = {};
  // A feed outage must not silently promote the previous observation to LIVE.
  omitJPYFromCPI = false;
  failGDP = true;
  const partial = await refreshLiveData(data);
  assert.equal(partial.status, 'partial');
  assert.equal(partial.coreFeedsOk, 4);
  assert.equal(data.indicatorMeta.USD.gdp_growth.status, 'stale');
  assert.equal(data.indicatorMeta.USD.gdp_growth.period, '2026-Q3');

  fs.rmSync(process.env.DATA_SNAPSHOT_DIR, { recursive: true, force: true });
  process.stdout.write('PASS: G10 coverage, source periods, SEK/NOK creation, 10Y yields, partial-country handling, and stale-feed failure handling.\n');
}

main().catch(error => {
  process.stderr.write((error && error.stack ? error.stack : String(error)) + '\n');
  process.exitCode = 1;
});