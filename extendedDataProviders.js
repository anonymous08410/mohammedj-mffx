'use strict';

// Extended, independently monitored data feeds.
// No sample values are promoted to LIVE. Credentials are optional and each
// provider reports its own status so one missing key cannot break core data.

const G10_AREAS = 'USA+EA+GBR+JPN+CAN+AUS+NZL+CHE+SWE+NOR';
const OECD_BASE = 'https://sdmx.oecd.org/public/rest/data/';
const FETCH_TIMEOUT_MS = 25000;

function isoNow() { return new Date().toISOString(); }

async function getJson(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, Object.assign({}, options || {}, { signal: controller.signal }));
    if (!response.ok) throw new Error('HTTP ' + response.status + ' from ' + new URL(url).hostname);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function parsePeriodFromBls(row) {
  if (!row || !row.year || !/^M\d{2}$/.test(row.period || '')) return null;
  return row.year + '-' + row.period.slice(1);
}

function latestBls(series) {
  const rows = (series && series.data || []).filter(row =>
    parsePeriodFromBls(row) && row.value !== '-' && Number.isFinite(Number(row.value))
  );
  rows.sort((a, b) => (parsePeriodFromBls(b) || '').localeCompare(parsePeriodFromBls(a) || ''));
  return rows;
}

function addHistory(data, country, key, reading) {
  data.indicatorHistory = data.indicatorHistory || {};
  data.indicatorHistory[country] = data.indicatorHistory[country] || {};
  const rows = data.indicatorHistory[country][key] || [];
  if (reading && reading.period && Number.isFinite(Number(reading.value))) {
    const next = {
      period: reading.period,
      value: Number(reading.value),
      retrievedAt: reading.retrievedAt || isoNow(),
      source: reading.source || null
    };
    const index = rows.findIndex(item => item.period === next.period);
    if (index >= 0) rows[index] = next;
    else rows.push(next);
    rows.sort((a, b) => String(a.period).localeCompare(String(b.period)));
    data.indicatorHistory[country][key] = rows.slice(-2400);
  }
}

function writeMeta(data, country, key, reading) {
  data.indicatorMeta = data.indicatorMeta || {};
  data.indicatorMeta[country] = data.indicatorMeta[country] || {};
  const history = Array.isArray(reading.history) ? reading.history : [];
  const metaFields = Object.assign({}, reading);
  delete metaFields.history;
  const meta = Object.assign({}, metaFields, {
    status: 'live',
    retrievedAt: isoNow()
  });
  data.indicatorMeta[country][key] = meta;
  data.liveFields = data.liveFields || {};
  data.liveFields[country + '.' + key] = meta.retrievedAt;
  if (history.length) {
    history.forEach(function (row) {
      addHistory(data, country, key, {
        period: row.period, value: row.value, retrievedAt: meta.retrievedAt,
        source: row.source || meta.source
      });
    });
  } else {
    addHistory(data, country, key, {
      period: meta.period, value: meta.value,
      retrievedAt: meta.retrievedAt, source: meta.source
    });
  }
  return meta;
}

function setPath(target, path, value) {
  const bits = path.split('.');
  let cursor = target;
  for (let i = 0; i < bits.length - 1; i++) {
    cursor[bits[i]] = cursor[bits[i]] || {};
    cursor = cursor[bits[i]];
  }
  cursor[bits[bits.length - 1]] = value;
}

function mapBlsSeries(result, seriesId) {
  const series = (result.Results && result.Results.series || []).find(item => item.seriesID === seriesId);
  return latestBls(series);
}

