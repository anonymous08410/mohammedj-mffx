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
  const maxAttempts = 3;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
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
      if (!response.ok) {
        const error = new Error('HTTP ' + response.status + ' from ' + new URL(url).hostname);
        error.status = response.status;
        throw error;
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      const status = Number(error && error.status);
      const retryable = status === 429 || status === 500 || status === 502 ||
        status === 503 || status === 504 || error.name === 'AbortError';
      if (!retryable || attempt === maxAttempts) throw error;
      // OECD and other public statistical APIs occasionally return transient
      // gateway errors. Retry only transient failures, with bounded backoff;
      // never turn a persistent outage into stale or fabricated observations.
      await new Promise(resolve => setTimeout(resolve, 300 * (2 ** (attempt - 1))));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('Public statistical data request failed.');
}

async function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 25000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json, */*;q=0.8', 'User-Agent': 'G10-Macro-Dashboard/2.0' }
    });
    if (!response.ok) throw new Error('HTTP ' + response.status + ' from ' + new URL(url).hostname);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const EUROSTAT_API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';

function eurostatCategoryEntries(dimension) {
  const index = dimension && dimension.category && dimension.category.index;
  if (Array.isArray(index)) return index.map((code, position) => [code, position]);
  if (index && typeof index === 'object') {
    return Object.entries(index).sort((a, b) => Number(a[1]) - Number(b[1]));
  }
  const labels = dimension && dimension.category && dimension.category.label;
  return labels && typeof labels === 'object' ? Object.keys(labels).map((code, position) => [code, position]) : [];
}

function normalizeEurostatPeriod(period) {
  const value = String(period || '');
  const month = value.match(/^(\d{4})M(\d{2})$/);
  if (month) return month[1] + '-' + month[2];
  const quarter = value.match(/^(\d{4})Q([1-4])$/);
  if (quarter) return quarter[1] + '-Q' + quarter[2];
  return value;
}

function parseEurostatJsonStat(dataset, selectedDimensions) {
  if (!dataset || !Array.isArray(dataset.id) || !Array.isArray(dataset.size) ||
      !dataset.dimension || dataset.value === undefined) {
    const detail = dataset && (dataset.message || dataset.error || dataset.label);
    throw new Error('Eurostat returned an unsupported JSON-stat dataset structure' +
      (detail ? ': ' + String(detail).slice(0, 180) : '.'));
  }
  const timePosition = dataset.id.indexOf('time');
  if (timePosition < 0) throw new Error('Eurostat response has no time dimension.');
  const selected = selectedDimensions || {};
  const dimensions = dataset.id.map(id => eurostatCategoryEntries(dataset.dimension[id]));
  const timeEntries = dimensions[timePosition];
  if (!timeEntries.length) throw new Error('Eurostat response has no time observations.');
  const records = [];
  for (const [timeCode] of timeEntries) {
    let flatIndex = 0;
    for (let dimensionIndex = 0; dimensionIndex < dataset.id.length; dimensionIndex++) {
      const id = dataset.id[dimensionIndex];
      const entries = dimensions[dimensionIndex];
      const wanted = id === 'time' ? timeCode : selected[id];
      let entry = wanted !== undefined
        ? entries.find(item => String(item[0]) === String(wanted))
        : (entries.length ? entries[0] : null);
      // Eurostat can omit category metadata for a dimension constrained to a
      // single code. JSON-stat still retains that dimension with size 1, so its
      // only possible coordinate is zero. Never apply this to an unconstrained
      // or multi-valued dimension: that would risk assigning the wrong series.
      if (!entry && wanted !== undefined && Number(dataset.size[dimensionIndex]) === 1 &&
          entries.length === 0) entry = [String(wanted), 0];
      if (!entry) {
        throw new Error('Eurostat response has no usable category for dimension ' + id +
          (wanted !== undefined ? ' (requested ' + wanted + ')' : '') +
          '; size=' + String(dataset.size[dimensionIndex]) +
          '; categoryKeys=' + Object.keys(dataset.dimension[id] && dataset.dimension[id].category || {}).join(',') +
          '; indexType=' + typeof (dataset.dimension[id] && dataset.dimension[id].category && dataset.dimension[id].category.index) + '.');
      }
      flatIndex = flatIndex * Number(dataset.size[dimensionIndex]) + Number(entry[1]);
    }
    const raw = Array.isArray(dataset.value)
      ? dataset.value[flatIndex]
      : dataset.value[String(flatIndex)];
    if (raw === null || raw === undefined || raw === ':' || raw === '' || !Number.isFinite(Number(raw))) continue;
    records.push({ period: normalizeEurostatPeriod(timeCode), value: Number(raw) });
  }
  records.sort((a, b) => (parsePeriodDate(a.period)?.getTime() || 0) -
    (parsePeriodDate(b.period)?.getTime() || 0));
  return records;
}

async function fetchEurostatSeries(datasetCode, dimensions) {
  const url = new URL(datasetCode, EUROSTAT_API);
  url.searchParams.set('format', 'JSON');
  url.searchParams.set('lang', 'en');
  for (const [key, value] of Object.entries(dimensions)) url.searchParams.set(key, value);
  return parseEurostatJsonStat(await fetchJson(url.toString()), dimensions);
}

function eurostatReading(records, options) {
  if (!records.length) return null;
  const newest = records[records.length - 1];
  if (ageDays(newest.period) > options.maxAgeDays) return null;
  return {
    value: newest.value,
    period: newest.period,
    frequency: options.frequency,
    source: options.source,
    sourceUrl: options.sourceUrl,
    definition: options.definition,
    unit: options.unit || '%',
    history: records
  };
}

async function eurostatGeoFallback(datasetCode, geoCode, dimensions, options) {
  const records = await fetchEurostatSeries(datasetCode, Object.assign({ geo: geoCode }, dimensions));
  const reading = eurostatReading(records, options);
  return reading ? Object.assign({}, reading, { referenceArea: geoCode }) : null;
}

async function applyEurostatFallbacks(output, datasetCode, dimensions, currencyGeographies, options) {
  const warnings = [];
  // Keep requests serial and small on the Render free instance. Do not
  // overwrite an observation already supplied by OECD or another source.
  for (const [currency, geoCode] of Object.entries(currencyGeographies)) {
    if (output[currency]) continue;
    try {
      const reading = await eurostatGeoFallback(datasetCode, geoCode, dimensions, Object.assign({}, options, {
        source: options.source + ' (' + geoCode + ')'
      }));
      if (reading) output[currency] = reading;
      else warnings.push(currency + ': no sufficiently recent Eurostat observation for ' + geoCode + '.');
    } catch (error) {
      warnings.push(currency + ': Eurostat ' + geoCode + ' fallback: ' + String(error.message || error));
    }
  }
  return warnings;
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
  if (!date) return Infinity;
  const age = (Date.now() - date.getTime()) / 86400000;
  // Future-dated observations are invalid, not fresh. Allow a one-day
  // tolerance for timezone/reporting-date boundaries, but reject anything later.
  return age < -1 ? Infinity : Math.max(0, age);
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


const SSB_API = 'https://data.ssb.no/api/pxwebapi/v2/tables/';

function ssbCategoryEntries(dimension) {
  const index = dimension && dimension.category && dimension.category.index;
  if (Array.isArray(index)) return index.map((code, position) => [code, position]);
  if (index && typeof index === 'object') {
    return Object.entries(index).sort((a, b) => Number(a[1]) - Number(b[1]));
  }
  return [];
}

function ssbPeriod(period) {
  const match = String(period || '').match(/^(\d{4})M(\d{2})$/);
  return match ? match[1] + '-' + match[2] : String(period || '');
}

function parseSsbIndexSeries(dataset, selectedCodes) {
  if (!dataset || !Array.isArray(dataset.id) || !Array.isArray(dataset.size) ||
      !dataset.dimension || dataset.value === undefined) {
    throw new Error('Statistics Norway returned an unsupported JSON-stat2 dataset.');
  }
  const timePosition = dataset.id.indexOf('Tid');
  if (timePosition < 0) throw new Error('Statistics Norway CPI response has no time dimension.');
  const dimensions = dataset.id.map(id => ssbCategoryEntries(dataset.dimension[id]));
  const timeEntries = dimensions[timePosition];
  const records = [];
  for (const [timeCode, timeIndex] of timeEntries) {
    let flatIndex = 0;
    for (let dimensionIndex = 0; dimensionIndex < dataset.id.length; dimensionIndex++) {
      const id = dataset.id[dimensionIndex];
      const entries = dimensions[dimensionIndex];
      let entry;
      if (id === 'Tid') entry = [timeCode, timeIndex];
      else {
        const wanted = selectedCodes[id];
        entry = entries.find(item => item[0] === wanted);
      }
      if (!entry) throw new Error('Statistics Norway CPI response is missing category ' + id + '.');
      flatIndex = flatIndex * Number(dataset.size[dimensionIndex]) + Number(entry[1]);
    }
    const raw = Array.isArray(dataset.value) ? dataset.value[flatIndex] : dataset.value[String(flatIndex)];
    if (raw === null || raw === undefined || !Number.isFinite(Number(raw))) continue;
    records.push({period:ssbPeriod(timeCode),value:Number(raw)});
  }
  records.sort((a,b) => (parsePeriodDate(a.period)?.getTime() || 0) - (parsePeriodDate(b.period)?.getTime() || 0));
  return records;
}

async function fetchNorwayCpi() {
  const table = '14700';
  const metadata = await fetchJson(SSB_API + table + '/metadata?lang=en');
  const ids = metadata && Array.isArray(metadata.id) ? metadata.id : [];
  const contentsId = ids.find(id => id === 'ContentsCode');
  const groupId = ids.find(id => id === 'VareTjenesteGrp');
  const timeId = ids.find(id => id === 'Tid');
  if (!contentsId || !groupId || !timeId) throw new Error('Statistics Norway CPI metadata dimensions changed.');
  const groupEntries = ssbCategoryEntries(metadata.dimension[groupId]);
  const groupLabels = metadata.dimension[groupId] && metadata.dimension[groupId].category &&
    metadata.dimension[groupId].category.label || {};
  // SSB table 14700 identifies the national all-items aggregate as code "00",
  // labelled "Total" (not the literal phrase "all items").
  const group = groupEntries.find(([code]) => code === '00' &&
    String(groupLabels[code] || '').trim().toLowerCase() === 'total');
  if (!group) throw new Error('Statistics Norway CPI all-items category was not found.');
  const contentsEntries = ssbCategoryEntries(metadata.dimension[contentsId]);
  const indexSeries = contentsEntries.find(([code]) => code === 'KpiIndMnd');
  if (!indexSeries) throw new Error('Statistics Norway CPI monthly index series was not found.');
  const params = new URLSearchParams({
    lang:'en',
    ['valueCodes[' + timeId + ']']:'from(' + (new Date().getUTCFullYear() - 5) + 'M01)',
    ['valueCodes[' + groupId + ']']:group[0],
    ['valueCodes[' + contentsId + ']']:indexSeries[0],
    outputFormat:'json-stat2'
  });
  const dataset = await fetchJson(SSB_API + table + '/data?' + params.toString());
  const indices = parseSsbIndexSeries(dataset, {[groupId]:group[0],[contentsId]:indexSeries[0]});
  const byPeriod = new Map(indices.map(row => [row.period,row.value]));
  const history = [];
  for (const row of indices) {
    const date = parsePeriodDate(row.period);
    if (!date) continue;
    const priorPeriod = new Date(Date.UTC(date.getUTCFullYear() - 1,date.getUTCMonth(),1))
      .toISOString().slice(0,7);
    const prior = byPeriod.get(priorPeriod);
    if (Number.isFinite(prior) && prior !== 0) {
      history.push({period:row.period,value:(row.value / prior - 1) * 100});
    }
  }
  if (!history.length) throw new Error('Statistics Norway CPI series has no year-over-year comparison observations.');
  const latest = history[history.length - 1];
  if (ageDays(latest.period) > 120) throw new Error('Statistics Norway CPI latest observation is too old.');
  return {
    value:latest.value,period:latest.period,frequency:'Monthly',
    source:'Statistics Norway (SSB), Consumer Price Index, all items',
    sourceUrl:'https://www.ssb.no/en/statbank/table/14700',
    definition:'National all-items CPI, year-over-year change calculated from the published monthly index levels; not HICP.',
    unit:'%',history
  };
}

async function fetchOecdCpi() {
  const output = {};
  const warnings = [];
  const jobs = [
    {
      key: 'USA+GBR+JPN+CAN+CHE+SWE+NOR.M.N.CPI.PA._T.N.GY',
      start: (new Date().getUTCFullYear() - 5) + '-01',
      refs: { USD: ['USA'], GBP: ['GBR'], JPY: ['JPN'], CAD: ['CAN'], CHF: ['CHE'], SEK: ['SWE'], NOK: ['NOR'] },
      maxAge: 120, frequency: 'Monthly',
      definition: 'National headline CPI, total expenditure, year-over-year growth.'
    },
    {
      key: 'AUS+NZL.Q.N.CPI.PA._T.N.GY',
      start: (new Date().getUTCFullYear() - 5) + '-Q1',
      refs: { AUD: ['AUS'], NZD: ['NZL'] },
      maxAge: 190, frequency: 'Quarterly',
      definition: 'National headline CPI, total expenditure, year-over-year growth; quarterly publication.'
    }
  ];
  for (const job of jobs) {
    try {
      const rows = parseCsv(await fetchText(csvUrl(OECD_BASE + CPI_FLOW, job.key, job.start)));
      const latest = latestByArea(rows, job.refs);
      for (const [ccy, row] of Object.entries(latest)) {
        if (ageDays(row.TIME_PERIOD) > job.maxAge) continue;
        output[ccy] = {
          value:Number(row.OBS_VALUE), period:row.TIME_PERIOD, frequency:job.frequency,
          source:'OECD Data Explorer, Consumer price indices (national CPI)',
          sourceUrl:'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.TPS&df%5Bid%5D=DSD_PRICES%40DF_PRICES_ALL',
          definition:job.definition,
          history:rows.filter(r => job.refs[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
            Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
        };
      }
    } catch (error) {
      warnings.push('OECD CPI ' + job.frequency + ': ' + String(error.message || error));
    }
  }

  // HICP is the harmonised price measure for the euro area and a number of
  // European G10 economies. Keep it explicitly labelled as HICP, not national CPI.
  // Prefer Norway's national CPI over the HICP fallback when OECD national CPI is unavailable.
  if (!output.NOK) {
    try { output.NOK = await fetchNorwayCpi(); }
    catch (error) { warnings.push('Norway national CPI fallback: ' + String(error.message || error)); }
  }

  const geoWarnings = await applyEurostatFallbacks(output, 'prc_hicp_minr',
    {freq:'M',unit:'RCH_A',coicop18:'TOTAL'},
    {EUR:'EA20'}, {
      maxAgeDays:120, frequency:'Monthly',
      source:'Eurostat HICP annual rate of change',
      sourceUrl:'https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_minr/default/table?lang=en',
      definition:'All-items Harmonised Index of Consumer Prices, annual rate of change. This is a harmonised HICP measure and is not interchangeable with every national CPI series.'
    });
  warnings.push(...geoWarnings);
  if (!Object.keys(output).some(code => G10[code])) {
    throw new Error(warnings.join('; ') || 'No current G10 inflation observations were returned.');
  }
  if (warnings.length) {
    output.status = 'partial';
    output.reason = warnings.slice(0, 2).map(item => String(item).slice(0, 180)).join('; ');
    output._feedWarnings = warnings;
  }
  return output;
}

async function fetchOecdUnemployment() {
  const result = {};
  const warnings = [];
  try {
    const key = '..._Z.Y._T.Y_GE15..M';
    const url = csvUrl(OECD_BASE + LFS_FLOW, key, (new Date().getUTCFullYear() - 5) + '-01');
    const rows = parseCsv(await fetchText(url));
    const aliases = {
      USD:['USA'], EUR:['EA'], GBP:['GBR'], JPY:['JPN'], CAD:['CAN'],
      AUD:['AUS'], NZD:['NZL'], CHF:['CHE'], SEK:['SWE'], NOK:['NOR']
    };
    const latest = latestByArea(rows, aliases);
    for (const [ccy, row] of Object.entries(latest)) {
      if (ageDays(row.TIME_PERIOD) > 120) continue;
      result[ccy] = {
        value:Number(row.OBS_VALUE),period:row.TIME_PERIOD,frequency:'Monthly',
        source:'OECD Data Explorer, Monthly unemployment rates',
        sourceUrl:'https://data-explorer.oecd.org/s/2ai',
        definition:'Unemployment rate, age 15+, both sexes, seasonally adjusted; OECD harmonised definition.',
        history:rows.filter(r => aliases[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
          Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
      };
    }
  } catch (error) {
    warnings.push('OECD unemployment: ' + String(error.message || error));
  }

  // Eurostat's monthly series also publishes selected non-EU G10 economies.
  // TOTAL is Eurostat's "total age class" category; values retain its country
  // comparability notes and must not be confused with the U.S. CPS series.
  const geoWarnings = await applyEurostatFallbacks(result, 'une_rt_m',
    {freq:'M',age:'TOTAL',s_adj:'SA',unit:'PC_ACT',sex:'T'},
    {EUR:'EA21',USD:'US',JPY:'JP',GBP:'UK',CHF:'CH',SEK:'SE',NOK:'NO'}, {
      maxAgeDays:120,frequency:'Monthly',
      source:'Eurostat monthly seasonally adjusted unemployment rate',
      sourceUrl:'https://ec.europa.eu/eurostat/databrowser/view/une_rt_m/default/table?lang=en',
      definition:'Monthly seasonally adjusted unemployment rate, total age class and sex, percent of the labour force. Eurostat marks some non-EU observations with country-specific definition notes.'
    });
  warnings.push(...geoWarnings);
  if (!Object.keys(result).some(code => G10[code])) {
    throw new Error(warnings.join('; ') || 'No current unemployment observations were returned.');
  }
  if (warnings.length) {
    result.status = 'partial';
    result.reason = warnings.slice(0, 2).map(item => String(item).slice(0, 180)).join('; ');
    result._feedWarnings = warnings;
  }
  return result;
}

async function fetchOecdGdp() {
  const result = {};
  const warnings = [];
  try {
    const areas = 'USA+EA+GBR+JPN+CAN+AUS+NZL+CHE+SWE+NOR';
    const key = 'Q..' + areas + '.S1..B1GQ......GY.';
    const url = csvUrl(OECD_BASE + GDP_FLOW, key, (new Date().getUTCFullYear() - 5) + '-Q1');
    const rows = parseCsv(await fetchText(url));
    const aliases = {
      USD:['USA'], EUR:['EA'], GBP:['GBR'], JPY:['JPN'], CAD:['CAN'],
      AUD:['AUS'], NZD:['NZL'], CHF:['CHE'], SEK:['SWE'], NOK:['NOR']
    };
    const latest = latestByArea(rows, aliases);
    for (const [ccy, row] of Object.entries(latest)) {
      if (ageDays(row.TIME_PERIOD) > 210) continue;
      result[ccy] = {
        value:Number(row.OBS_VALUE),period:row.TIME_PERIOD,frequency:'Quarterly',
        source:'OECD Data Explorer, Quarterly real GDP growth',
        sourceUrl:'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.NAD&df%5Bid%5D=DSD_NAMAIN1%40DF_QNA_EXPENDITURE_GROWTH_OECD',
        definition:'Real GDP growth, same quarter a year earlier (GY); not annualised quarter-on-quarter growth.',
        history:rows.filter(r => aliases[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
          Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
      };
    }
  } catch (error) {
    warnings.push('OECD GDP: ' + String(error.message || error));
  }

  const geoWarnings = await applyEurostatFallbacks(result, 'namq_10_gdp',
    {freq:'Q',unit:'CLV_PCH_SM',na_item:'B1GQ',s_adj:'SCA'},
    {EUR:'EA21',NOK:'NO',CHF:'CH',SEK:'SE'}, {
      maxAgeDays:210,frequency:'Quarterly',
      source:'Eurostat quarterly real GDP growth',
      sourceUrl:'https://ec.europa.eu/eurostat/databrowser/view/namq_10_gdp/default/table?lang=en',
      definition:'Real GDP growth, same quarter a year earlier, chain-linked volumes, seasonally and calendar adjusted. Source is Eurostat international/national-accounts dissemination.'
    });
  warnings.push(...geoWarnings);
  if (!Object.keys(result).some(code => G10[code])) {
    throw new Error(warnings.join('; ') || 'No current GDP observations were returned.');
  }
  if (warnings.length) {
    result.status = 'partial';
    result.reason = warnings.slice(0, 2).map(item => String(item).slice(0, 180)).join('; ');
    result._feedWarnings = warnings;
  }
  return result;
}

async function fetchOecdLongTermYields() {
  const result = {};
  const warnings = [];
  try {
    const areas = 'USA+EA+EA20+GBR+JPN+CAN+AUS+NZL+CHE+SWE+NOR';
    const key = areas + '.M.IRLT.PA.....';
    const url = csvUrl(OECD_BASE + FINMARK_FLOW, key, (new Date().getUTCFullYear() - 5) + '-01');
    const rows = parseCsv(await fetchText(url));
    const aliases = {
      USD:['USA'], EUR:['EA','EA20'], GBP:['GBR'], JPY:['JPN'], CAD:['CAN'],
      AUD:['AUS'], NZD:['NZL'], CHF:['CHE'], SEK:['SWE'], NOK:['NOR']
    };
    const latest = latestByArea(rows, aliases);
    for (const [ccy, row] of Object.entries(latest)) {
      if (ageDays(row.TIME_PERIOD) > 120) continue;
      const older = result[ccy];
      if (older && (parsePeriodDate(older.period)?.getTime() || 0) >=
          (parsePeriodDate(row.TIME_PERIOD)?.getTime() || 0)) continue;
      result[ccy] = {
        value:Number(row.OBS_VALUE),period:row.TIME_PERIOD,frequency:'Monthly average',
        source:'OECD Data Explorer, Financial market — long-term interest rates',
        sourceUrl:'https://data-explorer.oecd.org/vis?df%5Bag%5D=OECD.SDD.STES&df%5Bid%5D=DSD_STES%40DF_FINMARK',
        definition:'Long-term government bond yield for 10-year government bonds; monthly average, percent per annum. Nominal yield, not real yield.',
        history:rows.filter(r => aliases[ccy].includes(r.REF_AREA) && r.TIME_PERIOD &&
          Number.isFinite(Number(r.OBS_VALUE))).map(r => ({period:r.TIME_PERIOD,value:Number(r.OBS_VALUE)}))
      };
    }
  } catch (error) {
    warnings.push('OECD 10Y yields: ' + String(error.message || error));
  }

  // Eurostat's EMU convergence series provides current monthly 10-year yields
  // for the euro area, Sweden and the United Kingdom (not all G10 economies).
  const geoWarnings = await applyEurostatFallbacks(result, 'irt_lt_mcby_m',
    {freq:'M',int_rt:'MCBY'},
    {EUR:'EA',GBP:'UK',SEK:'SE'}, {
      maxAgeDays:120,frequency:'Monthly average',
      source:'Eurostat EMU convergence criterion, long-term government bond yield',
      sourceUrl:'https://ec.europa.eu/eurostat/databrowser/view/irt_lt_mcby_m/default/table?lang=en',
      definition:'Monthly average 10-year government bond yield (EMU convergence criterion), nominal, percent per annum. Coverage is limited to the geographies published in this Eurostat dataset.'
    });
  warnings.push(...geoWarnings);
  if (!Object.keys(result).some(code => G10[code])) {
    throw new Error(warnings.join('; ') || 'No current 10Y yield observations were returned.');
  }
  if (warnings.length) {
    result.status = 'partial';
    result.reason = warnings.slice(0, 2).map(item => String(item).slice(0, 180)).join('; ');
    result._feedWarnings = warnings;
  }
  return result;
}

module.exports = {
  G10, ensureCurrency, setMeta,
  fetchBISPolicyRates, getPolicyRateStatus, applyOfficialPolicyRateBenchmarks, fetchOecdCpi, fetchOecdUnemployment, fetchOecdGdp,
  fetchOecdLongTermYields, fetchNorwayCpi, ageDays
};