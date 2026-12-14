'use strict';

// Restrict the BIS query at source to daily/monthly observations for G10 areas.
// The previous wildcard key downloaded the global policy-rate dataset before filtering locally.
// Query only G10 policy-rate series; frequency and reference area are the two BIS key dimensions.
const BIS_POLICY_BASE = 'https://stats.bis.org/api/v1/data/WS_CBPOL/';
const OECD_BASE = 'https://sdmx.oecd.org/public/rest/data/';
const CPI_FLOW = 'OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0/';
const HICP_FLOW = 'OECD.SDD.TPS,DSD_PRICES@DF_PRICES_HICP,1.0/';
const LFS_FLOW = 'OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0/';
const GDP_FLOW = 'OECD.SDD.NAD,DSD_NAMAIN1@DF_QNA_EXPENDITURE_GROWTH_OECD,1.1/';
const FINMARK_FLOW = 'OECD.SDD.STES,DSD_STES@DF_FINMARK,4.0/';

const G10 = {
  USD: { name: 'United States', flag: '🇺🇸', bis: ['US'], oecd: ['USA'], cpiFreq: 'M' },
  EUR: { name: 'Euro area', flag: '🇪🇺', bis: ['XM'], oecd: ['EA'], cpiFreq: 'M' },
  GBP: { name: 'United Kingdom', flag: '🇬🇧', bis: ['GB'], oecd: ['GBR'], cpiFreq: 'M' },
  JPY: { name: 'Japan', flag: '🇯🇵', bis: ['JP'], oecd: ['JPN'], cpiFreq: 'M' },
  CAD: { name: 'Canada', flag: '🇨🇦', bis: ['CA'], oecd: ['CAN'], cpiFreq: 'M' },
  AUD: { name: 'Australia', flag: '🇦🇺', bis: ['AU'], oecd: ['AUS'], cpiFreq: 'Q' },
  NZD: { name: 'New Zealand', flag: '🇳🇿', bis: ['NZ'], oecd: ['NZL'], cpiFreq: 'Q' },
  CHF: { name: 'Switzerland', flag: '🇨🇭', bis: ['CH'], oecd: ['CHE'], cpiFreq: 'M' },
  SEK: { name: 'Sweden', flag: '🇸🇪', bis: ['SE'], oecd: ['SWE'], cpiFreq: 'M' },
  NOK: { name: 'Norway', flag: '🇳🇴', bis: ['NO'], oecd: ['NOR'], cpiFreq: 'M' }
};