async function fetchBlsLabour(data) {
  const seriesIds = [
    'LNS14000000', // unemployment rate, CPS, seasonally adjusted
    'LNS11300000', // labour-force participation rate, CPS, seasonally adjusted
    'LNS12300000', // employment-population ratio, CPS, seasonally adjusted
    'CES0000000001', // total nonfarm payroll employment, thousands, seasonally adjusted
    'CES0500000003', // average hourly earnings, total private, dollars, seasonally adjusted
    'CES0500000002', // average weekly hours, total private, seasonally adjusted
    'JTS100000000000000JOL', // JOLTS job openings level, thousands, seasonally adjusted
    'JTS100000000000000HIL', // JOLTS hires level, thousands, seasonally adjusted
    'JTS100000000000000QUL', // JOLTS quits level, thousands, seasonally adjusted
    'JTS100000000000000LDL'  // JOLTS layoffs and discharges level, thousands, seasonally adjusted
  ];
  const endYear = new Date().getUTCFullYear();
  const startYear = endYear - 5;
  const payload = {
    seriesid: seriesIds,
    startyear: String(startYear),
    endyear: String(endYear),
    catalog: false,
    calculations: false,
    annualaverage: false
  };
  const hasRegisteredKey = Boolean(process.env.BLS_API_KEY);
  if (hasRegisteredKey) payload.registrationkey = process.env.BLS_API_KEY;
  const publicPayload = Object.assign({}, payload);
  delete publicPayload.registrationkey;
  let blsVersion = hasRegisteredKey ? 'v2' : 'v1';
  const requestBls = version => getJson('https://api.bls.gov/publicAPI/' + version + '/timeseries/data/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(version === 'v2' ? payload : publicPayload)
  });
  let response;
  try {
    response = await requestBls(blsVersion);
  } catch (error) {
    // A registered key can hit its daily quota or a temporary v2 throttle.
    // Fall back once to the public v1 endpoint, which supports this 10-series
    // request and a five-year range within its published limits.
    if (!hasRegisteredKey || !/HTTP (?:429|403)/i.test(String(error.message || error))) throw error;
    console.warn('[BLS] Registered v2 request was throttled; retrying once through public v1.');
    blsVersion = 'v1';
    response = await requestBls('v1');
  }
  if (response.status !== 'REQUEST_SUCCEEDED') {
    const message = (response.message || ['BLS request failed']).join('; ');
    if (blsVersion === 'v2' && hasRegisteredKey &&
        /daily threshold|daily limit|quota|limit.*reached/i.test(message)) {
      console.warn('[BLS] Registered v2 daily quota reached; retrying once through public v1.');
      blsVersion = 'v1';
      response = await requestBls('v1');
    }
  }
  if (response.status !== 'REQUEST_SUCCEEDED') {
    throw new Error((response.message || ['BLS request failed']).join('; '));
  }

  const definitions = {
    LNS14000000: ['us_unemployment_cps', 'Unemployment rate (CPS)', '%'],
    LNS11300000: ['us_participation_cps', 'Labour-force participation rate (CPS)', '%'],
    LNS12300000: ['us_employment_population_ratio_cps', 'Employment-population ratio (CPS)', '%'],
    CES0000000001: ['nonfarm_payroll_employment', 'Total nonfarm payroll employment', 'thousand jobs'],
    CES0500000003: ['average_hourly_earnings', 'Average hourly earnings, total private', 'USD/hour'],
    CES0500000002: ['average_weekly_hours', 'Average weekly hours, total private', 'hours'],
    JTS100000000000000JOL: ['job_openings', 'JOLTS job openings', 'thousand jobs'],
    JTS100000000000000HIL: ['hires', 'JOLTS hires', 'thousand jobs'],
    JTS100000000000000QUL: ['quits', 'JOLTS quits', 'thousand jobs'],
    JTS100000000000000LDL: ['layoffs', 'JOLTS layoffs and discharges', 'thousand jobs']
  };
  const country = data.g10Data && data.g10Data.USD;
  if (!country) throw new Error('USD country record not initialized');
  country.labour = country.labour || {};
  country.macroData = country.macroData || {};
  let updated = 0;
  let latestPeriod = null;
  const seriesRows = {};
  for (const id of seriesIds) {
    const rows = mapBlsSeries(response, id);
    seriesRows[id] = rows;
    if (!rows.length) continue;
    const definition = definitions[id];
    const latest = rows[0];
    const period = parsePeriodFromBls(latest);
    latestPeriod = latestPeriod && latestPeriod > period ? latestPeriod : period;
    const value = Number(latest.value);
    const history = rows.slice().reverse().map(row => ({
      period: parsePeriodFromBls(row), value: Number(row.value)
    })).filter(row => row.period && Number.isFinite(row.value));
    const meta = writeMeta(data, 'USD', definition[0], {
      value, period, frequency: 'Monthly',
      source: 'U.S. Bureau of Labor Statistics Public Data API (' + blsVersion + ')',
      sourceUrl: 'https://www.bls.gov/developers/',
      definition: definition[1] + '; seasonally adjusted BLS series.',
      unit: definition[2], history
    });
    country.labour[definition[0]] = value;
    // Keep the native U.S. household-survey definitions distinct from
    // the harmonised OECD G10 comparators to avoid one feed overwriting another.
    if (id === 'LNS14000000') country.labour.usUnemploymentCps = value;
    if (id === 'LNS11300000') country.labour.usParticipationCps = value;
    if (id === 'LNS12300000') country.labour.cpsEmploymentPopulationRatio = value;
    if (id === 'CES0500000003') country.macroData.averageHourlyEarnings = value;
    if (id === 'JTS100000000000000JOL') country.labour.jobOpenings = value;
    if (id === 'JTS100000000000000HIL') country.labour.hires = value;
    if (id === 'JTS100000000000000QUL') country.labour.quits = value;
    if (id === 'JTS100000000000000LDL') country.labour.layoffs = value;
    updated++;
    if (id === 'CES0000000001' && rows[1]) {
      const change = value - Number(rows[1].value);
      const changeHistory = rows.slice(0,-1).map((row,i) => ({
        period: parsePeriodFromBls(row),
        value: Number(row.value) - Number(rows[i+1].value)
      })).filter(row => row.period && Number.isFinite(row.value)).reverse();
      if (Number.isFinite(change)) {
        country.labour.employmentChange = change;
        country.macroData.NFP = Math.round(change * 1000);
        writeMeta(data, 'USD', 'employment_change', {
          value: change, period, frequency: 'Monthly',
          source: 'U.S. Bureau of Labor Statistics, Current Employment Statistics (CES)',
          sourceUrl: 'https://www.bls.gov/ces/',
          definition: 'Month-over-month change in total nonfarm payroll employment; thousands of jobs, seasonally adjusted.',
          unit: 'thousand jobs', history: changeHistory
        });
      }
    }
    if (id === 'CES0500000003') {
      const yearAgo = rows.find(row => {
        const p = parsePeriodFromBls(row);
        if (!p) return false;
        const date = new Date(p + '-01T00:00:00Z');
        date.setUTCMonth(date.getUTCMonth() + 12);
        return date.toISOString().slice(0, 7) === period;
      });
      if (yearAgo && Number(yearAgo.value) !== 0) {
        const yoy = (value / Number(yearAgo.value) - 1) * 100;
        const wageHistory = rows.filter(row => {
          const periodRow = parsePeriodFromBls(row);
          if (!periodRow) return false;
          const dateRow = new Date(periodRow + '-01T00:00:00Z');
          dateRow.setUTCMonth(dateRow.getUTCMonth() + 12);
          return rows.some(candidate => parsePeriodFromBls(candidate) === dateRow.toISOString().slice(0,7) &&
            Number(candidate.value) !== 0);
        }).map(row => {
          const periodRow = parsePeriodFromBls(row);
          const dateRow = new Date(periodRow + '-01T00:00:00Z');
          dateRow.setUTCMonth(dateRow.getUTCMonth() + 12);
          const future = rows.find(candidate => parsePeriodFromBls(candidate) === dateRow.toISOString().slice(0,7));
          return { period: periodRow, value: (Number(future.value) / Number(row.value) - 1) * 100 };
        }).filter(item => Number.isFinite(item.value)).reverse();
        country.macroData.wageGrowth = yoy;
        writeMeta(data, 'USD', 'wage_growth', {
          value: yoy, period, frequency: 'Monthly',
          source: 'U.S. Bureau of Labor Statistics, Average Hourly Earnings',
          sourceUrl: 'https://www.bls.gov/ces/',
          definition: 'Year-over-year change in average hourly earnings, total private, calculated from the published monthly level.',
          unit: '%', history: wageHistory
        });
      }
    }
  }
  country.labour.source = 'BLS';
  country.labour.period = latestPeriod;
  return { countriesUpdated: updated ? 1 : 0, seriesUpdated: updated, period: latestPeriod || null,
    source: 'U.S. Bureau of Labor Statistics Public Data API (' + blsVersion + ')', apiVersion: blsVersion };
}

