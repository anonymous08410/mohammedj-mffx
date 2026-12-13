(function () {
    'use strict';

    function esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function fmt(value, suffix) {
        return typeof value === 'number' && Number.isFinite(value)
            ? value.toFixed(2) + (suffix || '') : '—';
    }

    function stateOf(meta) {
        return meta && meta.status ? String(meta.status).toLowerCase() : 'unverified';
    }

    function metaLine(currency, key) {
        const meta = allData.indicatorMeta && allData.indicatorMeta[currency]
            ? allData.indicatorMeta[currency][key] : null;
        if (!meta) return '<span class="data-status unverified">UNVERIFIED</span><small>No source observation received.</small>';
        const status = stateOf(meta);
        const label = status === 'live' ? 'LIVE' :
            status === 'stale' ? 'STALE' : status.toUpperCase();
        const period = meta.period ? 'Period ' + esc(meta.period) : 'No period';
        const source = meta.source || meta.reason || meta.lastError || 'Source not connected';
        const sourceLink = meta.sourceUrl && /^https?:\/\//i.test(meta.sourceUrl)
            ? ' · <a href="' + esc(meta.sourceUrl) + '" target="_blank" rel="noopener noreferrer">source</a>' : '';
        return '<span class="data-status ' + esc(status) + '">' + esc(label) + '</span>' +
            '<small>' + period + ' · ' + esc(source) + sourceLink + '</small>';
    }

    function renderDataQuality() {
        const health = allData.liveDataHealth || {};
        const status = String(health.status || 'unverified').toLowerCase();
        const feeds = health.feeds || {};
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
        const metrics = [
            ['policy_rate', 'Policy rate', function (d) { return d && d.rate; }],
            ['cpi_yoy', 'Headline CPI YoY', function (d) { return d && d.macroData && d.macroData.cpi_yoy; }],
            ['unemployment', 'Unemployment', function (d) { return d && d.macroData && d.macroData.unemployment; }],
            ['gdp_growth', 'Real GDP YoY', function (d) { return d && d.macroData && d.macroData.gdpGrowth; }],
            ['core_inflation', 'Core inflation', function (d) { return d && d.macroData && d.macroData.coreInflation; }],
            ['ppi_yoy', 'PPI YoY', function (d) { return d && d.macroData && d.macroData.ppi_yoy; }],
            ['wage_growth', 'Wage growth', function (d) { return d && d.macroData && d.macroData.wageGrowth; }],
            ['participation_rate', 'Participation rate', function (d) { return d && d.macroData && d.macroData.participationRate; }],
            ['manufacturing_pmi', 'Manufacturing PMI', function (d) { return d && d.macroData && d.macroData.manufacturingPmi; }],
            ['services_pmi', 'Services PMI', function (d) { return d && d.macroData && d.macroData.servicesPmi; }],
            ['yield_2y', '2Y government yield', function (d) { return d && d.yieldCurve && d.yieldCurve['2Y']; }],
            ['yield_10y', '10Y government yield', function (d) { return d && d.yieldCurve && d.yieldCurve['10Y']; }],
            ['cot', 'COT positioning', function (d) { return d && d.cot && d.cot.largeSpecNet; }]
        ];

        let html = '<h3 style="margin-bottom:8px;">🧪 Data quality & source coverage</h3>';
        html += '<div class="card" style="margin-bottom:15px;">';
        html += '<div style="font-size:15px;font-weight:800;margin-bottom:8px;">Refresh status: ' +
            '<span class="data-status ' + esc(status) + '">' + esc(status.toUpperCase()) + '</span></div>';
        html += '<div class="data-row"><span class="data-label">Last refresh attempt</span><span class="data-value">' +
            esc(health.lastRun ? new Date(health.lastRun).toLocaleString() : 'Not received') + '</span></div>';
        html += '<div class="data-row"><span class="data-label">Live indicators updated</span><span class="data-value">' +
            esc(health.updatedIndicators == null ? '—' : health.updatedIndicators) + '</span></div>';
        html += '<div class="data-row"><span class="data-label">Core feeds successful</span><span class="data-value">' +
            esc((health.coreFeedsOk == null ? 0 : health.coreFeedsOk) + ' / ' +
                (health.coreFeedsTotal == null ? 4 : health.coreFeedsTotal)) + '</span></div>';
        html += '<p style="font-size:10px;color:var(--text-muted);margin-top:8px;">LIVE means a dated observation was retrieved. STALE means the last verified observation was retained. UNVERIFIED means no verified automatic source is connected. A refresh attempt alone does not make a value live.</p>';
        if (health.failures && health.failures.length) {
            html += '<div style="margin-top:10px;color:var(--accent-down);font-size:11px;"><b>Feed errors</b><ul style="margin:6px 0 0 18px;">';
            health.failures.forEach(function (failure) { html += '<li>' + esc(failure) + '</li>'; });
            html += '</ul></div>';
        }
        html += '</div>';

        html += '<div class="card" style="margin-bottom:15px;"><b>Feed diagnostics</b>';
        html += '<div style="overflow-x:auto;margin-top:8px;"><table style="width:100%;border-collapse:collapse;font-size:11px;min-width:650px;">';
        html += '<thead><tr><th style="text-align:left;padding:8px;border-bottom:1px solid var(--border);">Feed</th><th style="text-align:left;padding:8px;border-bottom:1px solid var(--border);">Status</th><th style="text-align:left;padding:8px;border-bottom:1px solid var(--border);">Details</th></tr></thead><tbody>';
        ['BIS policy rates','OECD headline CPI','OECD unemployment','OECD real GDP','Frankfurter FX reference rates','Twelve Data gold quote'].forEach(function (name) {
            const feed = feeds[name] || {};
            const feedStatus = feed.status || 'not received';
            const details = feed.error || (feed.source ? feed.source + (feed.period ? ' · ' + feed.period : '') : 'No successful response recorded');
            html += '<tr><td style="padding:8px;border-bottom:1px solid var(--border);">' + esc(name) + '</td>' +
                '<td style="padding:8px;border-bottom:1px solid var(--border);"><span class="data-status ' + esc(feedStatus) + '">' + esc(feedStatus.toUpperCase()) + '</span></td>' +
                '<td style="padding:8px;border-bottom:1px solid var(--border);">' + esc(details) + '</td></tr>';
        });
        html += '</tbody></table></div></div>';

        html += '<div class="card" style="margin-bottom:15px;"><b>Ten-currency indicator audit</b>';
        html += '<div style="overflow-x:auto;margin-top:8px;"><table style="width:100%;border-collapse:collapse;font-size:10px;min-width:1050px;">';
        html += '<thead><tr><th style="text-align:left;padding:8px;border-bottom:1px solid var(--border);">Currency</th>';
        metrics.forEach(function (metric) {
            html += '<th style="text-align:left;padding:8px;border-bottom:1px solid var(--border);">' + esc(metric[1]) + '</th>';
        });
        html += '</tr></thead><tbody>';
        codes.forEach(function (code) {
            const country = allData.g10Data && allData.g10Data[code];
            html += '<tr><td style="padding:8px;border-bottom:1px solid var(--border);font-weight:800;">' + code + '</td>';
            metrics.forEach(function (metric) {
                const meta = allData.indicatorMeta && allData.indicatorMeta[code]
                    ? allData.indicatorMeta[code][metric[0]] : null;
                const value = metric[2](country);
                const display = typeof value === 'number' && Number.isFinite(value) ? fmt(value, '%') : '—';
                html += '<td style="padding:8px;border-bottom:1px solid var(--border);min-width:125px;">' +
                    '<div style="font-size:12px;font-weight:700;margin-bottom:4px;">' + display + '</div>' +
                    metaLine(code, metric[0]) + '</td>';
            });
            html += '</tr>';
        });
        html += '</tbody></table></div>';
        html += '<p style="font-size:10px;color:var(--text-muted);margin-top:10px;">Source attribution: Bank for International Settlements (BIS), Central bank policy rates; OECD Data Explorer for CPI, unemployment and quarterly real GDP; Frankfurter for ECB reference exchange rates. Core CPI, PPI, wages, PMI, sovereign yields and COT remain explicitly unverified until connected to a validated provider.</p></div>';
        document.getElementById('dataQuality').innerHTML = html;
    }

    function renderCentralBanks() {
        const names = {
            USD: 'Federal Reserve', EUR: 'European Central Bank', GBP: 'Bank of England',
            JPY: 'Bank of Japan', CAD: 'Bank of Canada', AUD: 'Reserve Bank of Australia',
            NZD: 'Reserve Bank of New Zealand', CHF: 'Swiss National Bank',
            SEK: 'Sveriges Riksbank', NOK: 'Norges Bank'
        };
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
        let html = '<h3 style="margin-bottom:8px;">🏦 Central-bank policy rates</h3>';
        html += '<p style="font-size:11px;color:var(--text-secondary);margin-bottom:15px;">Rates are sourced from the BIS central-bank policy-rate dataset. It reports the main policy instrument selected with the central bank; target corridors are generally represented by their midpoint. Bias, quotes and next meeting dates are intentionally omitted until backed by dated sources.</p><div class="grid">';
        codes.forEach(function (code) {
            const country = allData.g10Data && allData.g10Data[code];
            const meta = allData.indicatorMeta && allData.indicatorMeta[code]
                ? allData.indicatorMeta[code].policy_rate : null;
            const live = meta && meta.status === 'live';
            const amount = live && country && typeof country.rate === 'number'
                ? country.rate.toFixed(2) + '%' : 'Not verified';
            html += '<div class="card"><div style="font-size:13px;font-weight:700;color:var(--accent-purple);margin-bottom:8px;">' +
                names[code] + ' (' + code + ')</div><div style="font-size:22px;font-weight:800;margin-bottom:8px;">' +
                amount + '</div><div class="data-meta-line">' + metaLine(code, 'policy_rate') + '</div>';
            if (meta && meta.definition) html += '<div class="data-meta-line">' + esc(meta.definition) + '</div>';
            html += '</div>';
        });
        html += '</div>';
        document.getElementById('centralBanks').innerHTML = html;
    }

    function blankNumericTemplate(value) {
        if (typeof value === 'number') return null;
        if (Array.isArray(value)) return value.map(blankNumericTemplate);
        if (value && typeof value === 'object') {
            const copy = {};
            Object.keys(value).forEach(function (key) {
                copy[key] = blankNumericTemplate(value[key]);
            });
            return copy;
        }
        return null;
    }

    function mergeLiveData(fallback, live) {
        const merged = JSON.parse(JSON.stringify(fallback));
        merged.g10Data = merged.g10Data || {};
        if (live.g10Data) {
            Object.keys(live.g10Data).forEach(function (code) {
                const liveCountry = live.g10Data[code];
                if (!merged.g10Data[code]) {
                    const blank = blankNumericTemplate(merged.g10Data.CHF || {});
                    blank.name = liveCountry.name || code;
                    blank.flag = liveCountry.flag || '';
                    blank.rate = null;
                    blank.inflation = null;
                    blank.macroData = blank.macroData || {};
                    merged.g10Data[code] = blank;
                }
                const target = merged.g10Data[code];
                if (typeof liveCountry.rate === 'number') target.rate = liveCountry.rate;
                if (typeof liveCountry.inflation === 'number') target.inflation = liveCountry.inflation;
                if (liveCountry.macroData) {
                    target.macroData = target.macroData || {};
                    ['cpi_yoy','unemployment','gdpGrowth'].forEach(function (key) {
                        if (typeof liveCountry.macroData[key] === 'number') target.macroData[key] = liveCountry.macroData[key];
                    });
                }
            });
        }
        if (live.commodities && live.commodities.gold && typeof live.commodities.gold.price === 'number') {
            merged.topStats.gold = { value: live.commodities.gold.price };
        }
        merged.indicatorMeta = live.indicatorMeta || {};
        merged.liveFields = live.liveFields || {};
        merged.liveDataHealth = live.liveDataHealth || null;
        merged.lastLiveUpdate = live.lastLiveUpdate || null;
        if (live.fxRates) merged.fxRates = live.fxRates;
        if (live.centralBanks) merged.centralBanks = live.centralBanks;
        if (live.centralBankAnalysis) merged.centralBankAnalysis = live.centralBankAnalysis;
        return merged;
    }

    // Export the helpers for the existing single-page dashboard.
    window.renderDataQuality = renderDataQuality;
    window.indicatorMetaLine = metaLine;
    window.qualityValue = fmt;
    window.renderCentralBanks = renderCentralBanks;
    window.mergeLiveData = mergeLiveData;

    // The original renderer still handles all existing tabs. Add the audit tab
    // without changing or removing any original renderers.
    const existingRenderAllTabs = window.renderAllTabs;
    if (typeof existingRenderAllTabs === 'function') {
        window.renderAllTabs = function () {
            existingRenderAllTabs();
            renderDataQuality();
        };
    }
})();