// Current comparison benchmarks verified against each central bank's latest
// published monetary-policy decision as of 14 December 2026. BIS remains the
// historical series; the values below are the official current decision levels.
const OFFICIAL_POLICY_RATE_BENCHMARKS = {
  USD: {
    value: 4.125, rateLower: 4.00, rateUpper: 4.25,
    benchmark: 'Federal funds target-range midpoint',
    decisionDate: '2026-12-09', effectiveDate: '2026-12-10', nextDecisionDate: '2027-01-27',
    source: 'Federal Reserve FOMC target range',
    sourceUrl: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm',
    note: 'FOMC target range is 4.00%–4.25%. The 4.125% midpoint is used only for cross-country rate differentials.'
  },
  EUR: {
    value: 2.50, benchmark: 'ECB deposit facility rate',
    decisionDate: '2026-10-29', nextDecisionDate: '2026-12-17',
    source: 'European Central Bank deposit facility rate',
    sourceUrl: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp261029~9a493adf17.en.html',
    note: 'The ECB deposit facility rate is used as the euro-area policy benchmark; it is distinct from the main refinancing and marginal lending rates.'
  },
  GBP: {
    value: 4.00, benchmark: 'Bank of England Bank Rate',
    decisionDate: '2026-11-04', nextDecisionDate: '2026-12-17',
    source: 'Bank of England Bank Rate',
    sourceUrl: 'https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2026/november-2026/',
    note: 'Bank Rate following the Monetary Policy Committee decision on 4 November 2026.'
  },
  JPY: {
    value: 1.25, benchmark: 'BoJ uncollateralized overnight call-rate guideline',
    decisionDate: '2026-09-18', effectiveDate: '2026-09-24', nextDecisionDate: '2026-12-18',
    source: 'Bank of Japan operating target',
    sourceUrl: 'https://www.boj.or.jp/en/mopo/mpmsche_minu/minu_2026/g260918.pdf',
    note: 'The Bank of Japan guides the uncollateralized overnight call rate to around 1.25%.'
  },
  CAD: {
    value: 2.75, benchmark: 'Bank of Canada overnight rate target',
    decisionDate: '2026-12-09', nextDecisionDate: '2027-01-27',
    source: 'Bank of Canada target for the overnight rate',
    sourceUrl: 'https://www.bankofcanada.ca/2026/12/fad-press-release-2026-12-09/',
    note: 'The target for the overnight rate was raised to 2.75% on 9 December 2026.'
  },
  AUD: {
    value: 4.85, benchmark: 'RBA cash rate target',
    decisionDate: '2026-12-08', effectiveDate: '2026-12-09', nextDecisionDate: '2027-02-09',
    source: 'Reserve Bank of Australia cash rate target',
    sourceUrl: 'https://www.rba.gov.au/media-releases/2026/mr-26-33.html',
    note: 'Cash rate target unchanged at 4.85%, effective 9 December 2026.'
  },
  NZD: {
    value: 3.00, benchmark: 'RBNZ Official Cash Rate',
    decisionDate: '2026-12-09', effectiveDate: '2026-12-09', nextDecisionDate: '2027-02-10',
    source: 'Reserve Bank of New Zealand Official Cash Rate',
    sourceUrl: 'https://www.rbnz.govt.nz/monetary-policy/monetary-policy-statement/monetary-policy-statements/2026/dec-12-09/monetary-policy-statement-december-2026',
    note: 'The Monetary Policy Committee increased the OCR to 3.0% on 9 December 2026.'
  },
  CHF: {
    value: 0.00, benchmark: 'SNB policy rate',
    decisionDate: '2026-12-10', effectiveDate: '2026-12-10', nextDecisionDate: '2027-03-18',
    source: 'Swiss National Bank policy rate',
    sourceUrl: 'https://www.snb.ch/en/publications/communication/press-releases-restricted/pre_20261210',
    note: 'The SNB left its policy rate unchanged at 0% on 10 December 2026.'
  },
  SEK: {
    value: 2.00, benchmark: 'Riksbank policy rate',
    decisionDate: '2026-11-04', effectiveDate: '2026-11-11', nextDecisionDate: '2026-12-16',
    source: 'Sveriges Riksbank policy rate',
    sourceUrl: 'https://www.riksbank.se/en-gb/monetary-policy/what-is-monetary-policy/what-is-the-policy-rate-forecast/',
    note: 'The policy rate is 2.00%, applicable from 11 November 2026.'
  },
  NOK: {
    value: 4.50, benchmark: 'Norges Bank policy rate',
    decisionDate: '2026-11-04', effectiveDate: '2026-11-06', nextDecisionDate: '2026-12-17',
    source: 'Norges Bank policy rate',
    sourceUrl: 'https://www.norges-bank.no/en/topics/monetary-policy/Monetary-policy-meetings/2026/november-2026/',
    note: 'The policy rate was kept at 4.50%, effective from 6 November 2026.'
  }
};

function getPolicyRateStatus(benchmark, asOfDate) {
  const asOf = String(asOfDate || new Date().toISOString().slice(0, 10));
  if (benchmark && benchmark.nextDecisionDate && asOf >= benchmark.nextDecisionDate) return 'stale';
  const decision = benchmark && benchmark.decisionDate;
  if (decision) {
    const decisionMs = Date.parse(decision + 'T00:00:00Z');
    const asOfMs = Date.parse(asOf + 'T00:00:00Z');
    if (Number.isFinite(decisionMs) && Number.isFinite(asOfMs) &&
        (asOfMs - decisionMs) / 86400000 > 120) return 'stale';
  }
  return 'live';
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') {
      row.push(cell.replace(/\r$/, ''));
      if (row.some(v => v !== '')) rows.push(row);
      row = []; cell = '';
    } else cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell.replace(/\r$/, ''));
    if (row.some(v => v !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().replace(/^\ufeff/, '').toUpperCase());
  return rows.slice(1).map(values => {
    const item = {};
    headers.forEach((header, index) => { item[header] = (values[index] || '').trim(); });
    return item;
  });
}