async function fetchOecdParticipation(data) {
  const flow = 'OECD.SDD.TPS,DSD_LFS@DF_IALFS_LF_WAP_Q,1.0/';
  const key = G10_AREAS + '.LF_WAP.._Z.Y._T.Y15T64..Q';
  const start = (new Date().getUTCFullYear() - 5) + '-Q1';
  const url = OECD_BASE + flow + key + '?startPeriod=' + encodeURIComponent(start) +
    '&dimensionAtObservation=AllDimensions&format=csvfile';
  const response = await fetch(url, { headers: { Accept: 'text/csv' } });
  if (!response.ok) throw new Error('OECD participation HTTP ' + response.status);
  const csv = await response.text();
  const rows = parseCsv(csv);
  const mapping = { USA: 'USD', EA: 'EUR', GBR: 'GBP', JPN: 'JPY', CAN: 'CAD',
    AUS: 'AUD', NZL: 'NZD', CHE: 'CHF', SWE: 'SEK', NOR: 'NOK' };
  const latest = {};
  for (const row of rows) {
    const area = row.REF_AREA;
    const period = row.TIME_PERIOD;
    const value = Number(row.OBS_VALUE);
    if (!mapping[area] || !period || !Number.isFinite(value)) continue;
    if (!latest[mapping[area]] || period > latest[mapping[area]].period) {
      latest[mapping[area]] = { period, value };
    }
  }
  let countriesUpdated = 0;
  for (const [currency, reading] of Object.entries(latest)) {
    const country = data.g10Data && data.g10Data[currency];
    if (!country) continue;
    country.macroData = country.macroData || {};
    country.macroData.participationRate = reading.value;
    country.labour = country.labour || {};
    country.labour.participationRate = reading.value;
    country.labour.participationPeriod = reading.period;
    const history = rows.filter(row => mapping[row.REF_AREA] === currency && row.TIME_PERIOD &&
      Number.isFinite(Number(row.OBS_VALUE))).map(row => ({period:row.TIME_PERIOD,value:Number(row.OBS_VALUE)}));
    writeMeta(data, currency, 'participation_rate', {
      value: reading.value, period: reading.period, frequency: 'Quarterly', history,
      source: 'OECD Data Explorer, Labour force participation rate',
      sourceUrl: 'https://data-explorer.oecd.org/',
      definition: 'Labour-force participation rate, total persons aged 15–64, seasonally adjusted; OECD harmonised series.',
      unit: '%'
    });
    countriesUpdated++;
  }
  return { countriesUpdated, countriesExpected: 10, source: 'OECD Data Explorer', frequency: 'Quarterly' };
}



async function fetchOecdEmploymentRate(data) {
  const flow = 'OECD.SDD.TPS,DSD_LFS@DF_IALFS_EMP_WAP_Q,1.0/';
  const key = G10_AREAS + '.EMP_WAP.._Z.Y._T.Y15T64..Q';
  const start = (new Date().getUTCFullYear() - 5) + '-Q1';
  const url = OECD_BASE + flow + key + '?startPeriod=' + encodeURIComponent(start) +
    '&dimensionAtObservation=AllDimensions&format=csvfile';
  const response = await fetch(url, { headers: { Accept: 'text/csv' } });
  if (!response.ok) throw new Error('OECD employment-rate HTTP ' + response.status);
  const rows = parseCsv(await response.text());
  const mapping = { USA: 'USD', EA: 'EUR', GBR: 'GBP', JPN: 'JPY', CAN: 'CAD',
    AUS: 'AUD', NZL: 'NZD', CHE: 'CHF', SWE: 'SEK', NOR: 'NOK' };
  const latest = {};
  for (const row of rows) {
    const currency = mapping[row.REF_AREA];
    const value = Number(row.OBS_VALUE);
    if (!currency || !row.TIME_PERIOD || !Number.isFinite(value)) continue;
    if (!latest[currency] || row.TIME_PERIOD > latest[currency].period) {
      latest[currency] = { period: row.TIME_PERIOD, value };
    }
  }
  let countriesUpdated = 0;
  for (const [currency, reading] of Object.entries(latest)) {
    const country = data.g10Data && data.g10Data[currency];
    if (!country) continue;
    country.labour = country.labour || {};
    country.labour.employmentRate = reading.value;
    const history = rows.filter(row => mapping[row.REF_AREA] === currency && row.TIME_PERIOD &&
      Number.isFinite(Number(row.OBS_VALUE))).map(row => ({
        period: row.TIME_PERIOD, value: Number(row.OBS_VALUE)
      }));
    writeMeta(data, currency, 'employment_rate', {
      value: reading.value, period: reading.period, frequency: 'Quarterly',
      history,
      source: 'OECD Data Explorer, employment-population rate',
      sourceUrl: 'https://data-explorer.oecd.org/',
      definition: 'Employment-population ratio for persons aged 15–64; OECD harmonised quarterly series.',
      unit: '%'
    });
    countriesUpdated++;
  }
  return { countriesUpdated, countriesExpected: 10, source: 'OECD Data Explorer', frequency: 'Quarterly' };
}

function parseCsv(text) {
  const lines = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); if (row.some(v => v !== '')) lines.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell.replace(/\r$/, '')); if (row.some(v => v !== '')) lines.push(row); }
  if (lines.length < 2) return [];
  const headers = lines[0].map(value => value.trim().replace(/^\ufeff/, '').toUpperCase());
  return lines.slice(1).map(values => {
    const record = {};
    headers.forEach((header, index) => { record[header] = (values[index] || '').trim(); });
    return record;
  });
}

function fredUrl(seriesId, key) {
  // Keep enough history for the dashboard charts without requesting the API's
  // default maximum. Daily yields need about 18 months; monthly PCE needs 10y;
  // weekly claims need about 6.5y.
  const monthlySeries = [
    'PCEPI','PCEPILFE','UNRATE','CIVPART','EMRATIO','PAYEMS',
    'CES0500000003','AWHAETP','JTSJOL','JTSHIL','JTSQUL','JTSLDL'
  ];
  const limit = monthlySeries.includes(seriesId) ? 120
    : ['ICSA','CCSA'].includes(seriesId) ? 350 : 400;
  return 'https://api.stlouisfed.org/fred/series/observations?series_id=' + encodeURIComponent(seriesId) +
    '&api_key=' + encodeURIComponent(key) + '&file_type=json&sort_order=desc&limit=' + limit;
}

