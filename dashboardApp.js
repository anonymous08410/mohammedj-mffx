(function () {
  'use strict';

  const API_BASE = window.MACRO_API_BASE || 'https://mohammedj-mffx.onrender.com';
  const CODES = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
  const NAMES = {
    USD:'United States', EUR:'Euro area', GBP:'United Kingdom', JPY:'Japan',
    CAD:'Canada', AUD:'Australia', NZD:'New Zealand', CHF:'Switzerland',
    SEK:'Sweden', NOK:'Norway'
  };
  const TABS = [
    ['dashboard','Overview'], ['inflation','Inflation'], ['labour','Labour'],
    ['growth','Growth & PMI'], ['rates','Rates & Yields'], ['fx','FX & Positioning'],
    ['calendar','Economic Calendar'], ['news','News'], ['quality','Data Quality']
  ];
  const TIMEFRAMES = [
    ['1','1M'], ['3','3M'], ['6','6M'], ['12','1Y'], ['60','5Y'], ['240','MAX']
  ];
  const PAIR_MAP = {
    USD:['EUR/USD','GBP/USD','USD/JPY','AUD/USD','USD/CAD','USD/CHF'],
    EUR:['EUR/USD','EUR/GBP','EUR/JPY','EUR/CHF'],
    GBP:['GBP/USD','EUR/GBP','GBP/JPY'],
    JPY:['USD/JPY','EUR/JPY','GBP/JPY','AUD/JPY'],
    CAD:['USD/CAD','CAD/JPY','CAD/CHF'],
    AUD:['AUD/USD','AUD/JPY','AUD/NZD'],
    NZD:['NZD/USD','AUD/NZD','NZD/JPY'],
    CHF:['USD/CHF','EUR/CHF','CHF/JPY'],
    SEK:['USD/SEK','EUR/SEK'],
    NOK:['USD/NOK','EUR/NOK']
  };
  let activeTab = 'dashboard';
  let selectedCurrency = 'USD';
  let selectedTimezone = 'Asia/Kolkata';
  let modalState = null;
  let cachedIndicator = null;
  let watchlist = loadWatchlist();

  function el(id) { return document.getElementById(id); }
  function data() { return (typeof allData === 'object' && allData) ? allData : {}; }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
    });
  }
  function getPath(obj, path) {
    return String(path || '').split('.').reduce(function (value, key) {
      return value == null ? undefined : value[key];
    }, obj);
  }
  function metaFor(code, key) {
    return data().indicatorMeta && data().indicatorMeta[code]
      ? data().indicatorMeta[code][key] || null : null;
  }
  function isLive(code, key) {
    const meta = metaFor(code, key);
    return !!meta && String(meta.status).toLowerCase() === 'live';
  }
  function liveValue(code, key, path) {
    if (!isLive(code, key)) return null;
    const value = getPath(data().g10Data && data().g10Data[code], path);
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
  function fmt(value, digits) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
    return value.toLocaleString(undefined, {maximumFractionDigits:digits == null ? 2 : digits});
  }
  function statusTag(status) {
    const s = String(status || 'unverified').toLowerCase();
    const label = s === 'live' || s === 'ok' ? 'LIVE' : s.toUpperCase().replace(/_/g,' ');
    return '<span class="ma-status ma-' + esc(s) + '">' + esc(label) + '</span>';
  }
  function sourceBlock(meta) {
    if (!meta) return '<small class="ma-muted">No verified source attached.</small>';
    const link = meta.sourceUrl && /^https?:\/\//i.test(meta.sourceUrl)
      ? '<a class="ma-link" href="' + esc(meta.sourceUrl) + '" target="_blank" rel="noopener noreferrer">Source</a>' : '';
    const timing = [];
    if (meta.decisionDate) timing.push('decision ' + meta.decisionDate);
    if (meta.effectiveDate) timing.push('effective ' + meta.effectiveDate);
    if (meta.nextDecisionDate) timing.push('next review ' + meta.nextDecisionDate);
    if (meta.benchmark) timing.push(meta.benchmark);
    return '<small class="ma-muted">' + esc(meta.period || 'Period unavailable') + ' · ' +
      esc(meta.source || meta.reason || 'Source unavailable') +
      (timing.length ? ' · ' + esc(timing.join(' · ')) : '') +
      (link ? ' · ' + link : '') + '</small>';
  }
  function metricButton(code, key, label, path, unit) {
    const value = liveValue(code, key, path);
    const meta = metaFor(code,key);
    const button = '<button class="ma-metric" ' + (value === null ? 'disabled' : '') +
      ' onclick="openMacroIndicator(\'' + esc(code) + '\',\'' + esc(key) + '\')">' +
      '<strong>' + (value === null ? '—' : esc(fmt(value) + (unit || ''))) + '</strong>' +
      '<span>' + esc(label) + '</span></button>';
    return '<div class="ma-metric-wrap">' + button + '<div>' +
      statusTag(meta ? meta.status : 'unverified') + sourceBlock(meta) + '</div></div>';
  }
  function metricCell(code, key, path, unit) {
    const value = liveValue(code,key,path);
    return value === null ? '<span class="ma-muted">—</span>' :
      '<button class="ma-table-metric" onclick="openMacroIndicator(\'' + esc(code) + '\',\'' + esc(key) + '\')">' +
      esc(fmt(value) + (unit || '')) + '</button>';
  }

  function policyRateCell(code) {
    const meta = metaFor(code, 'policy_rate');
    const country = data().g10Data && data().g10Data[code];
    const value = country && country.rate;
    if (!meta || typeof value !== 'number' || !Number.isFinite(value) ||
        !['live','stale'].includes(String(meta.status || '').toLowerCase())) {
      return '<span class="ma-muted">—</span>';
    }
    const hasRange = Number.isFinite(Number(meta.rateLower)) &&
      Number.isFinite(Number(meta.rateUpper)) && Number(meta.rateUpper) > Number(meta.rateLower);
    const headline = hasRange
      ? fmt(Number(meta.rateLower),2) + '–' + fmt(Number(meta.rateUpper),2) + '%'
      : fmt(value,2) + '%';
    const detail = String(meta.status).toLowerCase() === 'stale'
      ? 'Last confirmed · scheduled decision due'
      : (hasRange ? 'midpoint ' + fmt(value,3) + '% used in differentials' : (meta.benchmark || ''));
    return '<div class="ma-policy-rate"><strong>' + esc(headline) + '</strong>' +
      (detail ? '<small class="ma-muted">' + esc(detail) + '</small>' : '') + '</div>';
  }
  function countrySelect() {
    return '<select class="ma-select" id="maCountrySelect" aria-label="Select country">' +
      CODES.map(c => '<option value="' + c + '"' + (c === selectedCurrency ? ' selected' : '') + '>' +
      c + ' · ' + esc(NAMES[c]) + '</option>').join('') + '</select>';
  }
  function liveCount() {
    let total = 0;
    CODES.forEach(code => {
      Object.values((data().indicatorMeta && data().indicatorMeta[code]) || {}).forEach(meta => {
        if (meta && meta.status === 'live') total++;
      });
    });
    return total;
  }
  function feedEntries() {
    const health = data().liveDataHealth || {};
    const extended = data().extendedDataHealth || {};
    return Object.assign({}, health.feeds || {}, extended.feeds || {});
  }
  function feedStatusText() {
    const health = data().liveDataHealth || {};
    return String(health.status || 'unverified').toUpperCase();
  }
  function quoteList() {
    const market = data().marketData || {};
    return market.quotes || {};
  }
  function currentQuotes() {
    return Object.entries(quoteList()).filter(([,q]) => q && typeof q.price === 'number');
  }
  function dailyFxStrength() {
    const pairs = [
      ['EUR/USD','EUR','USD'],['GBP/USD','GBP','USD'],['USD/JPY','USD','JPY'],
      ['USD/CHF','USD','CHF'],['USD/CAD','USD','CAD'],['AUD/USD','AUD','USD'],
      ['NZD/USD','NZD','USD'],['USD/SEK','USD','SEK'],['USD/NOK','USD','NOK']
    ];
    const totals = {}, counts = {};
    pairs.forEach(([symbol,base,quote]) => {
      const item = quoteList()[symbol];
      if (!item || typeof item.percentChange !== 'number' || !Number.isFinite(item.percentChange)) return;
      totals[base] = (totals[base] || 0) + item.percentChange;
      counts[base] = (counts[base] || 0) + 1;
      totals[quote] = (totals[quote] || 0) - item.percentChange;
      counts[quote] = (counts[quote] || 0) + 1;
    });
    const values = Object.keys(totals).map(code => ({
      code, change: totals[code] / counts[code], pairs: counts[code]
    })).sort((a,b) => b.change-a.change);
    return { values, pairCoverage: pairs.filter(([symbol]) => quoteList()[symbol] &&
      typeof quoteList()[symbol].percentChange === 'number').length };
  }
  function shell() {
    const oldTop = document.querySelector('#dashboardContainer > .top-bar');
    const oldTabs = document.querySelector('#dashboardContainer > .tabs');
    if (oldTop) oldTop.style.display = 'none';
    if (oldTabs) oldTabs.style.display = 'none';
    document.querySelectorAll('#dashboardContainer > .content').forEach(node => node.style.display = 'none');
    const host = el('dashboardContainer');
    if (!host || el('macroApp')) return;
    const app = document.createElement('div');
    app.id = 'macroApp';
    app.className = 'macro-app';
    app.innerHTML = '<header class="ma-header"><div><div class="ma-brand">G10 <span>MACRO INTELLIGENCE</span></div>' +
      '<div class="ma-subtitle">A source-verified macro research terminal</div></div>' +
      '<div class="ma-header-right"><span id="maRefreshStatus" class="ma-live-pill">Checking data…</span>' +
      '<span class="ma-refresh-time" id="maRefreshTime">—</span></div></header>' +
      '<nav class="ma-nav" id="maNav" aria-label="Main dashboard navigation"></nav>' +
      '<div class="ma-toolbar"><div class="ma-toolbar-left" id="maTabDescription"></div>' +
      '<div class="ma-toolbar-right"><label for="maTimezone">Calendar timezone</label>' +
      '<select id="maTimezone" class="ma-select"><option value="Asia/Kolkata">India · IST</option>' +
      '<option value="UTC">UTC</option><option value="America/New_York">New York</option>' +
      '<option value="Europe/London">London</option><option value="Europe/Zurich">Zurich</option>' +
      '<option value="Asia/Tokyo">Tokyo</option><option value="Australia/Sydney">Sydney</option></select></div></div>' +
      '<main class="ma-main" id="maMain"></main>' +
      '<footer class="ma-footer">Research dashboard · Observations update on each provider release, not at the polling interval · ' +
      'Not an execution platform or investment advice</footer>' +
      '<div class="macro-modal" id="maModal" role="dialog" aria-modal="true" aria-labelledby="maModalTitle">' +
      '<div class="macro-modal-card"><div class="macro-modal-head"><div><h2 id="maModalTitle">Indicator details</h2>' +
      '<div id="maModalSubtitle" class="ma-muted"></div></div><button class="macro-modal-close" onclick="closeMacroModal()">Close ✕</button></div>' +
      '<div id="maModalBody"></div></div></div></div>';
    host.appendChild(app);
    const nav = el('maNav');
    nav.innerHTML = TABS.map((tab,i) => '<button class="ma-tab' + (i === 0 ? ' active' : '') +
      '" data-tab="' + tab[0] + '" onclick="switchMacroTab(\'' + tab[0] + '\')">' + esc(tab[1]) + '</button>').join('');
    const tz = el('maTimezone');
    tz.value = selectedTimezone;
    tz.addEventListener('change', function(){ selectedTimezone = tz.value; renderCurrentTab(); });
    const country = el('maCountrySelect');
    if (country) country.addEventListener('change', function(){ selectedCurrency = country.value; renderCurrentTab(); });
  }
  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.ma-tab').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
    renderCurrentTab();
  }
  function panelTitle(title, note) {
    return '<div class="ma-panel-heading"><div><h2>' + esc(title) + '</h2>' +
      (note ? '<p>' + esc(note) + '</p>' : '') + '</div></div>';
  }
  function kpi(label, value, note) {
    return '<div class="ma-kpi"><small>' + esc(label) + '</small><strong>' + esc(value) + '</strong>' +
      (note ? '<span>' + esc(note) + '</span>' : '') + '</div>';
  }
  function card(title, body, extra) {
    return '<section class="ma-card ' + (extra || '') + '"><h3>' + esc(title) + '</h3>' + body + '</section>';
  }
  function renderDashboard() {
    const health = data().liveDataHealth || {};
    const feeds = feedEntries();
    const q = currentQuotes();
    const liveFeeds = Object.values(feeds).filter(f => f && (f.status === 'ok' || f.status === 'healthy')).length;
    let html = '<div class="ma-kpi-grid">' +
      kpi('Core feed health', feedStatusText(), (health.coreFeedsOk || 0) + ' / ' + (health.coreFeedsTotal || 5) + ' core feeds complete') +
      kpi('Verified indicator values', String(liveCount()), 'Across the G10') +
      kpi('Market quotes received', String(q.length), 'Requires configured market-data access') +
      kpi('Last data refresh', health.lastRun ? new Date(health.lastRun).toLocaleString() : 'Not received', 'Source observations carry their own dates') +
      '</div>';
    html += panelTitle('Daily macro briefing', 'Rule-based summary from verified observations. Relative FX strength is labelled as a USD-cross proxy and appears only with sufficient quote coverage.');
    const messages = [];
    if (health.status === 'healthy') messages.push('All core feeds currently report complete coverage. Check each indicator’s observation period because official releases are not real-time.');
    else if (health.status === 'partial') messages.push('Core coverage is partial. Some country or indicator readings are missing or stale; review Data Quality before drawing cross-country conclusions.');
    else messages.push('Core data health is not confirmed. Figures without LIVE labels are withheld from this terminal.');
    const strength = dailyFxStrength();
    if (strength.pairCoverage >= 7 && strength.values.length >= 7) {
      const top = strength.values.slice(0,2).map(row => row.code).join(' / ');
      const bottom = strength.values.slice(-2).reverse().map(row => row.code).join(' / ');
      messages.push('Daily USD-cross proxy: relatively strongest ' + top + '; relatively weakest ' + bottom +
        '. Based on ' + strength.pairCoverage + ' of 9 provider pairs, not a broad trade-weighted currency index.');
    } else {
      messages.push('No sufficiently complete USD-cross quote set is available for a relative FX-strength ranking; no strongest/weakest currencies are inferred.');
    }
    if (data().centralBankAnalysisHealth && data().centralBankAnalysisHealth.status) {
      messages.push('Central-bank statement analysis status: ' + data().centralBankAnalysisHealth.status + '. Open Rates & Yields for available source-linked notes.');
    }
    html += '<div class="ma-brief-grid">' + messages.map((message,i) =>
      '<div class="ma-brief"><span class="ma-brief-num">0' + (i+1) + '</span><p>' + esc(message) + '</p></div>').join('') + '</div>';
    if (strength.pairCoverage >= 7 && strength.values.length >= 7) {
      html += panelTitle('Daily FX strength · USD-cross proxy', 'Average daily percentage moves implied by nine G10/USD pairs where available. This is not an independent broad currency index.');
      html += '<div class="ma-kpi-grid">' + strength.values.map((row,index) =>
        kpi(row.code, (row.change>0?'+':'')+fmt(row.change,2)+'%', index===0?'Strongest observed proxy':index===strength.values.length-1?'Weakest observed proxy':row.pairs+' pair exposure')
      ).join('') + '</div>';
    }

    html += panelTitle('G10 policy-rate snapshot', 'Policy rates are the only macro indicator shown as a direct G10 side-by-side comparison. Other indicators open in their own country context.');
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Economy</th><th>Central bank</th><th>Policy rate</th><th>Source status</th></tr></thead><tbody>';
    const policyBanks = {USD:'Federal Reserve',EUR:'European Central Bank',GBP:'Bank of England',JPY:'Bank of Japan',CAD:'Bank of Canada',AUD:'Reserve Bank of Australia',NZD:'Reserve Bank of New Zealand',CHF:'Swiss National Bank',SEK:'Sveriges Riksbank',NOK:'Norges Bank'};
    CODES.forEach(code => {
      const meta = metaFor(code,'policy_rate');
      html += '<tr><td><strong>' + code + '</strong><small>' + esc(NAMES[code]) + '</small></td>' +
        '<td>' + esc(policyBanks[code]) + '</td>' +
        '<td>' + policyRateCell(code) + '</td>' +
        '<td>' + statusTag(meta && meta.status) + sourceBlock(meta) + '</td></tr>';
    });
    html += '</tbody></table></div>';

    html += panelTitle('Global macro regime monitor', 'G10 unweighted median proxy plus individual economy signals, based only on verified CPI and real GDP. It is not a GDP-weighted global estimate or a forecast.');
    const regimeInputs = CODES.map(code => {
      const cpi = liveValue(code,'cpi_yoy','macroData.cpi_yoy');
      const gdp = liveValue(code,'gdp_growth','macroData.gdpGrowth');
      const hCpi = (data().indicatorHistory && data().indicatorHistory[code] && data().indicatorHistory[code].cpi_yoy) || [];
      const hGdp = (data().indicatorHistory && data().indicatorHistory[code] && data().indicatorHistory[code].gdp_growth) || [];
      return {
        code, cpi, gdp,
        cpiRising: cpi !== null && hCpi.length > 1 ? cpi > hCpi[hCpi.length-2].value : null,
        gdpImproving: gdp !== null && hGdp.length > 1 ? gdp > hGdp[hGdp.length-2].value : null
      };
    }).filter(row => row.cpi !== null && row.gdp !== null);
    const median = values => {
      const sorted = values.slice().sort((a,b)=>a-b);
      if (!sorted.length) return null;
      const mid = Math.floor(sorted.length/2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
    };
    const medianCpi = median(regimeInputs.map(row=>row.cpi));
    const medianGdp = median(regimeInputs.map(row=>row.gdp));
    const cpiTrendInputs = regimeInputs.filter(row=>row.cpiRising !== null);
    const gdpTrendInputs = regimeInputs.filter(row=>row.gdpImproving !== null);
    const inflationAccelerationShare = cpiTrendInputs.length
      ? cpiTrendInputs.filter(row=>row.cpiRising).length/cpiTrendInputs.length : null;
    const growthImprovingShare = gdpTrendInputs.length
      ? gdpTrendInputs.filter(row=>row.gdpImproving).length/gdpTrendInputs.length : null;
    const inflationAccelerating = inflationAccelerationShare !== null && inflationAccelerationShare >= 0.6;
    const growthImproving = growthImprovingShare !== null && growthImprovingShare >= 0.5;
    let aggregateRegime = 'Mixed / transition';
    if (medianCpi !== null && medianGdp !== null) {
      if (medianCpi > 2 && inflationAccelerating && growthImproving) aggregateRegime = 'Reflationary pressure';
      else if (medianCpi > 2 && inflationAccelerating && !growthImproving) aggregateRegime = 'Stagflation risk';
      else if (medianCpi <= 2 && medianGdp > 1 && !inflationAccelerating) aggregateRegime = 'Goldilocks-like';
      else if (medianCpi <= 2 && medianGdp <= 1 && !inflationAccelerating) aggregateRegime = 'Disinflation / weak growth';
    }
    const aggregateCoverage = Math.round(regimeInputs.length/10*100);
    const aggregateTransition = inflationAccelerationShare !== null && growthImprovingShare !== null &&
      ((inflationAccelerating && !growthImproving) || (!inflationAccelerating && growthImproving));
    html += '<div class="ma-card" style="margin-bottom:12px;"><h3>G10 aggregate · unweighted median proxy</h3>' +
      '<div class="ma-regime">'+esc(aggregateRegime)+'</div><div class="ma-two-values"><span>Median CPI / HICP</span><b>'+(medianCpi===null?'—':fmt(medianCpi)+'%')+'</b></div>' +
      '<div class="ma-two-values"><span>Median real GDP growth YoY</span><b>'+(medianGdp===null?'—':fmt(medianGdp)+'%')+'</b></div>' +
      '<div class="ma-two-values"><span>Evidence coverage</span><b>'+aggregateCoverage+'% · '+regimeInputs.length+'/10 economies</b></div>' +
      '<p class="ma-note">Evidence coverage measures available verified country inputs; it is not a statistical probability. Inflation acceleration: '+(inflationAccelerationShare===null?'not available':Math.round(inflationAccelerationShare*100)+'% of countries with history')+
      '. Growth improving: '+(growthImprovingShare===null?'not available':Math.round(growthImprovingShare*100)+'% of countries with history')+'.</p>' +
      '<p class="ma-note">'+(aggregateTransition?'Transition watch: the inflation and growth trend signals diverge.':'No aggregate inflation/growth divergence is detected from current available history.')+'</p></div>';
    html += '<div class="ma-grid">';
    CODES.forEach(code => {
      const cpi = liveValue(code,'cpi_yoy','macroData.cpi_yoy');
      const gdp = liveValue(code,'gdp_growth','macroData.gdpGrowth');
      const hCpi = (data().indicatorHistory && data().indicatorHistory[code] && data().indicatorHistory[code].cpi_yoy) || [];
      const hGdp = (data().indicatorHistory && data().indicatorHistory[code] && data().indicatorHistory[code].gdp_growth) || [];
      if (cpi === null || gdp === null) {
        html += '<div class="ma-card"><h3>' + code + ' · ' + esc(NAMES[code]) + '</h3><div class="ma-muted">Insufficient verified inflation and GDP data to classify.</div></div>';
        return;
      }
      const cpiRising = hCpi.length > 1 ? cpi > hCpi[hCpi.length-2].value : null;
      const gdpImproving = hGdp.length > 1 ? gdp > hGdp[hGdp.length-2].value : null;
      const unemployment = liveValue(code,'unemployment','macroData.unemployment');
      const unemploymentHistory = (data().indicatorHistory && data().indicatorHistory[code] && data().indicatorHistory[code].unemployment) || [];
      const unemploymentRising = unemploymentHistory.length > 1 && unemployment !== null
        ? unemployment > unemploymentHistory[unemploymentHistory.length-2].value : null;
      const compositePmi = liveValue(code,'composite_pmi','macroData.compositePmi');
      const pmiExpansion = compositePmi === null ? null : compositePmi >= 50;
      const inflationHigh = cpi > 2;
      const growthStrong = gdp > 1;
      let regime = 'Mixed / transition';
      if (growthStrong && inflationHigh && cpiRising === true) regime = 'Reflationary pressure';
      else if (!growthStrong && inflationHigh && cpiRising === true) regime = 'Stagflation risk';
      else if (growthStrong && !inflationHigh && cpiRising !== true) regime = 'Goldilocks-like';
      else if (!growthStrong && !inflationHigh && cpiRising !== true) regime = 'Disinflation / weak growth';
      const signals = [cpiRising, gdpImproving, unemploymentRising === null ? null : !unemploymentRising, pmiExpansion]
        .filter(value => value !== null);
      const agreement = signals.length ? signals.filter(Boolean).length / signals.length : null;
      const confidence = signals.length ? Math.round(signals.length / 4 * 100) : 0;
      const transition = (cpiRising === true && gdpImproving === false) ||
        (cpiRising === false && gdpImproving === true) ||
        (unemploymentRising === true && gdpImproving === true);
      const confidenceLabel = confidence >= 75 ? 'High evidence coverage' :
        confidence >= 50 ? 'Moderate evidence coverage' : 'Low evidence coverage';
      const transitionText = transition
        ? 'Transition watch: inflation, growth and labour signals are diverging.'
        : 'No strong cross-indicator divergence detected from available series.';
      html += '<div class="ma-card"><h3>' + code + ' · ' + esc(NAMES[code]) + '</h3>' +
        '<div class="ma-regime">' + esc(regime) + '</div><div class="ma-two-values"><span>CPI ' + fmt(cpi) + '%</span><span>GDP ' + fmt(gdp) + '%</span></div>' +
        '<p class="ma-note">CPI ' + (cpiRising === null ? 'trend not yet available' : cpiRising ? 'above prior observation' : 'not above prior observation') +
        '; GDP ' + (gdpImproving === null ? 'trend not yet available' : gdpImproving ? 'above prior observation' : 'not above prior observation') + '.</p>' +
        '<div class="ma-two-values"><span>Evidence coverage</span><b>' + confidence + '% · ' + signals.length + '/4 inputs</b></div>' +
        '<p class="ma-note">' + confidenceLabel + '. Coverage is not a statistical probability of the regime being correct; it measures how many of four source-verified inputs are available.' +
        (agreement === null ? '' : ' Directional agreement among available inputs: ' + Math.round(agreement*100) + '%.') + '</p>' +
        '<p class="ma-note">' + esc(transitionText) + '</p></div>';
    });
    html += '</div>';
    html += panelTitle('Intermarket monitor', 'Live market quotes appear only when the market-data feed is configured and has returned a valid quote.');
    html += '<div class="ma-kpi-grid ma-market-grid">';
    const quoteMap = quoteList();
    [['DXY','US Dollar Index'],['VIX','VIX'],['SPX','S&P 500'],['WTI','WTI crude'],['XAU/USD','Gold']].forEach(([symbol,label]) => {
      const quote = quoteMap[symbol];
      html += kpi(label, quote && typeof quote.price === 'number' ? fmt(quote.price, 3) : '—',
        quote ? (quote.percentChange == null ? 'Source: Twelve Data' : fmt(quote.percentChange,2) + '% daily change · Twelve Data') : 'No verified quote');
    });
    html += '</div>';
    html += panelTitle('Intermarket relationships', 'These are common macro channels, not fixed correlations or causal rules. Check the current data and regime before interpreting a move.');
    html += '<div class="ma-grid">' +
      card('US dollar and DXY','<p class="ma-note">A rising broad dollar often weighs on EUR/USD and other USD-quoted pairs, but relative rates, positioning and risk demand can override the usual relationship.</p>') +
      card('Gold and real yields','<p class="ma-note">Higher real yields can increase the opportunity cost of holding non-yielding gold. Central-bank demand, currency risk and geopolitical flows can offset that pressure.</p>') +
      card('Oil and commodity FX','<p class="ma-note">Higher crude can support the Canadian dollar through export income, while also raising imported energy costs and inflation elsewhere. The terms-of-trade channel is not one-way.</p>') +
      card('Equities, VIX and safe havens','<p class="ma-note">A sharp VIX rise can coincide with defensive flows into USD, JPY or CHF, but funding stress and local policy expectations may produce different pair reactions.</p>') +
      card('Credit spreads and financial conditions','<p class="ma-note">Widening high-yield or investment-grade spreads can signal tighter financial conditions and rising credit risk. Live credit-spread observations are not yet connected in this build.</p>') +
      '</div>';
    return html;
  }
  function renderInflation() {
    let html = panelTitle('Inflation monitor', 'Euro-area inflation uses HICP. Other G10 economies use national headline CPI. US PCE is shown separately.');
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Economy</th><th>Headline CPI / HICP YoY</th><th>Core CPI</th><th>PPI YoY</th></tr></thead><tbody>';
    CODES.forEach(code => {
      html += '<tr><td><strong>' + code + '</strong><small>' + esc(NAMES[code]) + '</small></td>' +
        '<td>' + metricCell(code,'cpi_yoy','macroData.cpi_yoy','%') + '</td>' +
        '<td>' + metricCell(code,'core_inflation','macroData.coreInflation','%') + '</td>' +
        '<td>' + metricCell(code,'ppi_yoy','macroData.ppi_yoy','%') + '</td></tr>';
    });
    html += '</tbody></table></div>';
    const usd = data().g10Data && data().g10Data.USD || {};
    html += panelTitle('United States · PCE inflation', 'BEA Personal Consumption Expenditures price index. PCE is not a substitute for CPI.');
    html += '<div class="ma-grid">' +
      '<div class="ma-card"><h3>Headline PCE</h3>' + metricButton('USD','pce_yoy','PCE year over year','macroData.pce_yoy','%') +
      metricButton('USD','pce_mom','PCE month over month','macroData.pce_mom','%') + '</div>' +
      '<div class="ma-card"><h3>Core PCE</h3>' + metricButton('USD','core_pce_yoy','Core PCE year over year','macroData.core_pce_yoy','%') +
      metricButton('USD','core_pce_mom','Core PCE month over month','macroData.core_pce_mom','%') + '</div></div>';
    html += '<p class="ma-note">If FRED_API_KEY is not configured or the source has not returned data, these values remain unavailable. Click a LIVE value for its source, history and explanation.</p>';
    return html;
  }
  function renderLabour() {
    const fields = [
      ['unemployment','Unemployment','macroData.unemployment','%'],
      ['employment_rate','Employment rate','labour.employmentRate','%'],
      ['employment_change','Employment change / payrolls','labour.employmentChange',''],
      ['wage_growth','Wage growth','macroData.wageGrowth','%'],
      ['participation_rate','Labour-force participation','macroData.participationRate','%'],
      ['average_hourly_earnings','Average hourly earnings','labour.average_hourly_earnings',''],
      ['average_weekly_hours','Average weekly hours','labour.average_weekly_hours',''],
      ['job_openings','Job openings','labour.jobOpenings',''],
      ['hires','Hires','labour.hires',''],
      ['quits','Quits','labour.quits',''],
      ['layoffs','Layoffs and discharges','labour.layoffs',''],
      ['initial_claims','Initial jobless claims','labour.initialClaims',''],
      ['continuing_claims','Continuing claims','labour.continuingClaims','']
    ];
    let html = panelTitle('G10 labour market', 'Country-specific official series are shown with their native frequency and unit. A dash means no verified observation is connected.');
    html += '<div class="ma-table-wrap"><table class="ma-table ma-labour-table"><thead><tr><th>Economy</th>';
    fields.forEach(field => html += '<th>' + esc(field[1]) + '</th>');
    html += '</tr></thead><tbody>';
    CODES.forEach(code => {
      html += '<tr><td><strong>' + code + '</strong><small>' + esc(NAMES[code]) + '</small></td>';
      fields.forEach(field => html += '<td>' + metricCell(code,field[0],field[2],field[3]) + '</td>');
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    html += '<div class="ma-two-col">';
    html += card('United States · BLS household survey and payrolls',
      metricButton('USD','us_unemployment_cps','CPS unemployment','labour.usUnemploymentCps','%') +
      metricButton('USD','us_participation_cps','CPS participation','labour.usParticipationCps','%') +
      metricButton('USD','us_employment_population_ratio_cps','CPS employment-population ratio','labour.cpsEmploymentPopulationRatio','%') +
      '<p class="ma-note">US nonfarm payrolls are from the establishment survey; unemployment and CPS participation are from the household survey. They measure different populations and are not interchangeable.</p>' +
      '<p class="ma-note">ADP is a separately produced private-sector estimate. It remains unavailable until a licensed/verified feed is connected; it is never inferred from BLS payrolls.</p>');
    html += card('Cross-country comparability',
      '<p class="ma-note">OECD harmonised unemployment and participation series improve comparability, but reporting frequency, age bands and national definitions still differ. Read each observation’s metadata before comparing.</p>');
    html += '</div>';
    return html;
  }
  function renderGrowth() {
    let html = panelTitle('Growth and business surveys', 'GDP values use the source-defined transformation. PMI values are withheld until a verified survey feed is connected.');
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Economy</th><th>Real GDP growth YoY</th><th>Manufacturing PMI</th><th>Services PMI</th><th>Composite PMI</th></tr></thead><tbody>';
    CODES.forEach(code => {
      html += '<tr><td><strong>' + code + '</strong><small>' + esc(NAMES[code]) + '</small></td>' +
        '<td>' + metricCell(code,'gdp_growth','macroData.gdpGrowth','%') + '</td>' +
        '<td>' + metricCell(code,'manufacturing_pmi','macroData.manufacturingPmi','') + '</td>' +
        '<td>' + metricCell(code,'services_pmi','macroData.servicesPmi','') + '</td>' +
        '<td>' + metricCell(code,'composite_pmi','macroData.compositePmi','') + '</td></tr>';
    });
    html += '</tbody></table></div><p class="ma-note">The PMI table remains blank unless a licensed or otherwise validated survey provider is configured. No seeded values are displayed as current readings.</p>';
    return html;
  }
  function renderRates() {
    let html = panelTitle('Policy rates · G10 comparison', 'Policy rate is the only metric compared side by side across G10. Differentials are calculated only when both current rates are verified.');
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Currency</th><th>Central bank</th><th>Policy rate</th><th>Source status</th></tr></thead><tbody>';
    const banks = {USD:'Federal Reserve',EUR:'European Central Bank',GBP:'Bank of England',JPY:'Bank of Japan',CAD:'Bank of Canada',AUD:'Reserve Bank of Australia',NZD:'Reserve Bank of New Zealand',CHF:'Swiss National Bank',SEK:'Sveriges Riksbank',NOK:'Norges Bank'};
    CODES.forEach(code => {
      const meta = metaFor(code,'policy_rate');
      html += '<tr><td><strong>' + code + '</strong></td><td>' + esc(banks[code]) + '</td>' +
        '<td>' + policyRateCell(code) + '</td><td>' + statusTag(meta && meta.status) + sourceBlock(meta) + '</td></tr>';
    });
    html += '</tbody></table></div>';
    html += panelTitle('Government yields · selected economy', 'Choose one economy at a time. Yields retain their native provider frequency; unavailable 2Y observations are not filled with estimates.');
    html += '<div class="ma-watch-controls"><label for="maYieldCountry" class="ma-muted">Economy</label><select id="maYieldCountry" class="ma-select">' +
      CODES.map(code => '<option value="'+code+'"'+(code===selectedCurrency?' selected':'')+'>'+code+' · '+esc(NAMES[code])+'</option>').join('') +
      '</select></div>';
    html += '<div class="ma-grid">' +
      '<div class="ma-card"><h3>'+selectedCurrency+' · 2Y government yield</h3>'+metricButton(selectedCurrency,'yield_2y','2Y nominal yield','yieldCurve.2Y','%')+'</div>' +
      '<div class="ma-card"><h3>'+selectedCurrency+' · 10Y government yield</h3>'+metricButton(selectedCurrency,'yield_10y','10Y nominal yield','yieldCurve.10Y','%')+'</div></div>';
    html += panelTitle('G10 policy-rate differentials', 'A positive value means the base benchmark is higher. The Fed target range uses its 4.125% midpoint; differentials are unavailable after a scheduled decision date until that rate is re-verified.');
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Pair</th><th>Base policy rate</th><th>Quote policy rate</th><th>Difference</th></tr></thead><tbody>';
    [['EUR/USD','EUR','USD'],['GBP/USD','GBP','USD'],['USD/JPY','USD','JPY'],['USD/CHF','USD','CHF'],['AUD/USD','AUD','USD'],['NZD/USD','NZD','USD'],['USD/CAD','USD','CAD'],['EUR/JPY','EUR','JPY'],['GBP/JPY','GBP','JPY'],['AUD/JPY','AUD','JPY']].forEach(pair => {
      const a = liveValue(pair[1],'policy_rate','rate');
      const b = liveValue(pair[2],'policy_rate','rate');
      html += '<tr><td><strong>' + pair[0] + '</strong></td><td>' + (a === null ? '—' : fmt(a)+'%') +
        '</td><td>' + (b === null ? '—' : fmt(b)+'%') + '</td><td>' +
        (a === null || b === null ? '—' : fmt(a-b)+' pp') + '</td></tr>';
    });
    html += '</tbody></table></div>';
    const ut = data().usTreasury || {};
    const treasuryDefs = [
      ['DGS2','US 2Y nominal','yield_2y'],['DGS10','US 10Y nominal','yield_10y'],['DGS30','US 30Y nominal','yield_30y'],
      ['DFII5','US 5Y real yield','real_yield_5y'],['DFII10','US 10Y real yield','real_yield_10y'],
      ['T5YIE','US 5Y breakeven','breakeven_5y'],['T10YIE','US 10Y breakeven','breakeven_10y']
    ];
    html += panelTitle('US Treasury and real-yield monitor', 'Daily Treasury and TIPS observations via FRED. A missing API key leaves this panel unavailable.');
    html += '<div class="ma-grid">';
    treasuryDefs.forEach(([id,label,key]) => {
      const row = ut[id];
      const meta = metaFor('USD',key);
      const live = meta && meta.status === 'live' && row && typeof row.value === 'number';
      html += '<div class="ma-card"><h3>' + esc(label) + '</h3><div class="ma-value">' +
        (live ? fmt(row.value)+'%' : '—') + '</div>' +
        (live ? '<p class="ma-note">'+esc(row.period||'')+' · FRED</p>' : '<p class="ma-note">Not verified / FRED key not configured</p>') +
        '</div>';
    });
    html += '</div>';
    const analysis = data().centralBankAnalysis || {};
    const biasRank = Object.entries(analysis).map(([code,item]) => ({
      code, item,
      score: item && item.bias_score != null ? Number(item.bias_score) : NaN
    })).filter(row => Number.isInteger(row.score) && row.score >= -2 && row.score <= 2 && row.item.bias_reason)
      .sort((a,b) => b.score - a.score);
    html += panelTitle('G10 central-bank hawkish / dovish comparison', 'Ranked only when a recent source-linked official statement supports a scored stance. Scores describe the statement, not a market-implied probability or guaranteed future decision.');
    if (biasRank.length) {
      html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Rank</th><th>Currency</th><th>Policy bias</th><th>Score</th><th>Reason from statement</th><th>Statement date</th></tr></thead><tbody>';
      biasRank.forEach((row,index) => {
        html += '<tr><td>'+(index+1)+'</td><td><strong>'+esc(row.code)+'</strong></td><td>'+esc(row.item.policy_bias||'Unclassified')+
          '</td><td>'+esc(row.score>0?'+'+row.score:String(row.score))+'</td><td>'+esc(row.item.bias_reason)+'</td><td>'+esc(row.item.source_date||'—')+'</td></tr>';
      });
      html += '</tbody></table></div>';
    } else {
      html += '<div class="ma-empty">No source-backed bias scores are available yet. The dashboard will not create a hawkish/dovish ranking from seeded rates or generic macro data.</div>';
    }
    html += panelTitle('Central-bank tracker and market-implied expectations', 'Official statement summaries are shown with publisher links. Meeting dates, voting splits and forward-rate probabilities are not invented.');
    html += '<div class="ma-grid">';
    CODES.forEach(code => {
      const item = analysis[code];
      html += '<div class="ma-card"><h3>' + code + ' · ' + esc(banks[code]) + '</h3>' +
        '<p class="ma-note">' + (item && item.the_read ? esc(item.the_read) : 'No verified statement summary available.') + '</p>' +
        (item && item.source_link ? '<a class="ma-link" href="'+esc(item.source_link)+'" target="_blank" rel="noopener">Official statement</a>' : '') +
        '<p class="ma-note">Market-implied 3M / 6M / 12M probability curve: not connected to a validated pricing source yet.</p></div>';
    });
    html += '</div>';
    return html;
  }
  function loadWatchlist() {
    try {
      const saved = JSON.parse(localStorage.getItem('g10MacroWatchlist') || 'null');
      if (Array.isArray(saved)) return saved.filter(s => typeof s === 'string').slice(0,20);
    } catch (_) {}
    return ['EUR/USD','GBP/USD','USD/JPY','AUD/USD','XAU/USD'];
  }
  function saveWatchlist() {
    try { localStorage.setItem('g10MacroWatchlist', JSON.stringify(watchlist)); } catch (_) {}
  }
  function renderFX() {
    const quotes = quoteList();
    let html = panelTitle('Personal FX watchlist', 'Your selection is saved in this browser. Prices appear only when a valid quote is returned by the connected provider.');
    const symbols = Object.keys(quotes).concat(['EUR/USD','GBP/USD','USD/JPY','USD/CHF','USD/CAD','AUD/USD','NZD/USD','USD/SEK','USD/NOK','XAU/USD','WTI','DXY','VIX','SPX']);
    const options = Array.from(new Set(symbols));
    html += '<div class="ma-watch-controls"><select id="maAddPair" class="ma-select">' +
      options.map(s => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('') +
      '</select><button class="ma-button" onclick="addMacroWatchlistPair()">Add to watchlist</button></div>';
    html += '<div class="ma-grid">';
    watchlist.forEach(symbol => {
      const q = quotes[symbol];
      html += '<div class="ma-card"><div class="ma-card-head"><h3>' + esc(symbol) + '</h3>' +
        '<button class="ma-remove" onclick="removeMacroWatchlistPair(\''+esc(symbol)+'\')">Remove</button></div>' +
        '<div class="ma-value">' + (q && typeof q.price === 'number' ? fmt(q.price,5) : '—') + '</div>' +
        '<p class="ma-note">' + (q ? (q.percentChange == null ? 'Change unavailable' : fmt(q.percentChange,2)+'% · daily change') +
        ' · ' + esc(q.source || 'Market data') : 'No verified quote returned for this symbol.') + '</p></div>';
    });
    html += '</div>';
    html += panelTitle('Institutional futures positioning · CFTC', 'CFTC TFF and Legacy reports, futures only. Positions are weekly snapshots from the prior Tuesday; report date and contract are shown.');
    const cot = data().cotData || {};
    const legacyCot = data().legacyCotData || {};
    html += '<div class="ma-grid">';
    CODES.forEach(code => {
      const item = cot[code];
      const legacy = legacyCot[code];
      html += '<div class="ma-card"><h3>' + code + ' · TFF · ' + esc(item && item.contract || 'Contract not available') + '</h3>';
      if (item && item.latest) {
        const history = item.history || [];
        const prev = history[1] || {};
        const leveragedChange = typeof prev.leveragedNet === 'number' ? item.latest.leveragedNet - prev.leveragedNet : null;
        const assetChange = typeof prev.assetManagerNet === 'number' ? item.latest.assetManagerNet - prev.assetManagerNet : null;
        const dealerChange = typeof prev.dealerNet === 'number' ? item.latest.dealerNet - prev.dealerNet : null;
        html += '<p class="ma-note">Report date: ' + esc(item.reportDate || item.latest.reportDate || '—') + ' · ' + history.length + ' weekly points</p>' +
          '<div class="ma-two-values"><span>Leveraged funds net: <b>' + fmt(item.latest.leveragedNet,0) + '</b></span><span>Weekly change: <b>' + fmt(leveragedChange,0) + '</b></span></div>' +
          '<div class="ma-two-values"><span>Asset managers net: <b>' + fmt(item.latest.assetManagerNet,0) + '</b></span><span>Weekly change: <b>' + fmt(assetChange,0) + '</b></span></div>' +
          '<div class="ma-two-values"><span>Dealer net: <b>' + fmt(item.latest.dealerNet,0) + '</b></span><span>Weekly change: <b>' + fmt(dealerChange,0) + '</b></span></div>' +
          '<p class="ma-note">Leveraged-fund positioning · last 52 reports</p>' +
          chartSvg(history.slice().reverse().map(row=>({period:row.reportDate,value:row.leveragedNet}))) +
          '<p class="ma-note">Source: CFTC TFF · futures only · <a class="ma-link" href="' + esc(item.sourceUrl || 'https://publicreporting.cftc.gov/resource/gpe5-46if.json') + '" target="_blank" rel="noopener">Open source</a></p>';
      } else html += '<p class="ma-note">No verified TFF contract observation yet. This is futures positioning, not a complete spot-FX position census.</p>';
      html += '</div>';

      html += '<div class="ma-card"><h3>' + code + ' · Legacy · ' + esc(legacy && legacy.contract || 'Contract not available') + '</h3>';
      if (legacy && legacy.latest) {
        const history = legacy.history || [];
        const prev = history[1] || {};
        const commercialChange = typeof prev.commercialNet === 'number' ? legacy.latest.commercialNet - prev.commercialNet : null;
        const nonCommercialChange = typeof prev.nonCommercialNet === 'number' ? legacy.latest.nonCommercialNet - prev.nonCommercialNet : null;
        const nets = history.map(row=>Number(row.nonCommercialNet)).filter(Number.isFinite);
        const low = nets.length ? Math.min.apply(null,nets) : null;
        const high = nets.length ? Math.max.apply(null,nets) : null;
        const index = low == null || high == null || high === low ? null : (legacy.latest.nonCommercialNet-low)/(high-low)*100;
        const extreme = index == null ? 'Not enough range' : index >= 90 ? 'Near 52-week high' : index <= 10 ? 'Near 52-week low' : 'Within 52-week range';
        html += '<p class="ma-note">Report date: ' + esc(legacy.reportDate || legacy.latest.reportDate || '—') + ' · ' + history.length + ' weekly points</p>' +
          '<div class="ma-two-values"><span>Commercial net: <b>' + fmt(legacy.latest.commercialNet,0) + '</b></span><span>Weekly change: <b>' + fmt(commercialChange,0) + '</b></span></div>' +
          '<div class="ma-two-values"><span>Non-commercial net: <b>' + fmt(legacy.latest.nonCommercialNet,0) + '</b></span><span>Weekly change: <b>' + fmt(nonCommercialChange,0) + '</b></span></div>' +
          '<div class="ma-two-values"><span>52-week position index</span><b>' + (index == null ? '—' : fmt(index,0)+'/100') + '</b></div>' +
          '<p class="ma-note">' + esc(extreme) + ' · Commercial and non-commercial classifications from the CFTC Legacy report.</p>' +
          chartSvg(history.slice().reverse().map(row=>({period:row.reportDate,value:row.nonCommercialNet}))) +
          '<p class="ma-note">Source: CFTC Legacy · futures only · <a class="ma-link" href="' + esc(legacy.sourceUrl || 'https://publicreporting.cftc.gov/resource/6dca-aqww.json') + '" target="_blank" rel="noopener">Open source</a></p>';
      } else html += '<p class="ma-note">No verified Legacy contract observation yet. Commercial positions are not inferred from TFF dealer data.</p>';
      html += '</div>';
    });
    html += '</div>';
    return html;
  }
  function toLocalDate(dateString, zone) {
    if (!dateString) return '—';
    let date;
    if (/Z$|[+-]\d\d:\d\d$/.test(dateString)) date = new Date(dateString);
    else date = new Date(String(dateString).replace(' ','T') + 'Z');
    if (Number.isNaN(date.getTime())) return esc(dateString);
    return new Intl.DateTimeFormat(undefined,{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(date);
  }
  function countdownLabel(dateString) {
    if (!dateString) return 'Time not supplied';
    const value = String(dateString);
    const date = new Date(/Z$|[+-]\d\d:\d\d$/.test(value) || value.includes('T')
      ? value : value.replace(' ','T') + 'Z');
    if (Number.isNaN(date.getTime())) return 'Time unavailable';
    const delta = date.getTime() - Date.now();
    if (delta <= 0) return 'Released / due';
    const minutes = Math.floor(delta / 60000);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const remainder = minutes % 60;
    return days > 0 ? 'In ' + days + 'd ' + hours + 'h' :
      hours > 0 ? 'In ' + hours + 'h ' + remainder + 'm' : 'In ' + remainder + 'm';
  }
  function renderCalendar() {
    let html = panelTitle('Economic calendar', 'Provider times are stored in UTC and converted to your selected timezone. Release time is not the same as the data reference period.');
    const events = data().calendarData || [];
    if (!events.length) {
      html += '<div class="ma-empty">No verified calendar feed is available. Configure FMP_API_KEY or connect an official release calendar.</div>';
      return html;
    }
    html += '<div class="ma-watch-controls"><select id="maImpactFilter" class="ma-select"><option value="">All impact levels</option><option>High</option><option>Medium</option><option>Low</option></select>' +
      '<select id="maCurrencyFilter" class="ma-select"><option value="">All currencies</option>' +
      CODES.map(c => '<option value="'+c+'">'+c+'</option>').join('') + '</select></div>';
    html += '<div class="ma-table-wrap"><table class="ma-table" id="maCalendarTable"><thead><tr><th>Local release time</th><th>Countdown</th><th>Currency</th><th>Release</th><th>Impact</th><th>Previous</th><th>Forecast</th><th>Actual</th></tr></thead><tbody>';
    events.slice().sort((a,b) => String(a.date).localeCompare(String(b.date))).forEach((event,i) => {
      html += '<tr data-impact="'+esc(event.impact||'')+'" data-currency="'+esc(event.currency||'')+'"><td>' + esc(toLocalDate(event.date,selectedTimezone)) +
        '</td><td data-countdown="'+esc(event.date||'')+'">' + esc(countdownLabel(event.date)) + '</td><td><strong>' + esc(event.currency || event.country || '—') + '</strong></td><td>' + esc(event.event || '—') +
        '</td><td>' + esc(event.impact || '—') + '</td><td>' + esc(event.previous == null ? '—' : event.previous) +
        '</td><td>' + esc(event.forecast == null ? '—' : event.forecast) + '</td><td>' + esc(event.actual == null ? 'Pending' : event.actual) + '</td></tr>';
    });
    html += '</tbody></table></div><p class="ma-note">Countdowns are calculated from the scheduled provider timestamp and refresh on page render. A polling refresh does not change the official release schedule. FMP calendar availability and coverage depend on the account plan.</p>';
    return html;
  }
  function renderNews() {
    let html = panelTitle('Forex and macro news', 'Publication time is separate from the event time. Event time is shown as unknown unless the source explicitly reports it.');
    const items = data().newsData || [];
    if (!items.length) {
      html += '<div class="ma-empty">No verified news feed is available. Configure FINNHUB_API_KEY or a licensed news feed.</div>';
      return html;
    }
    html += '<div class="ma-news-list">';
    items.slice(0,80).forEach(item => {
      const eventTime = item.eventAt ? toLocalDate(item.eventAt,selectedTimezone) : 'Not independently established';
      html += '<article class="ma-news-item"><h3>' + (item.url && /^https?:\/\//i.test(item.url) ?
        '<a href="'+esc(item.url)+'" target="_blank" rel="noopener">'+esc(item.headline||'Untitled')+'</a>' : esc(item.headline||'Untitled')) +
        '</h3><p>' + esc(item.summary || '') + '</p><div class="ma-news-meta">Publisher: ' + esc(item.source || item.sourceName || '—') +
        ' · Published: ' + esc(toLocalDate(item.publishedAt,selectedTimezone)) + ' · Event time: ' + esc(eventTime) +
        '</div></article>';
    });
    html += '</div>';
    return html;
  }
  function renderQuality() {
    const health = data().liveDataHealth || {};
    const feeds = feedEntries();
    let html = panelTitle('Data quality and feed diagnostics', 'LIVE means a dated observation was received from the named provider. STALE and UNVERIFIED values must not be used as current.');
    html += '<div class="ma-kpi-grid">' +
      kpi('Core feed health',feedStatusText(),(health.coreFeedsOk||0)+' / '+(health.coreFeedsTotal||5)+' complete') +
      kpi('Extended feed health',String((data().extendedDataHealth||{}).status||'not received'),'Optional integrations and credentials') +
      kpi('Verified observations',String(liveCount()),'Indicator metadata status = LIVE') +
      kpi('Last refresh',health.lastRun ? new Date(health.lastRun).toLocaleString() : 'Not received','Server retrieval time') + '</div>';
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Feed</th><th>Status</th><th>Details</th></tr></thead><tbody>';
    Object.entries(feeds).forEach(([name,item]) => {
      const coverage = item.currenciesUpdated != null
        ? 'TFF ' + item.currenciesUpdated + '/' + (item.currenciesExpected || 10) +
          '; Legacy ' + (item.legacyCurrenciesUpdated || 0) + '/' + (item.legacyCurrenciesExpected || 10)
        : item.countriesUpdated != null
          ? item.countriesUpdated + '/' + (item.countriesExpected || item.countriesUpdated) + ' countries'
          : item.symbolsUpdated != null
            ? item.symbolsUpdated + '/' + (item.symbolsExpected || item.symbolsUpdated) + ' symbols' : '';
      const failureDetails = Array.isArray(item.failures) && item.failures.length
        ? item.failures.slice(0,3).join('; ') : '';
      const detail = [item.error || item.reason || '', coverage, failureDetails, item.source || '']
        .filter(Boolean).join(' · ') || 'No details returned';
      html += '<tr><td><strong>'+esc(name)+'</strong></td><td>'+statusTag(item.status)+'</td><td>'+esc(detail)+'</td></tr>';
    });
    html += '</tbody></table></div>';
    html += panelTitle('Indicator audit', 'Only the data status and source metadata are authoritative; sample fallback values are never represented as live.');
    html += '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Currency</th><th>Policy rate</th><th>CPI</th><th>Unemployment</th><th>GDP</th><th>10Y</th></tr></thead><tbody>';
    CODES.forEach(code => {
      html += '<tr><td><strong>'+code+'</strong></td>' +
        '<td>'+statusTag((metaFor(code,'policy_rate')||{}).status)+'</td>' +
        '<td>'+statusTag((metaFor(code,'cpi_yoy')||{}).status)+'</td>' +
        '<td>'+statusTag((metaFor(code,'unemployment')||{}).status)+'</td>' +
        '<td>'+statusTag((metaFor(code,'gdp_growth')||{}).status)+'</td>' +
        '<td>'+statusTag((metaFor(code,'yield_10y')||{}).status)+'</td></tr>';
    });
    html += '</tbody></table></div>';
    return html;
  }
  const RENDERERS = {
    dashboard:renderDashboard, inflation:renderInflation, labour:renderLabour,
    growth:renderGrowth, rates:renderRates, fx:renderFX, calendar:renderCalendar,
    news:renderNews, quality:renderQuality
  };
  function renderCurrentTab() {
    if (!el('maMain')) return;
    const descriptions = {
      dashboard:'Daily macro briefing, economy snapshot, regime monitor and intermarket context.',
      inflation:'Headline CPI/HICP, core CPI, PPI and US PCE with source-aware detail popups.',
      labour:'Full labour-market dashboard with country-specific units, frequencies and source dates.',
      growth:'GDP, manufacturing PMI and services PMI.',
      rates:'G10 policy-rate comparison, rate differentials, Treasury yields and central-bank notes.',
      fx:'Personal watchlist, market quotes, currency futures positioning and intermarket instruments.',
      calendar:'Actual, forecast and previous readings, converted from UTC to your selected timezone.',
      news:'Forex, macro and central-bank news with publication and event times separated.',
      quality:'Source coverage, latest refresh and indicator-level verification status.'
    };
    el('maTabDescription').textContent = descriptions[activeTab] || '';
    el('maMain').innerHTML = RENDERERS[activeTab]();
    bindTabControls();
  }
  function bindTabControls() {
    const impact = el('maImpactFilter');
    const currency = el('maCurrencyFilter');
    const apply = function() {
      document.querySelectorAll('#maCalendarTable tbody tr').forEach(row => {
        const okImpact = !impact || !impact.value || row.dataset.impact.toLowerCase() === impact.value.toLowerCase();
        const okCurrency = !currency || !currency.value || row.dataset.currency === currency.value;
        row.style.display = okImpact && okCurrency ? '' : 'none';
      });
    };
    if (impact) impact.addEventListener('change',apply);
    if (currency) currency.addEventListener('change',apply);
    const country = el('maCountrySelect');
    if (country) country.value = selectedCurrency;
    const yieldCountry = el('maYieldCountry');
    if (yieldCountry) yieldCountry.addEventListener('change', function () {
      selectedCurrency = yieldCountry.value;
      renderCurrentTab();
    });
  }
  function chartSvg(rows) {
    if (!rows || rows.length < 2) return '<div class="ma-empty">Historical series not yet populated. The chart will expand as dated source observations are stored; no synthetic history is generated.</div>';
    const values = rows.map(r => Number(r.value)).filter(Number.isFinite);
    if (values.length < 2) return '<div class="ma-empty">Not enough verified observations to draw a trend.</div>';
    const width=780,height=180,pad=18,min=Math.min.apply(null,values),max=Math.max.apply(null,values);
    const range=max-min || 1;
    const points=values.map((v,i) => {
      const x=pad+(i/(values.length-1))*(width-pad*2);
      const y=height-pad-((v-min)/range)*(height-pad*2);
      return x.toFixed(1)+','+y.toFixed(1);
    }).join(' ');
    return '<svg class="ma-chart" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Historical indicator chart">' +
      '<line x1="'+pad+'" y1="'+(height-pad)+'" x2="'+(width-pad)+'" y2="'+(height-pad)+'" stroke="currentColor" opacity=".25"/>' +
      '<polyline fill="none" stroke="#a78bfa" stroke-width="2.5" points="'+points+'"/>' +
      '<text x="'+pad+'" y="12" fill="currentColor" font-size="10">'+esc(fmt(max))+'</text>' +
      '<text x="'+pad+'" y="'+(height-2)+'" fill="currentColor" font-size="10">'+esc(fmt(min))+'</text></svg>';
  }
  function impactScenario(type, actual, forecast) {
    if (typeof actual !== 'number' || typeof forecast !== 'number') return {
      label:'Not enough release data', text:'A directional release assessment requires both actual and market forecast values.'
    };
    const diff=actual-forecast;
    if (Math.abs(diff)<0.000001) return {label:'In line / mixed',text:'The actual matched the forecast. Market reaction depends on positioning, revisions and the details of the release.'};
    const inverse=['unemployment','us_unemployment_cps','initial_claims','continuing_claims','layoffs'];
    const positive=(inverse.includes(type) ? diff<0 : diff>0);
    if (['cpi_yoy','pce_yoy','pce_mom','core_pce_yoy','core_pce_mom','core_inflation'].includes(type)) {
      return {label:positive?'Hawkish inflation surprise':'Dovish inflation surprise',
        text:positive?'A hotter print can lift expected policy rates and support the currency initially, but a supply-driven inflation shock can also hurt growth.':'A cooler print can reduce expected policy rates and weigh on the currency; a broad disinflation trend may also improve real incomes and growth.'};
    }
    return {label:positive?'Potential currency-positive surprise':'Potential currency-negative surprise',
      text:positive?'A stronger reading can improve the growth or policy-rate outlook relative to expectations.':'A weaker reading can lower expected rates or growth expectations relative to expectations.'};
  }
  function pairImpactRows(code, bias) {
    const pairs=PAIR_MAP[code] || [];
    if (!pairs.length) return '<p class="ma-note">No mapped major pairs for this currency.</p>';
    const currencyStronger = bias === 'positive';
    return '<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Pair</th><th>Conditional direction</th><th>Reason</th></tr></thead><tbody>' +
      pairs.map(pair=>{
        const parts=pair.split('/');
        const base=parts[0]===code;
        const quote=parts[1]===code;
        const up = base ? currencyStronger : quote ? !currencyStronger : null;
        return '<tr><td><strong>'+esc(pair)+'</strong></td><td>'+(up===null?'Mixed / indirect':up?'Potentially higher':'Potentially lower')+
          '</td><td>'+ (base?'Selected currency is the base currency.':'Selected currency is the quote currency.')+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }
  async function openIndicator(code,key,months) {
    selectedCurrency=code;
    const endpoint=API_BASE+'/api/indicator?type='+encodeURIComponent(key)+'&currency='+encodeURIComponent(code)+'&months='+encodeURIComponent(months||12);
    const response=await fetch(endpoint);
    if(!response.ok) throw new Error('Indicator API returned HTTP '+response.status);
    return response.json();
  }
  async function openMacroIndicator(code,key) {
    const modal=el('maModal');
    if (!modal) return;
    modal.classList.add('open');
    el('maModalTitle').textContent=code+' · '+(key.replace(/_/g,' '));
    el('maModalSubtitle').textContent='Loading verified observation, source and history…';
    el('maModalBody').innerHTML='<div class="ma-empty">Loading indicator information…</div>';
    modalState={code,key,months:12};
    try {
      cachedIndicator=await openIndicator(code,key,12);
      drawIndicatorModal();
    } catch(error) {
      el('maModalSubtitle').textContent='Detailed API analysis is unavailable.';
      const explain={
        cpi_yoy:'CPI tracks consumer prices. It may rise due to energy, food, rent, services demand, wage pass-through, supply constraints or currency weakness. It may fall as supply normalises, demand cools or earlier price increases leave the annual comparison.',
        pce_yoy:'PCE measures prices of goods and services consumed by or on behalf of households. Check headline and core, monthly momentum, revisions and spending composition.',
        unemployment:'Unemployment is the share of the labour force without a job and actively seeking one. Read it with participation, employment, hours, wages and revisions.'
      };
      el('maModalBody').innerHTML='<div class="ma-empty">'+esc(explain[key]||'A validated indicator API response is not available. Check the backend connection and Data Quality tab.')+
        '</div><p class="ma-note">'+esc(error.message)+'</p>';
    }
  }
  function drawIndicatorModal() {
    const d=cachedIndicator, s=modalState;
    if (!d || !s) return;
    const meta=d.metadata || {};
    const val=d.actual;
    const previous=d.previous && d.previous.value;
    const release=d.releaseComparison || null;
    const releaseActual=d.releaseActual==null?null:Number(d.releaseActual);
    const forecast=d.forecast==null?null:Number(d.forecast);
    const scenario=impactScenario(s.key, releaseActual, forecast);
    let rows=(d.history||[]).slice();
    const months=s.months===240?240:s.months;
    const historyTrend=rows.length>1 ? (rows[rows.length-1].value>rows[rows.length-2].value?'Above prior observation':'Below / equal to prior observation') : 'Not enough history yet';
    let html='<div class="ma-kpi-grid">' +
      kpi('Latest observation',val==null?'—':fmt(val)+(meta.unit==='%'?'%':''),meta.period||'No observation period')+
      kpi('Latest release actual',releaseActual==null?'—':fmt(releaseActual),release ? (release.event+' · '+release.date) : 'No matched published release')+
      kpi('Release forecast',forecast==null?'—':fmt(forecast),release ? 'Same release as the reported actual' : 'No matched release forecast')+
      kpi('Previous reading',release && release.previous!=null ? String(release.previous) : (previous==null?'—':fmt(previous)),release ? 'Previous value from the release calendar' : (d.previous && d.previous.period || 'No earlier observation'))+
      kpi('Source status',String(d.sourceStatus||'unverified').toUpperCase(),meta.frequency||'Frequency unavailable')+'</div>';
    html+='<div class="ma-explain-grid">' +
      '<section><h4>What is it?</h4><p>'+esc(d.what_is_this||'See the source definition below.')+'</p></section>' +
      '<section><h4>Why it can increase</h4><p>'+esc(d.why_increase||'See the official series notes.')+'</p></section>' +
      '<section><h4>Why it can decrease</h4><p>'+esc(d.why_decrease||'See the official series notes.')+'</p></section>' +
      '<section><h4>Economic and policy impact</h4><p>'+esc(d.typical_impact||'Market impact depends on the surprise and central-bank reaction function.')+'</p></section>' +
      '<section><h4>Forex interpretation</h4><p>'+esc(d.forex_note||'Compare the surprise with relative policy expectations and other macro indicators.')+'</p></section></div>';
    html+='<div class="ma-section-title">Latest release · actual vs forecast vs previous</div><div class="ma-callout"><strong>'+esc(scenario.label)+'</strong><p>'+esc(scenario.text)+'</p>' +
      (release ? '<p class="ma-note">Release: '+esc(release.event)+' · '+esc(release.date)+' · Previous: '+esc(release.previous==null?'—':release.previous)+' · Actual: '+esc(release.actual==null?'—':release.actual)+' · Forecast: '+esc(release.forecast==null?'—':release.forecast)+'</p>' :
      '<p class="ma-note">A calendar release with matching actual and forecast has not been received. No release surprise is calculated from unrelated periods.</p>') + '</div>';
    if (d.nextRelease) html+='<div class="ma-empty">Next scheduled release: <strong>'+esc(d.nextRelease.event)+'</strong> · '+esc(d.nextRelease.date)+' · Forecast '+esc(d.nextRelease.forecast==null?'—':d.nextRelease.forecast)+'.</div>';
    html+='<div class="ma-section-title">Historical trend · '+esc(historyTrend)+'</div>' +
      '<div class="ma-watch-controls">'+TIMEFRAMES.map(tf=>'<button class="ma-time-button'+(Number(tf[0])===s.months?' active':'')+
        '" onclick="changeMacroHistory('+tf[0]+')">'+tf[1]+'</button>').join('')+'</div>' +
      chartSvg(rows)+'<p class="ma-note">Showing '+rows.length+' verified observations. Available history: '+(d.historyAvailable||0)+
        '. When there are fewer points than the selected timeframe, the chart displays all retained points.</p>';
    html+='<div class="ma-section-title">Conditional forex pair impact</div>'+pairImpactRows(s.code,scenario.label.includes('Positive')||scenario.label.includes('Hawkish')?'positive':
      scenario.label.includes('Negative')||scenario.label.includes('Dovish')?'negative':'mixed');
    html+='<div class="ma-section-title">Historical market reaction after similar releases</div>' +
      '<p class="ma-note">When a past calendar release and provider intraday candles are available, this retrieves measured 1-hour and 24-hour moves for relevant pairs. It is an observed association, not proof that the release caused the move.</p>' +
      '<button class="ma-button" onclick="loadMacroEventReactions()">Load historical FX reactions</button>' +
      '<div id="maReactionOutput" class="ma-empty">Historical reaction data is loaded only when requested. It requires past calendar events and a Twelve Data plan with hourly history.</div>';
    html+='<div class="ma-source-line">'+statusTag(meta.status)+' '+sourceBlock(meta)+
      '<p class="ma-note">Retrieved: '+esc(meta.retrievedAt?new Date(meta.retrievedAt).toLocaleString():'Not recorded')+
      ' · The publication/reference period can be older than the retrieval time.</p></div>';
    if (d.usTreasury) html+='<p class="ma-note">US Treasury context is available in Rates & Yields.</p>';
    el('maModalTitle').textContent=(d.label||s.key.replace(/_/g,' '))+' · '+s.code;
    el('maModalSubtitle').textContent='Definition, drivers, market interpretation and source provenance';
    el('maModalBody').innerHTML=html;
  }
  async function loadMacroEventReactions() {
    if (!modalState) return;
    const target=el('maReactionOutput');
    if (target) target.innerHTML='Loading historical hourly FX candles…';
    try {
      const url=API_BASE+'/api/event-reactions?type='+encodeURIComponent(modalState.key)+'&currency='+encodeURIComponent(modalState.code);
      const response=await fetch(url);
      const result=await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.reason || result.error || ('HTTP '+response.status));
      if (!result.results || !result.results.length) {
        if (target) target.innerHTML='<div class="ma-empty">'+esc(result.note || 'No matched past event reactions are available.')+'</div>';
        return;
      }
      let html='<div class="ma-table-wrap"><table class="ma-table"><thead><tr><th>Release</th><th>Pair</th><th>1h move</th><th>24h move</th><th>Release</th></tr></thead><tbody>';
      result.results.forEach(item=>{
        html+='<tr><td>'+esc(item.event||'—')+'<small>'+esc(item.releaseDate||'')+'</small></td><td><strong>'+esc(item.symbol||'—')+'</strong></td>'+
          '<td>'+(item.error?'<span class="ma-muted">'+esc(item.error)+'</span>':esc(fmt(item.pips1h,1)+' pips · '+fmt(item.percent1h,2)+'%'))+'</td>'+
          '<td>'+(item.error?'<span class="ma-muted">—</span>':esc(fmt(item.pips24h,1)+' pips · '+fmt(item.percent24h,2)+'%'))+'</td>'+
          '<td>'+esc(item.releaseActual==null?'—':item.releaseActual)+' / '+esc(item.releaseForecast==null?'—':item.releaseForecast)+'</td></tr>';
      });
      html+='</tbody></table></div><p class="ma-note">'+esc(result.note||'')+' · '+esc(result.source||'')+'</p>';
      if(target) target.innerHTML=html;
    } catch(error) {
      if(target) target.innerHTML='<div class="ma-empty">'+esc(error.message)+' · Configure the required history feed and try again.</div>';
    }
  }
  function closeMacroModal() {
    if (el('maModal')) el('maModal').classList.remove('open');
  }
  async function changeMacroHistory(months) {
    if (!modalState) return;
    modalState.months=months;
    try {
      cachedIndicator=await openIndicator(modalState.code,modalState.key,months);
      drawIndicatorModal();
    } catch(error) {
      el('maModalBody').innerHTML='<div class="ma-empty">Could not load this history range: '+esc(error.message)+'</div>';
    }
  }
  function addWatchlistPair() {
    const select=el('maAddPair');
    if (!select) return;
    const symbol=select.value;
    if (symbol && !watchlist.includes(symbol) && watchlist.length<20) {
      watchlist.push(symbol); saveWatchlist(); renderCurrentTab();
    }
  }
  function removeWatchlistPair(symbol) {
    watchlist=watchlist.filter(s=>s!==symbol); saveWatchlist(); renderCurrentTab();
  }
  function updateHeader() {
    const health=data().liveDataHealth||{};
    const pill=el('maRefreshStatus');
    if (pill) {
      const text=feedStatusText();
      pill.textContent=text;
      pill.className='ma-live-pill '+String(health.status||'').toLowerCase();
    }
    const time=el('maRefreshTime');
    if (time) time.textContent=health.lastRun?'Refresh '+new Date(health.lastRun).toLocaleTimeString():'No verified refresh';
  }
  function renderApp() {
    if (!el('macroApp')) return;
    updateHeader();
    renderCurrentTab();
  }

  // Public handlers used by accessible buttons generated in this module.
  window.switchMacroTab=switchTab;
  window.openMacroIndicator=openMacroIndicator;
  window.closeMacroModal=closeMacroModal;
  window.changeMacroHistory=changeMacroHistory;
  window.loadMacroEventReactions=loadMacroEventReactions;
  window.addMacroWatchlistPair=addWatchlistPair;
  window.removeMacroWatchlistPair=removeWatchlistPair;

  shell();
  window.setInterval(function () {
    document.querySelectorAll('[data-countdown]').forEach(function (cell) {
      cell.textContent = countdownLabel(cell.getAttribute('data-countdown'));
    });
  }, 60000);
  const previousRender=window.renderAllTabs;
  if (typeof previousRender==='function') {
    window.renderAllTabs=function() {
      previousRender.apply(this,arguments);
      renderApp();
    };
  }
  window.addEventListener('keydown',function(event){if(event.key==='Escape')closeMacroModal();});
  renderApp();
})();