async function fetchText(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 25000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'text/csv, text/plain;q=0.9, */*;q=0.8',
        'User-Agent': 'G10-Macro-Dashboard/2.0'
      }
    });
    if (!response.ok) throw new Error('HTTP ' + response.status + ' from ' + new URL(url).hostname);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

function parsePeriodDate(period) {
  if (!period) return null;
  const quarter = String(period).match(/^(\d{4})-Q([1-4])$/i);
  if (quarter) return new Date(Date.UTC(Number(quarter[1]), (Number(quarter[2]) - 1) * 3, 1));
  const month = String(period).match(/^(\d{4})-(\d{2})$/);
  if (month) return new Date(Date.UTC(Number(month[1]), Number(month[2]) - 1, 1));
  const date = new Date(period);
  return Number.isNaN(date.getTime()) ? null : date;
}

function ageDays(period) {
  const date = parsePeriodDate(period);
  return date ? Math.max(0, (Date.now() - date.getTime()) / 86400000) : Infinity;
}

function latestByArea(rows, aliases) {
  const candidates = rows.filter(r => r.REF_AREA && r.TIME_PERIOD && r.OBS_VALUE !== '' && r.OBS_VALUE !== '.' && Number.isFinite(Number(r.OBS_VALUE)));
  const result = {};
  for (const [ccy, areaAliases] of Object.entries(aliases)) {
    const matches = candidates.filter(r => areaAliases.includes(r.REF_AREA));
    matches.sort((a, b) => (parsePeriodDate(b.TIME_PERIOD)?.getTime() || 0) - (parsePeriodDate(a.TIME_PERIOD)?.getTime() || 0));
    if (matches.length) result[ccy] = matches[0];
  }
  return result;
}

function blankTemplate(value) {
  if (typeof value === 'number') return null;
  if (Array.isArray(value)) return value.map(blankTemplate);
  if (value && typeof value === 'object') {
    const output = {};
    for (const [key, item] of Object.entries(value)) output[key] = blankTemplate(item);
    return output;
  }
  return null;
}

function ensureCurrency(data, ccy) {
  if (!data.g10Data) data.g10Data = {};
  if (!data.g10Data[ccy]) {
    const meta = G10[ccy];
    // Clone the existing country schema so every older dashboard tab can
    // render, but blank every metric. Never copy another country's values.
    const template = data.g10Data.CHF || Object.values(data.g10Data)[0] || {};
    const blank = blankTemplate(template);
    blank.name = meta.name;
    blank.flag = meta.flag;
    blank.rate = null;
    blank.inflation = null;
    blank.rateExpectation = null;
    blank.macroData = Object.assign({}, blank.macroData || {}, {
      cpi_yoy: null, unemployment: null, gdpGrowth: null,
      coreInflation: null, ppi_yoy: null, wageGrowth: null,
      participationRate: null, manufacturingPmi: null,
      servicesPmi: null, compositePmi: null
    });
    data.g10Data[ccy] = blank;
  }
  data.g10Data[ccy].macroData = data.g10Data[ccy].macroData || {};
  return data.g10Data[ccy];
}