async function fetchFred(data) {
  const key = process.env.FRED_API_KEY;
  if (!key) return { status: 'not_configured', reason: 'FRED_API_KEY is not set.' };
  const ids = [
    'DGS2','DGS10','DGS30','DFII5','DFII10','T5YIE','T10YIE',
    'PCEPI','PCEPILFE','ICSA','CCSA',
    // Official BLS source series mirrored in FRED: CPS, CES payrolls/earnings/hours and JOLTS.
    'UNRATE','CIVPART','EMRATIO','PAYEMS','CES0500000003','AWHAETP',
    'JTSJOL','JTSHIL','JTSQUL','JTSLDL'
  ];
  const series = {};
  // Avoid retaining simultaneous HTTP response bodies and parsed arrays
  // in memory on the 512 MB free instance.
  for (const id of ids) {
    const json = await getJson(fredUrl(id, key));
    const rows = (json.observations || []).filter(row => row.value !== '.' && Number.isFinite(Number(row.value)));
    rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!rows.length) throw new Error('FRED series returned no numeric observations: ' + id);
    series[id] = rows;
  }
  const usd = data.g10Data && data.g10Data.USD;
  const latest = id => ({ value: Number(series[id][0].value), period: series[id][0].date });
  data.usTreasury = data.usTreasury || {};
  for (const id of ['DGS2','DGS10','DGS30','DFII5','DFII10','T5YIE','T10YIE']) {
    const row = latest(id);
    data.usTreasury[id] = Object.assign({}, row, { retrievedAt: isoNow(), source: 'Federal Reserve Bank of St. Louis FRED', sourceUrl: 'https://fred.stlouisfed.org/' });
  }
  if (usd) {
    usd.yieldCurve = usd.yieldCurve || {};
    usd.realYields = usd.realYields || {};
    for (const [id, keyName] of [['DGS2','2Y'],['DGS10','10Y'],['DGS30','30Y']]) {
      const row = latest(id);
      usd.yieldCurve[keyName] = row.value;
      writeMeta(data, 'USD', 'yield_' + keyName.toLowerCase(), {
        value: row.value, period: row.period, frequency: 'Daily',
        history: series[id].slice(0,240).reverse().map(item => ({period:item.date,value:Number(item.value)})),
        source: 'U.S. Treasury daily par yield curve, via FRED',
        sourceUrl: 'https://fred.stlouisfed.org/',
        definition: 'Daily nominal U.S. Treasury par yield, percent per annum.', unit: '%'
      });
    }
    usd.yieldCurve.spread_2s10s = latest('DGS10').value - latest('DGS2').value;
    for (const [id, target, keyName] of [
      ['DFII5','rea_5y','real_yield_5y'], ['DFII10','rea_10y','real_yield_10y'],
      ['T5YIE','tips_breakeven_5y','breakeven_5y'], ['T10YIE','tips_breakeven_10y','breakeven_10y']
    ]) {
      const row = latest(id);
      usd.realYields[target] = row.value;
      writeMeta(data, 'USD', keyName, {
        value: row.value, period: row.period, frequency: 'Daily',
        history: series[id].slice(0,240).reverse().map(item => ({period:item.date,value:Number(item.value)})),
        source: 'U.S. Treasury / Federal Reserve Bank of St. Louis FRED',
        sourceUrl: 'https://fred.stlouisfed.org/',
        definition: id.startsWith('DFII') ? 'Inflation-protected Treasury market real yield, percent per annum.' : 'Treasury market breakeven inflation rate; includes inflation-risk and liquidity premia, not a pure expected-inflation forecast.',
        unit: '%'
      });
    }
  }

  function pceHistory(seriesId, mode) {
    const ascending = series[seriesId].slice().reverse();
    const output = [];
    ascending.forEach((row, index) => {
      const value = Number(row.value);
      let base = null;
      if (mode === 'mom') base = ascending[index - 1] || null;
      else {
        const date = new Date(row.date + 'T00:00:00Z');
        date.setUTCFullYear(date.getUTCFullYear() - 1);
        const target = date.toISOString().slice(0,7);
        base = ascending.find(candidate => candidate.date.slice(0,7) === target) || null;
      }
      if (!base || Number(base.value) === 0) return;
      const change = (value / Number(base.value) - 1) * 100;
      if (Number.isFinite(change)) output.push({period:row.date.slice(0,7),value:change});
    });
    return output;
  }
  function yoy(seriesId) {
    const rows = series[seriesId];
    const newest = rows[0];
    const previous = rows[1];
    const hist = pceHistory(seriesId, 'yoy');
    const momHist = pceHistory(seriesId, 'mom');
    return {
      latest: Number(newest.value),
      period: newest.date.slice(0, 7),
      yoy: hist.length ? hist[hist.length - 1].value : null,
      mom: momHist.length ? momHist[momHist.length - 1].value : null,
      historyYoy: hist,
      historyMom: momHist
    };
  }
  if (usd) {
    const pce = yoy('PCEPI');
    const core = yoy('PCEPILFE');
    usd.macroData = usd.macroData || {};
    if (Number.isFinite(pce.yoy)) {
      usd.macroData.pce_yoy = pce.yoy;
      writeMeta(data, 'USD', 'pce_yoy', { value: pce.yoy, period: pce.period, frequency: 'Monthly',
        source: 'U.S. Bureau of Economic Analysis PCE price index, via FRED',
        sourceUrl: 'https://www.bea.gov/data/personal-consumption-expenditures-price-index',
        definition: 'Headline PCE price index, year-over-year percentage change calculated from monthly index levels.', unit: '%', history: pce.historyYoy });
      usd.macroData.pce_mom = pce.mom;
      if (Number.isFinite(pce.mom)) writeMeta(data, 'USD', 'pce_mom', { value: pce.mom, period: pce.period,
        frequency: 'Monthly', source: 'U.S. Bureau of Economic Analysis PCE price index, via FRED',
        sourceUrl: 'https://www.bea.gov/data/personal-consumption-expenditures-price-index',
        definition: 'Headline PCE price index, month-over-month percentage change calculated from monthly index levels.', unit: '%', history: pce.historyMom });
    }
    if (Number.isFinite(core.yoy)) {
      usd.macroData.core_pce_yoy = core.yoy;
      writeMeta(data, 'USD', 'core_pce_yoy', { value: core.yoy, period: core.period, frequency: 'Monthly',
        source: 'U.S. Bureau of Economic Analysis PCE price index excluding food and energy, via FRED',
        sourceUrl: 'https://www.bea.gov/data/personal-consumption-expenditures-price-index',
        definition: 'Core PCE price index, year-over-year percentage change calculated from monthly index levels.', unit: '%', history: core.historyYoy });
      usd.macroData.core_pce_mom = core.mom;
      if (Number.isFinite(core.mom)) writeMeta(data, 'USD', 'core_pce_mom', { value: core.mom, period: core.period,
        frequency: 'Monthly', source: 'U.S. Bureau of Economic Analysis PCE price index excluding food and energy, via FRED',
        sourceUrl: 'https://www.bea.gov/data/personal-consumption-expenditures-price-index',
        definition: 'Core PCE price index, month-over-month percentage change calculated from monthly index levels.', unit: '%', history: core.historyMom });
    }
    const claims = { initial: latest('ICSA'), continuing: latest('CCSA') };
    usd.labour = usd.labour || {};
    usd.labour.initialClaims = claims.initial.value;
    usd.labour.continuingClaims = claims.continuing.value;
    for (const [keyName, row] of [['initial_claims',claims.initial],['continuing_claims',claims.continuing]]) {
      writeMeta(data, 'USD', keyName, { value: row.value, period: row.period, frequency: 'Weekly',
        source: 'U.S. Department of Labor unemployment insurance claims, via FRED',
        sourceUrl: 'https://fred.stlouisfed.org/',
        definition: keyName === 'initial_claims' ? 'Seasonally adjusted initial unemployment insurance claims.' : 'Seasonally adjusted continuing unemployment insurance claims.',
        unit: 'claims', history: series[keyName === 'initial_claims' ? 'ICSA' : 'CCSA'].slice(0,240).reverse().map(item => ({period:item.date,value:Number(item.value)})) });
    }
  }
  if (usd) {
    usd.labour = usd.labour || {};
    usd.macroData = usd.macroData || {};
    const labourDefinitions = [
      ['UNRATE','unemployment','US unemployment rate (CPS)','%','labour','usUnemploymentCps'],
      ['CIVPART','participation_rate','US labour-force participation (CPS)','%','labour','usParticipationCps'],
      ['EMRATIO','us_employment_population_ratio_cps','US employment-population ratio (CPS)','%','labour','cpsEmploymentPopulationRatio'],
      ['PAYEMS','nonfarm_payroll_employment','Total nonfarm payroll employment','thousand jobs','labour','nonfarmPayrollEmployment'],
      ['CES0500000003','average_hourly_earnings','Average hourly earnings, total private','USD/hour','labour','average_hourly_earnings'],
      ['AWHAETP','average_weekly_hours','Average weekly hours, total private','hours','labour','average_weekly_hours'],
      ['JTSJOL','job_openings','JOLTS job openings, total nonfarm','thousand jobs','labour','jobOpenings'],
      ['JTSHIL','hires','JOLTS hires, total nonfarm','thousand jobs','labour','hires'],
      ['JTSQUL','quits','JOLTS quits, total nonfarm','thousand jobs','labour','quits'],
      ['JTSLDL','layoffs','JOLTS layoffs and discharges, total nonfarm','thousand jobs','labour','layoffs']
    ];
    for (const [id, indicatorKey, label, unit, target, field] of labourDefinitions) {
      const row = latest(id);
      const history = series[id].slice().reverse().map(item => ({
        period: item.date.slice(0,7), value: Number(item.value)
      })).filter(item => Number.isFinite(item.value));
      usd[target][field] = row.value;
      writeMeta(data, 'USD', indicatorKey, {
        value: row.value, period: row.period, frequency: 'Monthly', history,
        source: 'U.S. Bureau of Labor Statistics, via Federal Reserve Bank of St. Louis FRED',
        sourceUrl: 'https://fred.stlouisfed.org/series/' + id,
        definition: label + '; official seasonally adjusted BLS series distributed through FRED.',
        unit
      });
    }

    const unemployment = latest('UNRATE');
    usd.macroData.unemployment = unemployment.value;
    usd.labour.usUnemploymentCps = unemployment.value;
    writeMeta(data, 'USD', 'us_unemployment_cps', {
      value: unemployment.value, period: unemployment.period, frequency: 'Monthly',
      history: series.UNRATE.slice().reverse().map(item => ({period:item.date.slice(0,7),value:Number(item.value)})),
      source: 'U.S. Bureau of Labor Statistics CPS, via FRED',
      sourceUrl: 'https://fred.stlouisfed.org/series/UNRATE',
      definition: 'Civilian unemployment rate, age 16+, seasonally adjusted; household survey.',
      unit: '%'
    });

    const participation = latest('CIVPART');
    usd.macroData.participationRate = participation.value;
    usd.labour.usParticipationCps = participation.value;
    writeMeta(data, 'USD', 'us_participation_cps', {
      value: participation.value, period: participation.period, frequency: 'Monthly',
      history: series.CIVPART.slice().reverse().map(item => ({period:item.date.slice(0,7),value:Number(item.value)})),
      source: 'U.S. Bureau of Labor Statistics CPS, via FRED',
      sourceUrl: 'https://fred.stlouisfed.org/series/CIVPART',
      definition: 'Civilian labour-force participation rate, age 16+, seasonally adjusted; household survey.',
      unit: '%'
    });

    const payrollRows = series.PAYEMS;
    if (payrollRows.length > 1) {
      const payroll = latest('PAYEMS');
      const change = payroll.value - Number(payrollRows[1].value);
      usd.labour.employmentChange = change;
      usd.macroData.NFP = Math.round(change * 1000);
      const changeHistory = payrollRows.slice(0,-1).map((item,index) => ({
        period: item.date.slice(0,7),
        value: Number(item.value) - Number(payrollRows[index+1].value)
      })).reverse().filter(item => Number.isFinite(item.value));
      writeMeta(data, 'USD', 'employment_change', {
        value: change, period: payroll.period, frequency: 'Monthly', history: changeHistory,
        source: 'U.S. Bureau of Labor Statistics CES, via FRED',
        sourceUrl: 'https://fred.stlouisfed.org/series/PAYEMS',
        definition: 'Month-over-month change in total nonfarm payroll employment; thousands of jobs, seasonally adjusted.',
        unit: 'thousand jobs'
      });
    }

    const wageRows = series.CES0500000003;
    const wageLatest = latest('CES0500000003');
    const wageAgo = wageRows.find(item => {
      const date = new Date(item.date + 'T00:00:00Z');
      date.setUTCFullYear(date.getUTCFullYear() + 1);
      return date.toISOString().slice(0,10) === wageLatest.period;
    });
    if (wageAgo && Number(wageAgo.value) !== 0) {
      const wageGrowth = (wageLatest.value / Number(wageAgo.value) - 1) * 100;
      usd.macroData.wageGrowth = wageGrowth;
      const wageHistory = wageRows.slice().reverse().map((item,index,rows) => {
        const future = rows.find(candidate => {
          const date = new Date(item.date + 'T00:00:00Z');
          date.setUTCFullYear(date.getUTCFullYear() + 1);
          return candidate.date === date.toISOString().slice(0,10);
        });
        return future ? {period:item.date.slice(0,7),value:(Number(future.value)/Number(item.value)-1)*100} : null;
      }).filter(Boolean);
      writeMeta(data, 'USD', 'wage_growth', {
        value: wageGrowth, period: wageLatest.period, frequency: 'Monthly', history: wageHistory,
        source: 'U.S. Bureau of Labor Statistics CES, via FRED',
        sourceUrl: 'https://fred.stlouisfed.org/series/CES0500000003',
        definition: 'Year-over-year change in average hourly earnings, total private, calculated from published monthly levels.',
        unit: '%'
      });
    }
  }

  const periods = ids.map(id => series[id][0].date).sort();
  return { seriesUpdated: ids.length, source: 'Federal Reserve Bank of St. Louis FRED', latestObservation: periods[periods.length - 1] };
}

