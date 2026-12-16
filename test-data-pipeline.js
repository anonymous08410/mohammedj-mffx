'use strict';

// Offline integration test for the G10 macro data pipeline.
// Runs with: npm test
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { getPolicyRateStatus, ageDays, fetchOecdCpi, fetchOecdUnemployment, fetchOecdGdp, fetchOecdLongTermYields } = require('./macroDataProviders');

process.env.TWELVEDATA_API_KEY = 'test-key';
process.env.TWELVEDATA_REQUEST_SPACING_MS = '0'; // keep offline mocked tests fast
process.env.BLS_API_KEY = 'offline-test-key';
process.env.FRED_API_KEY = 'offline-fred-test-key';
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

function makeEurostatJsonStat(datasetCode, geoCode) {
  const specs = {
    prc_hicp_minr: {
      ids:['freq','unit','coicop18','geo','time'],
      codes:{freq:['M'],unit:['RCH_A'],coicop18:['TOTAL'],geo:['EA20'],time:['2026M10','2026M11']},
      values:[2.3,2.4]
    },
    une_rt_m: {
      ids:['freq','age','s_adj','unit','sex','geo','time'],
      codes:{freq:['M'],age:['TOTAL'],s_adj:['SA'],unit:['PC_ACT'],sex:['T'],geo:['EA'],time:['2026M09','2026M10']},
      values:[6.4,6.3]
    },
    namq_10_gdp: {
      ids:['freq','unit','na_item','s_adj','geo','time'],
      codes:{freq:['Q'],unit:['CLV_PCH_SM'],na_item:['B1GQ'],s_adj:['SCA'],geo:['NO'],time:['2026Q2','2026Q3']},
      values:[1.2,1.3]
    },
    irt_lt_mcby_m: {
      ids:['freq','int_rt','geo','time'],
      codes:{freq:['M'],int_rt:['MCBY'],geo:['EA21'],time:['2026M09','2026M10']},
      values:[2.8,2.9]
    }
  };
  const spec = specs[datasetCode];
  if (!spec) throw new Error('Unexpected Eurostat dataset in test: ' + datasetCode);
  if (geoCode && spec.codes.geo) spec.codes.geo = [geoCode];
  const size = spec.ids.map(id => spec.codes[id].length);
  const dimension = {};
  for (const id of spec.ids) {
    const codes = spec.codes[id];
    dimension[id] = {
      label:id,
      category:{
        index:Object.fromEntries(codes.map((code,index) => [code,index])),
        label:Object.fromEntries(codes.map(code => [code,code]))
      }
    };
  }
  const values = {};
  for (let timeIndex=0; timeIndex<spec.codes.time.length; timeIndex++) {
    let flatIndex = 0;
    for (let dimensionIndex=0; dimensionIndex<spec.ids.length; dimensionIndex++) {
      flatIndex = flatIndex * size[dimensionIndex] +
        (spec.ids[dimensionIndex] === 'time' ? timeIndex : 0);
    }
    values[String(flatIndex)] = spec.values[timeIndex];
  }
  return {version:'2.0',class:'dataset',id:spec.ids,size,dimension,value:values};
}