function setMeta(data, ccy, key, fields) {
  data.indicatorMeta = data.indicatorMeta || {};
  data.indicatorMeta[ccy] = data.indicatorMeta[ccy] || {};
  const values = Object.assign({}, fields || {});
  const historyRows = Array.isArray(values.history) ? values.history : [];
  delete values.history;
  const retrievedAt = new Date().toISOString();
  const meta = data.indicatorMeta[ccy][key] = Object.assign({}, values, { retrievedAt, status: values.status || 'live' });
  data.liveFields = data.liveFields || {};
  data.liveFields[ccy + '.' + key] = retrievedAt;

  // Keep actual observations by source period rather than inventing a value for each polling run.
  const points = historyRows.length ? historyRows : (meta.period && Number.isFinite(Number(meta.value))
    ? [{period:meta.period,value:Number(meta.value)}] : []);
  if (points.length) {
    data.indicatorHistory = data.indicatorHistory || {};
    data.indicatorHistory[ccy] = data.indicatorHistory[ccy] || {};
    const history = data.indicatorHistory[ccy][key] || [];
    points.forEach(function (row) {
      if (!row || !row.period || !Number.isFinite(Number(row.value))) return;
      const point = { period: String(row.period), value: Number(row.value), source: meta.historySource || meta.source, retrievedAt };
      const index = history.findIndex(item => item.period === point.period);
      if (index >= 0) history[index] = point;
      else history.push(point);
    });
    history.sort((a, b) => String(a.period).localeCompare(String(b.period)));
    data.indicatorHistory[ccy][key] = history.slice(-2400);
  }
}

// Apply source-checked policy decisions synchronously at process startup.
 // This prevents seeded demo values being exposed while the slower BIS/history
 // refresh is still running. The next central-bank decision date controls staleness.
function applyOfficialPolicyRateBenchmarks(data, asOfDate) {
  const applied = {};
  const checkedDate = asOfDate || new Date().toISOString().slice(0, 10);
  for (const [ccy, benchmark] of Object.entries(OFFICIAL_POLICY_RATE_BENCHMARKS)) {
    const period = benchmark.effectiveDate || benchmark.decisionDate;
    const reading = Object.assign({}, benchmark, {
      period,
      frequency: 'Central-bank policy decision',
      status: getPolicyRateStatus(benchmark, checkedDate),
      sourceCheckedAt: checkedDate,
      history: [{ period, value: benchmark.value }]
    });
    ensureCurrency(data, ccy).rate = benchmark.value;
    setMeta(data, ccy, 'policy_rate', reading);
    applied[ccy] = reading;
  }
  return applied;
}

function csvUrl(base, key, startPeriod) {
  return base + key + '?startPeriod=' + encodeURIComponent(startPeriod) +
    '&dimensionAtObservation=AllDimensions&format=csvfile';
}