async function fetchCftcCot(data) {
  const patterns = [
    ['USD','U.S. DOLLAR INDEX'],
    ['EUR','EURO FX'],
    ['GBP','BRITISH POUND'],
    ['JPY','JAPANESE YEN'],
    ['CAD','CANADIAN DOLLAR'],
    ['AUD','AUSTRALIAN DOLLAR'],
    ['NZD','NEW ZEALAND DOLLAR'],
    ['CHF','SWISS FRANC'],
    ['SEK','SWEDISH KRONA'],
    ['NOK','NORWEGIAN KRONE']
  ];
  // Restrict the Socrata result to the ten currency contracts before paging.
  // A global latest-5,000-row query can otherwise contain only a few weeks
  // of Legacy records because that dataset includes hundreds of markets.
  const soqlWhere = patterns.map(([,pattern]) =>
    "upper(contract_market_name) like '%" + pattern.replace(/'/g,"''") + "%'"
  ).join(' OR ');
  function cotUrl(dataset) {
    const url = new URL('https://publicreporting.cftc.gov/resource/' + dataset + '.json');
    // Ten currency contracts × 52 weekly observations need roughly 520 rows.
    // Keep headroom, but avoid pulling a 10,000-row payload into the small Render instance.
    url.searchParams.set('$limit','1500');
    url.searchParams.set('$order','report_date_as_yyyy_mm_dd DESC');
    url.searchParams.set('$where',soqlWhere);
    return url.toString();
  }
  const tffRows = await getJson(cotUrl('gpe5-46if'), { headers: { Accept: 'application/json' } });
  let legacyResult;
  try {
    const rows = await getJson(cotUrl('6dca-aqww'), { headers: { Accept: 'application/json' } });
    legacyResult = { rows, error: null };
  } catch (error) {
    legacyResult = { rows: [], error: String(error.message || error) };
  }
  if (!Array.isArray(tffRows)) throw new Error('CFTC TFF response is not an array');
  const contracts = {};
  for (const [currency, pattern] of patterns) {
    const filtered = tffRows.filter(row => String(row.contract_market_name || row.market_and_exchange_names || '').toUpperCase().includes(pattern));
    filtered.sort((a,b) => String(b.report_date_as_yyyy_mm_dd || '').localeCompare(String(a.report_date_as_yyyy_mm_dd || '')));
    const history = filtered.slice(0, 52).map(row => {
      const number = field => Number(row[field] || 0);
      return {
        reportDate: row.report_date_as_yyyy_mm_dd,
        contract: row.contract_market_name || row.market_and_exchange_names,
        openInterest: number('open_interest_all'),
        leveragedLong: number('lev_money_positions_long'),
        leveragedShort: number('lev_money_positions_short'),
        leveragedNet: number('lev_money_positions_long') - number('lev_money_positions_short'),
        assetManagerLong: number('asset_mgr_positions_long'),
        assetManagerShort: number('asset_mgr_positions_short'),
        assetManagerNet: number('asset_mgr_positions_long') - number('asset_mgr_positions_short'),
        dealerLong: number('dealer_positions_long_all'),
        dealerShort: number('dealer_positions_short_all'),
        dealerNet: number('dealer_positions_long_all') - number('dealer_positions_short_all'),
        otherLong: number('other_rept_positions_long'),
        otherShort: number('other_rept_positions_short')
      };
    }).filter(row => row.reportDate);
    if (history.length) contracts[currency] = history;
  }
  data.cotData = data.cotData || {};
  let updated = 0;
  for (const [currency, history] of Object.entries(contracts)) {
    data.cotData[currency] = {
      contract: history[0].contract, reportDate: history[0].reportDate,
      latest: history[0], history,
      source: 'U.S. Commodity Futures Trading Commission, Traders in Financial Futures (futures only)',
      sourceUrl: 'https://publicreporting.cftc.gov/resource/gpe5-46if.json',
      retrievedAt: isoNow()
    };
    updated++;
  }

  const legacyRows = legacyResult.rows;
  data.legacyCotData = data.legacyCotData || {};
  let legacyUpdated = 0;
  if (Array.isArray(legacyRows)) {
    for (const [currency, pattern] of patterns) {
      const filtered = legacyRows.filter(row => String(row.contract_market_name || row.market_and_exchange_names || '').toUpperCase().includes(pattern));
      filtered.sort((a,b) => String(b.report_date_as_yyyy_mm_dd || '').localeCompare(String(a.report_date_as_yyyy_mm_dd || '')));
      const history = filtered.slice(0, 52).map(row => {
        const number = field => Number(row[field] || 0);
        const commercialLong = number('comm_positions_long_all');
        const commercialShort = number('comm_positions_short_all');
        const nonCommercialLong = number('noncomm_positions_long_all');
        const nonCommercialShort = number('noncomm_positions_short_all');
        const nonReportableLong = number('nonrept_positions_long_all');
        const nonReportableShort = number('nonrept_positions_short_all');
        return {
          reportDate: row.report_date_as_yyyy_mm_dd,
          contract: row.contract_market_name || row.market_and_exchange_names,
          openInterest: number('open_interest_all'),
          commercialLong, commercialShort, commercialNet: commercialLong - commercialShort,
          nonCommercialLong, nonCommercialShort, nonCommercialNet: nonCommercialLong - nonCommercialShort,
          nonReportableLong, nonReportableShort, nonReportableNet: nonReportableLong - nonReportableShort
        };
      }).filter(row => row.reportDate);
      if (history.length) {
        data.legacyCotData[currency] = {
          contract: history[0].contract, reportDate: history[0].reportDate,
          latest: history[0], history,
          source: 'U.S. Commodity Futures Trading Commission, Legacy COT (futures only)',
          sourceUrl: 'https://publicreporting.cftc.gov/resource/6dca-aqww.json',
          retrievedAt: isoNow()
        };
        legacyUpdated++;
      }
    }
  }
  if (!updated) throw new Error('No matching G10 currency futures contracts were returned by CFTC TFF');
  const failures = legacyResult.error ? ['Legacy COT: ' + legacyResult.error] : [];
  if (legacyUpdated < 10) failures.push('Legacy COT returned ' + legacyUpdated + ' / 10 currency contracts.');
  if (updated < 10) failures.push('CFTC TFF returned ' + updated + ' / 10 currency contracts.');
  return {
    currenciesUpdated: updated, currenciesExpected: 10,
    legacyCurrenciesUpdated: legacyUpdated,
    legacyCurrenciesExpected: 10,
    failures,
    source: 'CFTC Traders in Financial Futures and Legacy, futures-only reports'
  };
}

const MARKET_SYMBOLS = [
  'EUR/USD','GBP/USD','USD/JPY','USD/CHF','USD/CAD','AUD/USD','NZD/USD','USD/SEK','USD/NOK',
  'XAU/USD','WTI','DXY','VIX','SPX'
];

async function fetchTwelveDataMarkets(data) {
  const key = process.env.TWELVEDATA_API_KEY;
  if (!key) return { status: 'not_configured', reason: 'TWELVEDATA_API_KEY is not set.' };
  const quotes = {};
  const failures = [];
  // Basic accounts are limited to 8 API credits per minute. The dashboard
  // requests 14 one-credit quote symbols, so start requests at least 8.2s apart
  // instead of bursting two workers and receiving HTTP 429 for later symbols.
  const spacingMs = Math.max(0, Number(process.env.TWELVEDATA_REQUEST_SPACING_MS || 8200));
  for (let index = 0; index < MARKET_SYMBOLS.length; index++) {
    if (index > 0 && spacingMs > 0) {
      await new Promise(resolve => setTimeout(resolve, spacingMs));
    }
    const symbol = MARKET_SYMBOLS[index];
    try {
      const url = 'https://api.twelvedata.com/quote?symbol=' + encodeURIComponent(symbol) + '&apikey=' + encodeURIComponent(key);
      const json = await getJson(url);
      if (json.status === 'error' || json.code || (!json.close && !json.price)) {
        throw new Error(json.message || 'Quote not returned for ' + symbol);
      }
      const price = Number(json.close || json.price);
      if (!Number.isFinite(price)) throw new Error('Invalid quote for ' + symbol);
      quotes[symbol] = {
        price, change: Number.isFinite(Number(json.change)) ? Number(json.change) : null,
        percentChange: Number.isFinite(Number(json.percent_change)) ? Number(json.percent_change) : null,
        timestamp: json.timestamp || null, retrievedAt: isoNow(), source: 'Twelve Data'
      };
    } catch (error) {
      failures.push(symbol + ': ' + error.message);
    }
  }
  data.marketData = data.marketData || {};
  data.marketData.quotes = Object.assign({}, data.marketData.quotes || {}, quotes);
  data.marketData.lastUpdated = isoNow();
  data.marketData.source = 'Twelve Data';
  if (quotes['XAU/USD']) {
    data.commodities = data.commodities || {};
    data.commodities.gold = { price: quotes['XAU/USD'].price, updated: isoNow(), source: 'Twelve Data' };
    data.topStats = data.topStats || {};
    data.topStats.gold = { value: quotes['XAU/USD'].price };
  }
  if (quotes.WTI) data.marketData.oil = quotes.WTI;
  if (quotes.DXY) data.marketData.dxy = quotes.DXY;
  if (quotes.VIX) data.marketData.vix = quotes.VIX;
  if (quotes.SPX) data.marketData.spx = quotes.SPX;
  return { symbolsUpdated: Object.keys(quotes).length, symbolsExpected: MARKET_SYMBOLS.length,
    failures, source: 'Twelve Data' };
}

async function fetchFmpCalendar(data) {
  const key = process.env.FMP_API_KEY;
  if (!key) return { status: 'not_configured', reason: 'FMP_API_KEY is not set.' };
  const now = new Date();
  const fromDate = new Date(now);
  fromDate.setUTCDate(fromDate.getUTCDate() - 60);
  const from = fromDate.toISOString().slice(0, 10);
  const toDate = new Date(now);
  toDate.setUTCDate(toDate.getUTCDate() + 30);
  const to = toDate.toISOString().slice(0, 10);
  const url = 'https://financialmodelingprep.com/stable/economic-calendar?from=' + from +
    '&to=' + to + '&apikey=' + encodeURIComponent(key);
  const events = await getJson(url);
  if (!Array.isArray(events)) throw new Error('FMP calendar response is not an array');
  data.calendarData = events.map(event => ({
    date: event.date || null, country: event.country || null, currency: event.currency || null,
    event: event.event || null, previous: event.previous ?? null,
    forecast: event.estimate ?? null, actual: event.actual ?? null,
    impact: event.impact || null, unit: event.unit || null,
    source: 'Financial Modeling Prep', timeZone: 'UTC'
  }));
  data.calendarMeta = { source: 'Financial Modeling Prep', sourceUrl: 'https://site.financialmodelingprep.com/developer/docs/stable/economics-calendar',
    retrievedAt: isoNow(), timeZone: 'UTC', status: 'live' };
  return { eventsUpdated: data.calendarData.length, source: 'Financial Modeling Prep', timeZone: 'UTC' };
}

async function fetchFinnhubNews(data) {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return { status: 'not_configured', reason: 'FINNHUB_API_KEY is not set.' };
  const url = 'https://finnhub.io/api/v1/news?category=forex&token=' + encodeURIComponent(key);
  const news = await getJson(url);
  if (!Array.isArray(news)) throw new Error('Finnhub news response is not an array');
  data.newsData = news.slice(0, 100).map(item => ({
    headline: item.headline || '', summary: item.summary || '',
    source: item.source || 'Finnhub source', url: item.url || null,
    publishedAt: item.datetime ? new Date(item.datetime * 1000).toISOString() : null,
    eventAt: null, category: item.category || 'forex',
    related: item.related || '', sourceName: 'Finnhub'
  }));
  data.newsMeta = { source: 'Finnhub forex news', sourceUrl: 'https://finnhub.io/docs/api/market-news',
    retrievedAt: isoNow(), status: 'live' };
  return { articlesUpdated: data.newsData.length, source: 'Finnhub forex news' };
}

async function refreshExtendedData(data) {
  const feeds = {};
  const failures = [];
  const now = Date.now();
  const intervals = {
    // Labour series are released monthly/quarterly, not continuously.
    // Daily polling avoids repeatedly consuming scarce public API allocations.
    'BLS US labour': 24 * 60 * 60 * 1000,
    'OECD labour participation': 24 * 60 * 60 * 1000,
    'OECD employment rate': 24 * 60 * 60 * 1000,
    'FRED US macro and Treasury': 60 * 60 * 1000,
    'CFTC COT positioning': 6 * 60 * 60 * 1000,
    // 14 symbols × 48 checks/day = 672 quote requests/day at a 30-minute cadence.
    'Twelve Data market quotes': 30 * 60 * 1000,
    // HTTP 402 indicates the selected account plan does not currently expose this endpoint.
    'FMP economic calendar': 24 * 60 * 60 * 1000,
    'Finnhub forex news': 15 * 60 * 1000
  };
  data.extendedFeedLastAttempt = data.extendedFeedLastAttempt || {};
  const priorFeeds = data.extendedDataHealth && data.extendedDataHealth.feeds || {};
  async function run(name, task) {
    const interval = intervals[name] || 60 * 60 * 1000;
    const lastAttempt = Date.parse(data.extendedFeedLastAttempt[name] || '');
    if (Number.isFinite(lastAttempt) && now - lastAttempt < interval && priorFeeds[name]) {
      feeds[name] = Object.assign({}, priorFeeds[name], {
        cached: true,
        lastAttempt: data.extendedFeedLastAttempt[name]
      });
      return;
    }
    data.extendedFeedLastAttempt[name] = isoNow();
    try {
      const result = await task();
      feeds[name] = result && result.status
        ? result
        : Object.assign({ status: 'ok' }, result || {});
      if ((feeds[name].failures && feeds[name].failures.length) ||
          (feeds[name].countriesExpected != null && feeds[name].countriesUpdated != null &&
           feeds[name].countriesUpdated < feeds[name].countriesExpected) ||
          (feeds[name].symbolsExpected != null && feeds[name].symbolsUpdated != null &&
           feeds[name].symbolsUpdated < feeds[name].symbolsExpected)) {
        feeds[name].status = feeds[name].status === 'ok' ? 'partial' : feeds[name].status;
      }
    } catch (error) {
      feeds[name] = { status: 'error', error: String(error.message || error).slice(0, 500) };
      failures.push(name + ': ' + feeds[name].error);
    }
  }

  // Fetch provider payloads sequentially to cap peak memory on small instances.
  const tasks = [
    ['BLS US labour', () => process.env.FRED_API_KEY
      ? { status: 'covered_by_fred', reason: 'Official BLS labour series are retrieved through the configured FRED connection; direct BLS quota is bypassed.' }
      : fetchBlsLabour(data)],
    ['OECD labour participation', () => fetchOecdParticipation(data)],
    ['OECD employment rate', () => fetchOecdEmploymentRate(data)],
    ['FRED US macro and Treasury', () => fetchFred(data)],
    ['CFTC COT positioning', () => fetchCftcCot(data)],
    ['Twelve Data market quotes', () => fetchTwelveDataMarkets(data)],
    ['FMP economic calendar', () => fetchFmpCalendar(data)],
    ['Finnhub forex news', () => fetchFinnhubNews(data)]
  ];
  for (const [name, task] of tasks) {
    const before = process.memoryUsage();
    console.log('[extendedData] ' + name + ' start; heap=' +
      Math.round(before.heapUsed / 1024 / 1024) + 'MB, rss=' +
      Math.round(before.rss / 1024 / 1024) + 'MB.');
    await run(name, task);
    const after = process.memoryUsage();
    console.log('[extendedData] ' + name + ' end; heap=' +
      Math.round(after.heapUsed / 1024 / 1024) + 'MB, rss=' +
      Math.round(after.rss / 1024 / 1024) + 'MB.');
  }

  const feedIndicators = {
    'OECD labour participation': { countries: Object.keys(data.g10Data || {}), indicators: ['participation_rate'] },
    'OECD employment rate': { countries: Object.keys(data.g10Data || {}), indicators: ['employment_rate'] },
    'FRED US macro and Treasury': { countries: ['USD'], indicators: [
      'pce_yoy','pce_mom','core_pce_yoy','core_pce_mom','yield_2y',
      'yield_30y','real_yield_5y','real_yield_10y','breakeven_5y','breakeven_10y',
      'initial_claims','continuing_claims','unemployment','participation_rate',
      'us_unemployment_cps','us_participation_cps','us_employment_population_ratio_cps',
      'employment_change','nonfarm_payroll_employment','average_hourly_earnings',
      'average_weekly_hours','job_openings','hires','quits','layoffs','wage_growth'
    ] }
  };
  Object.entries(feedIndicators).forEach(([feedName, spec]) => {
    const feed = feeds[feedName] || {};
    if (['ok','healthy','partial'].includes(String(feed.status || '').toLowerCase())) return;
    for (const code of spec.countries) {
      data.indicatorMeta = data.indicatorMeta || {};
      data.indicatorMeta[code] = data.indicatorMeta[code] || {};
      for (const key of spec.indicators) {
        const meta = data.indicatorMeta[code][key];
        if (meta && meta.status === 'live') {
          meta.status = 'stale';
          meta.lastError = feed.error || feed.reason || (feed.status === 'not_configured'
            ? 'Provider credentials are not configured.' : 'No new source observation was received.');
        } else if (!meta) {
          data.indicatorMeta[code][key] = {
            status: 'unverified', source: null, sourceUrl: null, period: null,
            retrievedAt: null, reason: feed.reason || feed.error || (feed.status === 'not_configured'
              ? 'Provider credentials are not configured.' : 'No verified observation has been received.')
          };
        }
      }
    }
  });
  const notConfigured = Object.entries(feeds).filter(([,feed]) => feed && feed.status === 'not_configured').map(([name]) => name);
  const partialFeeds = Object.values(feeds).some(feed => feed && ['partial','error'].includes(String(feed.status || '').toLowerCase()));
  data.extendedDataHealth = {
    status: failures.length || notConfigured.length || partialFeeds ? 'partial' : 'ok',
    feeds, failures, notConfigured, partialFeeds: Object.entries(feeds).filter(([,feed]) => feed && feed.status === 'partial').map(([name]) => name),
    lastRun: isoNow()
  };
  if (data.liveDataHealth) {
    data.liveDataHealth.feeds = Object.assign({}, data.liveDataHealth.feeds || {}, feeds);
    data.liveDataHealth.extended = data.extendedDataHealth;
  }
  return data.extendedDataHealth;
}

module.exports = { refreshExtendedData, fetchBlsLabour, fetchOecdParticipation, fetchOecdEmploymentRate, fetchFred, fetchCftcCot };