let failGDP = false;
let omitJPYFromCPI = false;
let failOecdFeeds = false;
let blsV1FallbackCalls = 0;
global.fetch = async function (url, options) {
  if (failOecdFeeds && String(url).includes('sdmx.oecd.org')) {
    throw new Error('HTTP 429 from sdmx.oecd.org');
  }
  if (String(url).includes('/14700/metadata')) {
    return response(JSON.stringify({
      id:['VareTjenesteGrp','ContentsCode','Tid'],
      size:[1,1,13],
      dimension:{
        VareTjenesteGrp:{category:{index:{'00':0},label:{'00':'Total'}}},
        ContentsCode:{category:{index:{Tolvmanedersendring:0},label:{Tolvmanedersendring:'12-month change'}}},
        Tid:{category:{index:Object.fromEntries(Array.from({length:13},(_,i)=>{
          const d=new Date(Date.UTC(2025,10+i,1));
          return [d.getUTCFullYear()+'M'+String(d.getUTCMonth()+1).padStart(2,'0'),i];
        }))}}
      }
    }));
  }
  if (String(url).includes('/14700/data')) {
    return response(JSON.stringify({
      id:['VareTjenesteGrp','ContentsCode','Tid'],size:[1,1,13],
      dimension:{
        VareTjenesteGrp:{category:{index:{'00':0}}},
        ContentsCode:{category:{index:{Tolvmanedersendring:0}}},
        Tid:{category:{index:Object.fromEntries(Array.from({length:13},(_,i)=>{
          const d=new Date(Date.UTC(2025,10+i,1));
          return [d.getUTCFullYear()+'M'+String(d.getUTCMonth()+1).padStart(2,'0'),i];
        }))}}
      },
      value:Array.from({length:13},(_,i)=>i===12?103.2:100+i*0.25)
    }));
  }
  if (String(url).includes('ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/')) {
    const eurostatUrl = new URL(String(url));
    const datasetCode = eurostatUrl.pathname.split('/').pop();
    if (datasetCode === 'une_rt_m') {
      assert.equal(eurostatUrl.searchParams.get('age'), 'TOTAL',
        'Eurostat unemployment request must use the total age-class category represented by the fixture.');
    }
    const geoCode = eurostatUrl.searchParams.get('geo');
    return response(JSON.stringify(makeEurostatJsonStat(datasetCode, geoCode)));
  }
  if (String(url).includes('api.stlouisfed.org/fred/series/observations')) {
    const seriesId = new URL(String(url)).searchParams.get('series_id');
    const latestDate = '2026-11-01';
    const priorDate = '2026-10-01';
    const observations = {
      DGS2: [{date:'2026-12-11',value:'3.50'},{date:'2026-12-10',value:'3.48'}],
      DGS10: [{date:'2026-12-11',value:'4.10'},{date:'2026-12-10',value:'4.08'}],
      DGS30: [{date:'2026-12-11',value:'4.55'},{date:'2026-12-10',value:'4.52'}],
      DFII5: [{date:'2026-12-11',value:'1.60'},{date:'2026-12-10',value:'1.58'}],
      DFII10: [{date:'2026-12-11',value:'1.85'},{date:'2026-12-10',value:'1.82'}],
      T5YIE: [{date:'2026-12-11',value:'2.20'},{date:'2026-12-10',value:'2.18'}],
      T10YIE: [{date:'2026-12-11',value:'2.30'},{date:'2026-12-10',value:'2.28'}],
      ICSA: [{date:'2026-12-12',value:'220000'},{date:'2026-12-05',value:'225000'}],
      CCSA: [{date:'2026-12-12',value:'1900000'},{date:'2026-12-05',value:'1910000'}],
      UNRATE: [{date:latestDate,value:'4.1'},{date:priorDate,value:'4.2'}],
      CIVPART: [{date:latestDate,value:'61.8'},{date:priorDate,value:'61.7'}],
      EMRATIO: [{date:latestDate,value:'59.3'},{date:priorDate,value:'59.2'}],
      PAYEMS: [{date:latestDate,value:'158000'},{date:priorDate,value:'157850'}],
      CES0500000003: [{date:latestDate,value:'38.0'},{date:'2025-11-01',value:'36.5'}],
      AWHAETP: [{date:latestDate,value:'34.4'},{date:priorDate,value:'34.3'}],
      JTSJOL: [{date:latestDate,value:'7200'},{date:priorDate,value:'7100'}],
      JTSHIL: [{date:latestDate,value:'5365'},{date:priorDate,value:'5469'}],
      JTSQUL: [{date:latestDate,value:'3300'},{date:priorDate,value:'3434'}],
      JTSLDL: [{date:latestDate,value:'1567'},{date:priorDate,value:'1657'}]
    };
    if (seriesId === 'PCEPI' || seriesId === 'PCEPILFE') {
      const base = seriesId === 'PCEPI' ? 110 : 105;
      observations[seriesId] = Array.from({length:13},(_,index) => {
        const month = new Date(Date.UTC(2026,10-index,1)).toISOString().slice(0,10);
        return {date:month,value:String(base-index)};
      });
    }
    if (!observations[seriesId]) throw new Error('Unexpected FRED series in test: ' + seriesId);
    return response(JSON.stringify({observations:observations[seriesId]}));
  }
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
  const tomorrow = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  assert.equal(ageDays(tomorrow), Infinity, 'future-dated observations must be rejected as stale/invalid');
  const { refreshLiveData, ensureIntegrityModel } = require('./dataFetcher');
  const { fetchBlsLabour } = require('./extendedDataProviders');

  // Startup must replace the seeded USD value with the dated official range
  // before any asynchronous provider refresh has completed.
  const bootstrapData = makeData();
  bootstrapData.g10Data.USD.rate = 3.75;
  ensureIntegrityModel(bootstrapData, '2026-12-14');
  assert.equal(bootstrapData.g10Data.USD.rate, 4.125);
  assert.equal(bootstrapData.indicatorMeta.USD.policy_rate.status, 'live');
  assert.equal(bootstrapData.indicatorMeta.USD.policy_rate.rateLower, 4.00);
  assert.equal(bootstrapData.indicatorMeta.USD.policy_rate.rateUpper, 4.25);
  assert.equal(bootstrapData.indicatorMeta.USD.policy_rate.period, '2026-12-10');
  assert.equal(bootstrapData.indicatorMeta.USD.policy_rate.sourceCheckedAt, '2026-12-14');
  assert.equal(bootstrapData.centralBanks.length, 10);

  // Test direct BLS v2 quota fallback independently from the FRED-backed
  // production path used when FRED_API_KEY is configured.
  const savedFredKey = process.env.FRED_API_KEY;
  delete process.env.FRED_API_KEY;
  const directBlsData = makeData();
  const directBls = await fetchBlsLabour(directBlsData);
  process.env.FRED_API_KEY = savedFredKey;
  assert.equal(directBls.apiVersion, 'v1');

  const data = makeData();
  const healthy = await refreshLiveData(data);
  // The reference date is 16 December 2026. Sweden's scheduled policy decision
  // is due today, so its last-confirmed rate is deliberately marked stale and
  // the policy-rate feed must not be reported as fully healthy.
  assert.equal(healthy.status, 'partial', 'a policy rate due for review must keep overall health partial');
  assert.equal(healthy.coreFeedsOk, 4);
  assert.ok(healthy.feeds['Official G10 policy rates'].staleCurrencies.includes('SEK'),
    'the SEK benchmark must be excluded when its scheduled decision date arrives');
  assert.ok(blsV1FallbackCalls >= 1, 'BLS should fall back to public v1 when the registered v2 daily quota is exhausted');
  assert.equal(Object.keys(data.g10Data).length, 10, 'SEK and NOK should be added');
  assert.equal(healthy.countryCoverage['Official G10 policy rates'].countriesUpdated, 10);
  const expectedPolicyRates = {
    USD: 4.125, EUR: 2.50, GBP: 4.00, JPY: 1.25, CAD: 2.75,
    AUD: 4.85, NZD: 3.00, CHF: 0.00, SEK: 2.00, NOK: 4.50
  };
  const nextDecisionDates = {
    USD:'2027-01-27', EUR:'2026-12-17', GBP:'2026-12-17', JPY:'2026-12-18',
    CAD:'2027-01-27', AUD:'2027-02-09', NZD:'2027-02-10',
    CHF:'2027-03-18', SEK:'2026-12-16', NOK:'2026-12-17'
  };
  for (const [code, expected] of Object.entries(expectedPolicyRates)) {
    assert.equal(data.g10Data[code].rate, expected, code + ' official policy benchmark');
    assert.equal(bootstrapData.indicatorMeta[code].policy_rate.status, 'live', code + ' should be live on the 14 December reference date');
    assert.equal(bootstrapData.indicatorMeta[code].policy_rate.nextDecisionDate, nextDecisionDates[code], code + ' next publication date');
    assert.ok(bootstrapData.indicatorMeta[code].policy_rate.sourceUrl, code + ' official source URL must be present');
  }
  assert.equal(getPolicyRateStatus({decisionDate:'2026-11-04',nextDecisionDate:'2026-12-16'}, '2026-12-15'), 'live');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-11-04',nextDecisionDate:'2026-12-16'}, '2026-12-16'), 'stale');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-10-29',nextDecisionDate:'2026-12-17'}, '2026-12-16'), 'live');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-10-29',nextDecisionDate:'2026-12-17'}, '2026-12-17'), 'stale');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-09-18',nextDecisionDate:'2026-12-18'}, '2026-12-17'), 'live');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-09-18',nextDecisionDate:'2026-12-18'}, '2026-12-18'), 'stale');
  assert.equal(data.indicatorMeta.USD.policy_rate.rateLower, 4.00);
  assert.equal(data.indicatorMeta.USD.policy_rate.rateUpper, 4.25);
  assert.equal(data.indicatorMeta.USD.policy_rate.benchmark, 'Federal funds target-range midpoint');
  assert.equal(data.indicatorMeta.USD.policy_rate.decisionDate, '2026-12-09');
  assert.equal(data.indicatorMeta.USD.policy_rate.effectiveDate, '2026-12-10');
  assert.equal(data.indicatorMeta.USD.policy_rate.nextDecisionDate, '2027-01-27');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-11-04',nextDecisionDate:'2026-12-16'}, '2026-12-15'), 'live');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-11-04',nextDecisionDate:'2026-12-16'}, '2026-12-16'), 'stale');
  assert.equal(getPolicyRateStatus({decisionDate:'2026-08-01'}, '2026-12-14'), 'stale');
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
  assert.equal(data.g10Data.USD.yieldCurve['10Y'], 4.1);
  assert.equal(data.centralBanks.length, 10);
  assert.equal(data.indicatorMeta.USD.employment_change.status, 'live');
  assert.equal(data.g10Data.USD.labour.employmentChange, 150);
  assert.equal(data.indicatorMeta.USD.wage_growth.status, 'live');
  assert.equal(data.indicatorMeta.USD.job_openings.status, 'live');
  assert.equal(data.indicatorMeta.NOK.participation_rate.status, 'live');
  assert.equal(data.indicatorMeta.NOK.employment_rate.status, 'live');
  assert.equal(data.g10Data.NOK.labour.employmentRate, 60.5);
  assert.equal(data.indicatorMeta.USD.us_unemployment_cps.status, 'live');
  assert.equal(data.indicatorMeta.USD.unemployment.status, 'live');
  assert.equal(data.g10Data.USD.macroData.unemployment, 4.1);
  assert.equal(data.indicatorMeta.USD.participation_rate.status, 'live');
  assert.equal(data.indicatorMeta.USD.us_employment_population_ratio_cps.status, 'live');
  assert.equal(data.g10Data.USD.labour.employmentChange, 150);
  assert.equal(data.indicatorMeta.USD.average_hourly_earnings.status, 'live');
  assert.equal(data.indicatorMeta.USD.average_weekly_hours.status, 'live');
  assert.equal(data.indicatorMeta.USD.job_openings.status, 'live');
  assert.equal(data.indicatorMeta.USD.hires.status, 'live');
  assert.equal(data.indicatorMeta.USD.quits.status, 'live');
  assert.equal(data.indicatorMeta.USD.layoffs.status, 'live');
  assert.equal(data.indicatorMeta.USD.wage_growth.status, 'live');
  assert.equal(data.extendedDataHealth.feeds['BLS US labour'].status, 'covered_by_fred');
  assert.equal(data.legacyCotData.USD.latest.commercialNet, 1000);
  assert.equal(data.legacyCotData.USD.latest.nonCommercialNet, 1500);
  assert.equal(data.legacyCotData.USD.history.length, 2);
  assert.equal(data.cotData.USD.latest.leveragedNet, 2000);
  assert.equal(data.marketData.quotes['EUR/USD'].price, 1.2345);
  assert.equal(data.extendedDataHealth.feeds['FRED US macro and Treasury'].status, 'ok');

  // When OECD's SDMX endpoint is blocked, only the verified Eurostat euro-area
  // series should be returned. No synthetic values or 10/10 coverage is allowed.
  failOecdFeeds = true;
  const [fallbackCpi, fallbackUnemployment, fallbackGdp, fallbackYields] = await Promise.all([
    fetchOecdCpi(), fetchOecdUnemployment(), fetchOecdGdp(), fetchOecdLongTermYields()
  ]);
  failOecdFeeds = false;
  for (const [currency, geo] of Object.entries({EUR:'EA20'})) {
    assert.equal(fallbackCpi[currency].value, 2.4, currency + ' HICP value');
    assert.equal(fallbackCpi[currency].period, '2026-11', currency + ' HICP period');
    assert.equal(fallbackCpi[currency].referenceArea, geo, currency + ' HICP geography');
    assert.match(fallbackCpi[currency].source, /Eurostat HICP/);
  }
  assert.equal(fallbackCpi.NOK.source, 'Statistics Norway (SSB), Consumer Price Index, all items');
  assert.equal(fallbackCpi.NOK.period, '2026-11');
  assert.ok(Math.abs(fallbackCpi.NOK.value - 3.2) < 1e-9, 'Norway national CPI should use SSB-published 12-month change');
  assert.equal(fallbackCpi.status, 'partial');
  assert.equal(fallbackCpi.USD, undefined);
  for (const [currency, geo] of Object.entries({EUR:'EA21'})) {
    assert.equal(fallbackUnemployment[currency].value, 6.3, currency + ' unemployment value');
    assert.equal(fallbackUnemployment[currency].period, '2026-10', currency + ' unemployment period');
    assert.equal(fallbackUnemployment[currency].referenceArea, geo, currency + ' unemployment geography');
    assert.match(fallbackUnemployment[currency].source, /Eurostat monthly/);
  }
  assert.equal(fallbackUnemployment.status, 'partial');
  assert.equal(fallbackUnemployment.CAD, undefined);
  for (const [currency, geo] of Object.entries({EUR:'EA21',NOK:'NO',CHF:'CH',SEK:'SE'})) {
    assert.equal(fallbackGdp[currency].value, 1.3, currency + ' GDP value');
    assert.equal(fallbackGdp[currency].period, '2026-Q3', currency + ' GDP period');
    assert.equal(fallbackGdp[currency].referenceArea, geo, currency + ' GDP geography');
    assert.match(fallbackGdp[currency].source, /Eurostat quarterly/);
  }
  assert.equal(fallbackGdp.status, 'partial');
  assert.equal(fallbackGdp.JPY, undefined);
  for (const [currency, geo] of Object.entries({EUR:'EA'})) {
    assert.equal(fallbackYields[currency].value, 2.9, currency + ' 10Y yield value');
    assert.equal(fallbackYields[currency].period, '2026-10', currency + ' 10Y yield period');
    assert.equal(fallbackYields[currency].referenceArea, geo, currency + ' 10Y yield geography');
    assert.match(fallbackYields[currency].source, /Eurostat EMU convergence/);
  }
  assert.equal(fallbackYields.status, 'partial');
  assert.equal(fallbackYields.CHF, undefined);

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
  assert.equal(partial.coreFeedsOk, 3);
  // The verified Eurostat GDP dataset does not publish U.S. observations;
  // do not present an unsupported geography as a live fallback.
  assert.equal(data.indicatorMeta.USD.gdp_growth.status, 'stale');
  // Japan is not in this Eurostat GDP fallback map and must retain its stale marker.
  assert.equal(data.indicatorMeta.JPY.gdp_growth.status, 'stale');

  fs.rmSync(process.env.DATA_SNAPSHOT_DIR, { recursive: true, force: true });
  process.stdout.write('PASS: G10 coverage, source periods, SEK/NOK creation, 10Y yields, partial-country handling, and stale-feed failure handling.\n');
}

main().catch(error => {
  process.stderr.write((error && error.stack ? error.stack : String(error)) + '\n');
  process.exitCode = 1;
});