async function fetchBISPolicyRates() {
  // Keep the current daily observation separate from monthly chart history.
  // A combined five-year daily+monthly query was unnecessarily expensive on
  // the 512 MB Render instance and could exhaust Node's heap during startup.
  const areas = Array.from(new Set(Object.values(G10).flatMap(config => config.bis))).join('+');
  const dailySince = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
  const monthlySince = new Date(Date.now() - 5 * 365 * 86400000).toISOString().slice(0, 7);
  const rows = [];
  const failures = [];
  const queries = [
    { frequency: 'daily', key: 'D.' + areas, start: dailySince },
    { frequency: 'monthly', key: 'M.' + areas, start: monthlySince }
  ];
  for (const query of queries) {
    try {
      const url = csvUrl(BIS_POLICY_BASE, query.key, query.start);
      const responseText = await fetchText(url, 12000);
      const parsedRows = parseCsv(responseText);
      rows.push(...parsedRows);
      console.log('[BIS] ' + query.frequency + ' query returned ' + parsedRows.length + ' observations.');
    } catch (error) {
      failures.push(query.frequency + ': ' + String(error.message || error));
      console.error('[BIS] ' + query.frequency + ' query failed:', error.message);
    }
  }
  // A temporary BIS outage must not hide the separately verified official
  // current policy decisions below. Historical rows may be absent on that run.
  const result = {};
  for (const [ccy, config] of Object.entries(G10)) {
    let matches = rows.filter(r => config.bis.includes(r.REF_AREA) && r.OBS_VALUE !== '' && r.OBS_VALUE !== '.' && Number.isFinite(Number(r.OBS_VALUE)));
    if (!matches.length && ccy === 'EUR') {
      matches = rows.filter(r => ['XM'].includes(r.REF_AREA) && r.OBS_VALUE !== '' && r.OBS_VALUE !== '.' && Number.isFinite(Number(r.OBS_VALUE)));
    }
    if (!matches.length) continue;
    const daily = matches.filter(r => String(r.FREQ).toUpperCase().startsWith('D'));
    const monthly = matches.filter(r => String(r.FREQ).toUpperCase().startsWith('M'));
    const sortLatest = list => list.sort((a, b) =>
      (parsePeriodDate(b.TIME_PERIOD)?.getTime() || 0) - (parsePeriodDate(a.TIME_PERIOD)?.getTime() || 0));
    sortLatest(daily);
    sortLatest(monthly);
    let row = daily[0] && ageDays(daily[0].TIME_PERIOD) <= 45 ? daily[0] : monthly[0];
    if (!row) row = matches[0];
    if (!row || ageDays(row.TIME_PERIOD) > 100) continue;
    const multiplier = Number(row.UNIT_MULT || 0);
    const value = Number(row.OBS_VALUE) * (10 ** (Number.isFinite(multiplier) ? multiplier : 0));
    if (!Number.isFinite(value)) continue;
    const historyRows = (monthly.length ? monthly : daily.length ? daily : matches).slice().sort((a,b) =>
      (parsePeriodDate(a.TIME_PERIOD)?.getTime() || 0) - (parsePeriodDate(b.TIME_PERIOD)?.getTime() || 0)
    ).map(item => ({
      period: item.TIME_PERIOD,
      value: Number(item.OBS_VALUE) * (10 ** (Number(item.UNIT_MULT || 0)))
    })).filter(item => item.period && Number.isFinite(item.value));
    result[ccy] = {
      value, period: row.TIME_PERIOD, frequency: row.FREQ || 'Daily/monthly as supplied by BIS', history: historyRows,
      refArea: row.REF_AREA, title: row.TITLE || config.name + ' policy rate',
      source: 'Bank for International Settlements (BIS), Central bank policy rates',
      sourceUrl: 'https://data.bis.org/topics/CBPOL',
      note: 'BIS-selected main policy rate. For target corridors, BIS publishes its selected representative rate, normally the midpoint.'
    };
  }
  for (const [ccy, benchmark] of Object.entries(OFFICIAL_POLICY_RATE_BENCHMARKS)) {
    const historical = result[ccy] && Array.isArray(result[ccy].history) ? result[ccy].history : [];
    const period = benchmark.effectiveDate || benchmark.decisionDate;
    const periodTime = parsePeriodDate(period)?.getTime() || 0;
    const priorHistory = historical.filter(point => {
      const pointTime = parsePeriodDate(point.period)?.getTime() || 0;
      return pointTime > 0 && pointTime < periodTime;
    });
    priorHistory.push({ period, value: benchmark.value });
    priorHistory.sort((a, b) =>
      (parsePeriodDate(a.period)?.getTime() || 0) - (parsePeriodDate(b.period)?.getTime() || 0));
    result[ccy] = Object.assign({}, result[ccy] || {}, benchmark, {
      value: benchmark.value,
      period,
      frequency: 'Central-bank policy decision',
      history: priorHistory,
      historySource: 'BIS selected central-bank policy-rate historical series',
      status: getPolicyRateStatus(benchmark),
      note: benchmark.note
    });
  }
  if (failures.length) {
    result._feedWarnings = failures;
  }
  return result;
}

async function fetchOecdCpi() {
  // National headline CPI for non-euro G10 economies. Australia and New
  // Zealand publish quarterly CPI; the remaining countries use monthly CPI.
  const jobs = [
    {
      key: 'USA+GBR+JPN+CAN+CHE+SWE+NOR.M.N.CPI.PA._T.N.GY',
      start: (new Date().getUTCFullYear() - 5) + '-01',
      refs: { USD: ['USA'], GBP: ['GBR'], JPY: ['JPN'], CAD: ['CAN'], CHF: ['CHE'], SEK: ['SWE'], NOK: ['NOR'] },
      maxAge: 120,
      frequency: 'Monthly',
      definition: 'National headline CPI, total expenditure, year-over-year growth.'
    },
    {
      key: 'AUS+NZL.Q.N.CPI.PA._T.N.GY',
      start: (new Date().getUTCFullYear() - 5) + '-Q1',
      refs: { AUD: ['AUS'], NZD: ['NZL'] },
      maxAge: 190,
      frequency: 'Quarterly',
      definition: 'National headline CPI, total expenditure, year-over-year growth; quarterly publication.'
    }
  ];
  const fetched = await Promise.all(jobs.map(async job => ({
    job: job,
    rows: parseCsv(await fetchText(csvUrl(OECD_BASE + CPI_FLOW, job.key, job.start)))
  })));
  const output = {};
  for (const item of fetched) {
    const latest = latestByArea(item.rows, item.job.refs);
    for (const [ccy, row] of Object.entries(latest)) {
      if (ageDays(row.TIME_PERIOD) > item.job.maxAge) continue;
      output[ccy] = {
        value: Number(row.OBS_VALUE),
        period: row.TIME_PERIOD,
        frequency: item.job.frequency,
        source: 'OECD Data Explorer, Consumer price indices (national CPI)',
        sourceUrl: 'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.TPS&df%5Bid%5D=DSD_PRICES%40DF_PRICES_ALL',
        definition: item.job.definition,
        history: item.rows.filter(r => item.job.refs[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
          Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
      };
    }
  }

  // The euro area uses the harmonised index of consumer prices (HICP), not
  // Germany's national CPI and not an unharmonised euro-area CPI proxy.
  const hicpKey = 'EA.M.HICP.CPI.PA._T.N.GY';
  const hicpRows = parseCsv(await fetchText(
    csvUrl(OECD_BASE + HICP_FLOW, hicpKey, (new Date().getUTCFullYear() - 5) + '-01')
  ));
  const euro = latestByArea(hicpRows, { EUR: ['EA'] }).EUR;
  if (euro && ageDays(euro.TIME_PERIOD) <= 120) {
    output.EUR = {
      value: Number(euro.OBS_VALUE),
      period: euro.TIME_PERIOD,
      frequency: 'Monthly',
      source: 'OECD Data Explorer / Eurostat, Euro area Harmonised Index of Consumer Prices (HICP)',
      sourceUrl: 'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.TPS&df%5Bid%5D=DSD_PRICES%40DF_PRICES_HICP',
      definition: 'Euro area HICP, all-items, year-over-year growth; harmonised measure used for ECB price-stability analysis.',
      history: hicpRows.filter(r => r.REF_AREA === 'EA' && r.TIME_PERIOD &&
        Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
    };
  }
  return output;
}
async function fetchOecdUnemployment() {
  // OECD's published example query: monthly, seasonally adjusted,
  // both sexes, age 15+, all reference areas.
  const key = '..._Z.Y._T.Y_GE15..M';
  const url = csvUrl(OECD_BASE + LFS_FLOW, key, (new Date().getUTCFullYear() - 5) + '-01');
  const rows = parseCsv(await fetchText(url));
  const aliases = {
    USD: ['USA'], EUR: ['EA'], GBP: ['GBR'], JPY: ['JPN'], CAD: ['CAN'],
    AUD: ['AUS'], NZD: ['NZL'], CHF: ['CHE'], SEK: ['SWE'], NOK: ['NOR']
  };
  const latest = latestByArea(rows, aliases);
  const result = {};
  for (const [ccy, row] of Object.entries(latest)) {
    if (ageDays(row.TIME_PERIOD) > 120) continue;
    result[ccy] = {
      value: Number(row.OBS_VALUE),
      period: row.TIME_PERIOD,
      frequency: 'Monthly',
      source: 'OECD Data Explorer, Monthly unemployment rates',
      sourceUrl: 'https://data-explorer.oecd.org/s/2ai',
      definition: 'Unemployment rate, 15+, both sexes, seasonally adjusted; OECD harmonised definition.',
      history: rows.filter(r => aliases[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
        Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
    };
  }
  return result;
}
async function fetchOecdGdp() {
  // OECD's DSD example places REF_AREA in dimension 3, institutional sector
  // S1 (total economy), transaction B1GQ (GDP), transformation GY (year-on-year).
  // GY is deliberately used instead of G1 (quarter-on-quarter).
  const areas = 'USA+EA+GBR+JPN+CAN+AUS+NZL+CHE+SWE+NOR';
  const key = 'Q..' + areas + '.S1..B1GQ......GY.';
  const url = csvUrl(OECD_BASE + GDP_FLOW, key, (new Date().getUTCFullYear() - 5) + '-Q1');
  const rows = parseCsv(await fetchText(url));
  const aliases = {
    USD: ['USA'], EUR: ['EA'], GBP: ['GBR'], JPY: ['JPN'], CAD: ['CAN'],
    AUD: ['AUS'], NZD: ['NZL'], CHF: ['CHE'], SEK: ['SWE'], NOK: ['NOR']
  };
  const latest = latestByArea(rows, aliases);
  const result = {};
  for (const [ccy, row] of Object.entries(latest)) {
    if (ageDays(row.TIME_PERIOD) > 210) continue;
    result[ccy] = {
      value: Number(row.OBS_VALUE),
      period: row.TIME_PERIOD,
      frequency: 'Quarterly',
      source: 'OECD Data Explorer, Quarterly real GDP growth',
      sourceUrl: 'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.NAD&df%5Bid%5D=DSD_NAMAIN1%40DF_QNA_EXPENDITURE_GROWTH_OECD',
      definition: 'Real GDP growth, same quarter a year earlier (GY); not annualised quarter-on-quarter growth.',
      history: rows.filter(r => aliases[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
        Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
    };
  }
  return result;
}
async function fetchOecdLongTermYields() {
  // OECD Financial Market dataset: long-term government bond yields,
  // monthly average, percent per annum. Long-term rates refer to 10-year
  // government bonds; this is not a 2-year yield or a real yield.
  const areas = 'USA+EA+EA20+GBR+JPN+CAN+AUS+NZL+CHE+SWE+NOR';
  const key = areas + '.M.IRLT.PA.....';
  const url = csvUrl(OECD_BASE + FINMARK_FLOW, key, (new Date().getUTCFullYear() - 5) + '-01');
  const rows = parseCsv(await fetchText(url));
  const aliases = {
    USD: ['USA'], EUR: ['EA','EA20'], GBP: ['GBR'], JPY: ['JPN'], CAD: ['CAN'],
    AUD: ['AUS'], NZD: ['NZL'], CHF: ['CHE'], SEK: ['SWE'], NOK: ['NOR']
  };
  const latest = latestByArea(rows, aliases);
  const result = {};
  for (const [ccy, row] of Object.entries(latest)) {
    if (ageDays(row.TIME_PERIOD) > 120) continue;
    const older = result[ccy];
    if (older && (parsePeriodDate(older.period)?.getTime() || 0) >=
        (parsePeriodDate(row.TIME_PERIOD)?.getTime() || 0)) continue;
    result[ccy] = {
      value: Number(row.OBS_VALUE),
      period: row.TIME_PERIOD,
      frequency: 'Monthly average',
      source: 'OECD Data Explorer, Financial market — long-term interest rates',
      sourceUrl: 'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.STES&df%5Bid%5D=DSD_STES%40DF_FINMARK',
      definition: 'Long-term government bond yield for 10-year government bonds; monthly average, percent per annum. Nominal yield, not real yield.',
      history: rows.filter(r => aliases[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
        Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
    };
  }
  return result;
}

module.exports = {
  G10, ensureCurrency, setMeta,
  fetchBISPolicyRates, getPolicyRateStatus, applyOfficialPolicyRateBenchmarks, fetchOecdCpi, fetchOecdUnemployment, fetchOecdGdp,
  fetchOecdLongTermYields
};