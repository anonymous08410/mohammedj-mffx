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
            ['real_yield_10y', '10Y real yield', function (d) { return d && d.realYields && d.realYields.rea_10y; }],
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
        ['BIS policy rates','OECD headline CPI','OECD unemployment','OECD real GDP','OECD 10Y government yields','Frankfurter FX reference rates','Twelve Data gold quote'].forEach(function (name) {
            const feed = feeds[name] || {};
            const feedStatus = feed.status || 'not received';
            const details = feed.error || (feed.countriesUpdated != null ? feed.countriesUpdated + ' / 10 countries returned dated observations' : (feed.source ? feed.source + (feed.period ? ' · ' + feed.period : '') : 'No successful response recorded'));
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
        const merged = JSON.parse(JSON.stringify(fallback || {}));
        live = live || {};
        merged.g10Data = merged.g10Data || {};
        const liveMeta = live.indicatorMeta || {};
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];

        function getAt(obj, path) {
            return path.split('.').reduce(function (value, key) {
                return value == null ? undefined : value[key];
            }, obj);
        }
        function setAt(obj, path, value) {
            const parts = path.split('.');
            let target = obj;
            for (let i = 0; i < parts.length - 1; i++) {
                target[parts[i]] = target[parts[i]] || {};
                target = target[parts[i]];
            }
            target[parts[parts.length - 1]] = value;
        }
        function verified(code, key) {
            return liveMeta[code] && liveMeta[code][key] &&
                String(liveMeta[code][key].status).toLowerCase() === 'live';
        }
        const mapping = {
            policy_rate: [['rate','rate']],
            cpi_yoy: [['macroData.cpi_yoy','macroData.cpi_yoy'],['inflation','inflation']],
            core_inflation: [['macroData.coreInflation','macroData.coreInflation']],
            ppi_yoy: [['macroData.ppi_yoy','macroData.ppi_yoy']],
            ppi_mom: [['macroData.ppi_mom','macroData.ppi_mom']],
            unemployment: [['macroData.unemployment','macroData.unemployment']],
            us_unemployment_cps: [['labour.usUnemploymentCps','labour.usUnemploymentCps']],
            us_participation_cps: [['labour.usParticipationCps','labour.usParticipationCps']],
            us_employment_population_ratio_cps: [['labour.cpsEmploymentPopulationRatio','labour.cpsEmploymentPopulationRatio']],
            gdp_growth: [['macroData.gdpGrowth','macroData.gdpGrowth']],
            wage_growth: [['macroData.wageGrowth','macroData.wageGrowth']],
            participation_rate: [['macroData.participationRate','macroData.participationRate'],['labour.participationRate','labour.participationRate']],
            employment_rate: [['labour.employmentRate','labour.employmentRate']],
            employment_change: [['labour.employmentChange','labour.employmentChange']],
            nonfarm_payroll_employment: [['labour.nonfarm_payroll_employment','labour.nonfarm_payroll_employment']],
            average_hourly_earnings: [['labour.average_hourly_earnings','labour.average_hourly_earnings'],['macroData.averageHourlyEarnings','macroData.averageHourlyEarnings']],
            average_weekly_hours: [['labour.average_weekly_hours','labour.average_weekly_hours']],
            job_openings: [['labour.jobOpenings','labour.jobOpenings']],
            hires: [['labour.hires','labour.hires']],
            quits: [['labour.quits','labour.quits']],
            layoffs: [['labour.layoffs','labour.layoffs']],
            initial_claims: [['labour.initialClaims','labour.initialClaims']],
            continuing_claims: [['labour.continuingClaims','labour.continuingClaims']],
            pce_yoy: [['macroData.pce_yoy','macroData.pce_yoy']],
            pce_mom: [['macroData.pce_mom','macroData.pce_mom']],
            core_pce_yoy: [['macroData.core_pce_yoy','macroData.core_pce_yoy']],
            core_pce_mom: [['macroData.core_pce_mom','macroData.core_pce_mom']],
            manufacturing_pmi: [['macroData.manufacturingPmi','macroData.manufacturingPmi']],
            services_pmi: [['macroData.servicesPmi','macroData.servicesPmi']],
            composite_pmi: [['macroData.compositePmi','macroData.compositePmi']],
            yield_2y: [['yieldCurve.2Y','yieldCurve.2Y']],
            yield_10y: [['yieldCurve.10Y','yieldCurve.10Y']],
            yield_30y: [['yieldCurve.30Y','yieldCurve.30Y']],
            real_yield_5y: [['realYields.rea_5y','realYields.rea_5y']],
            real_yield_10y: [['realYields.rea_10y','realYields.rea_10y']],
            breakeven_5y: [['realYields.tips_breakeven_5y','realYields.tips_breakeven_5y']],
            breakeven_10y: [['realYields.tips_breakeven_10y','realYields.tips_breakeven_10y']]
        };

        codes.forEach(function (code) {
            const source = live.g10Data && live.g10Data[code];
            if (!source) return;
            if (!merged.g10Data[code]) {
                merged.g10Data[code] = {
                    name: source.name || code, flag: source.flag || '',
                    rate: null, inflation: null, macroData: {}, labour: {},
                    yieldCurve: {}, realYields: {}
                };
            }
            const target = merged.g10Data[code];
            Object.keys(mapping).forEach(function (key) {
                if (!verified(code, key)) return;
                mapping[key].forEach(function (pair) {
                    const value = getAt(source, pair[0]);
                    if (typeof value === 'number' && Number.isFinite(value)) {
                        setAt(target, pair[1], value);
                    }
                });
            });
            target.name = source.name || target.name || code;
            target.flag = source.flag || target.flag || '';
        });

        merged.indicatorMeta = liveMeta;
        merged.liveFields = live.liveFields || {};
        merged.liveDataHealth = live.liveDataHealth || null;
        merged.extendedDataHealth = live.extendedDataHealth || null;
        merged.lastLiveUpdate = live.lastLiveUpdate || null;
        if (live.indicatorHistory) merged.indicatorHistory = live.indicatorHistory;
        if (live.fxRates) merged.fxRates = live.fxRates;
        if (live.centralBanks) merged.centralBanks = live.centralBanks;
        if (live.centralBankAnalysis) merged.centralBankAnalysis = live.centralBankAnalysis;
        if (live.centralBankAnalysisHealth) merged.centralBankAnalysisHealth = live.centralBankAnalysisHealth;

        const extFeeds = live.extendedDataHealth && live.extendedDataHealth.feeds || {};
        const feedReady = function (name) {
            const feed = extFeeds[name] || (live.liveDataHealth && live.liveDataHealth.feeds || {})[name];
            return !!feed && ['ok','healthy','partial'].includes(String(feed.status || '').toLowerCase());
        };
        if (live.usTreasury && feedReady('FRED US macro and Treasury')) merged.usTreasury = live.usTreasury;
        if (live.marketData && feedReady('Twelve Data market quotes')) merged.marketData = live.marketData;
        if (live.cotData && feedReady('CFTC COT positioning')) merged.cotData = live.cotData;
        if (live.legacyCotData && feedReady('CFTC COT positioning')) merged.legacyCotData = live.legacyCotData;
        if (live.calendarData && feedReady('FMP economic calendar')) {
            merged.calendarData = live.calendarData;
            merged.calendarMeta = live.calendarMeta || {};
        }
        if (live.newsData && feedReady('Finnhub forex news')) {
            merged.newsData = live.newsData;
            merged.newsMeta = live.newsMeta || {};
        }
        if (live.commodities && live.commodities.gold && typeof live.commodities.gold.price === 'number') {
            merged.topStats = merged.topStats || {};
            merged.topStats.gold = { value: live.commodities.gold.price };
        }
        return merged;
    }
    function metricIsLive(code, key) {
        const meta = allData.indicatorMeta && allData.indicatorMeta[code]
            ? allData.indicatorMeta[code][key] : null;
        return !!meta && meta.status === 'live';
    }

    function renderYields() {
        if (!allData.g10Data) return;
        let html = '<h3 style="margin-bottom:12px;">📉 Government bond yields</h3>';
        html += '<div class="data-integrity-banner">Yield-curve values are not yet connected to a validated live source. The stored 2Y, 10Y and spread values are shown as unavailable until source observations and dates are verified.</div><div class="grid">';
        Object.keys(allData.g10Data).forEach(function (code) {
            const country = allData.g10Data[code];
            const yc = country.yieldCurve || {};
            const y2 = metricIsLive(code, 'yield_2y') && typeof yc['2Y'] === 'number' ? fmt(yc['2Y'], '%') : '—';
            const y10 = metricIsLive(code, 'yield_10y') && typeof yc['10Y'] === 'number' ? fmt(yc['10Y'], '%') : '—';
            html += '<div class="card"><b>' + esc(code) + '</b>' +
                '<div class="data-row"><span>2Y</span><span class="data-value">' + y2 + '</span></div>' +
                '<div class="data-meta-line">' + metaLine(code, 'yield_2y') + '</div>' +
                '<div class="data-row"><span>10Y</span><span class="data-value">' + y10 + '</span></div>' +
                '<div class="data-meta-line">' + metaLine(code, 'yield_10y') + '</div></div>';
        });
        html += '</div>';
        document.getElementById('yields').innerHTML = html;
    }

    function renderPositioning() {
        if (!allData.g10Data) return;
        let html = '<h3 style="margin-bottom:12px;">📍 COT positioning</h3>';
        html += '<div class="data-integrity-banner">CFTC positioning data is not connected to a verified current feed. The seeded figures and historical examples are not live positioning data.</div><div class="grid">';
        ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'].forEach(function (code) {
            html += '<div class="card"><b>' + code + '</b><div class="data-row"><span>Large speculator net</span><span class="data-value">—</span></div>' +
                '<div class="data-meta-line">' + metaLine(code, 'cot') + '</div></div>';
        });
        html += '</div>';
        document.getElementById('positioning').innerHTML = html;
    }

    function renderSurprises() {
        let html = '<h3 style="margin-bottom:12px;">💥 Economic surprises</h3>';
        html += '<div class="data-integrity-banner">The preloaded surprise-index values are illustrative sample data. A dated, country-comparable economic-surprise source is not connected yet; no live surprise score is published here.</div><div class="grid">';
        ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'].forEach(function (code) {
            html += '<div class="card"><b>' + code + '</b><div class="card-value">—</div>' +
                '<div class="data-meta-line"><span class="data-status unverified">UNVERIFIED</span><small>No validated surprise-index feed.</small></div></div>';
        });
        html += '</div>';
        document.getElementById('surprise').innerHTML = html;
    }

    function getMacroScore(data) {
        const code = allData.g10Data
            ? Object.keys(allData.g10Data).find(function (key) { return allData.g10Data[key] === data; })
            : null;
        if (!code) return 'N/A';
        const required = ['policy_rate','cpi_yoy','unemployment','gdp_growth'];
        if (!required.every(function (key) { return metricIsLive(code, key); })) return 'N/A';
        let score = 5;
        if (data.macroData.gdpGrowth > 1) score += 1;
        if (data.macroData.unemployment < 4) score += 1;
        if (data.inflation < 3) score += 0.5;
        if (data.rate > 3.5) score += 0.5;
        return Math.min(10, score).toFixed(1);
    }

    function getScoreClass(score) {
        if (score === 'N/A' || !Number.isFinite(Number(score))) return 'score-3';
        if (score >= 8) return 'score-5';
        if (score >= 6.5) return 'score-4';
        if (score >= 4.5) return 'score-3';
        if (score >= 3) return 'score-2';
        return 'score-1';
    }

    function renderScoreCard() {
        if (!allData.g10Data) return;
        let html = '<h3 style="margin-bottom:12px;">⭐ Macro scorecard</h3>';
        html += '<div class="data-integrity-banner">A composite score is withheld until policy rate, headline CPI, unemployment and real GDP growth all have verified source observations. The score is a simple dashboard indicator, not a forecast or trading signal.</div><div class="scorecard">';
        Object.keys(allData.g10Data).forEach(function (code) {
            const country = allData.g10Data[code];
            const score = getMacroScore(country);
            const cpi = metricIsLive(code, 'cpi_yoy') ? fmt(country.inflation, '%') : '—';
            const growth = metricIsLive(code, 'gdp_growth') ? fmt(country.macroData.gdpGrowth, '%') : '—';
            html += '<div class="scorecard-item"><div class="scorecard-header">' + code + ' — ' + score +
                (score === 'N/A' ? '' : '/10') + '</div>' +
                '<div class="score-row"><span>Headline CPI</span><b>' + cpi + '</b></div>' +
                '<div class="data-meta-line">' + metaLine(code, 'cpi_yoy') + '</div>' +
                '<div class="score-row"><span>Real GDP YoY</span><b>' + growth + '</b></div>' +
                '<div class="data-meta-line">' + metaLine(code, 'gdp_growth') + '</div></div>';
        });
        html += '</div>';
        document.getElementById('score').innerHTML = html;
    }

    function safeCountryValue(code, key, getter, suffix) {
        const country = allData.g10Data && allData.g10Data[code];
        const value = country ? getter(country) : null;
        return (metricIsLive(code, key) && typeof value === 'number' && Number.isFinite(value)
            ? fmt(value, suffix || '') : '—') +
            '<div class="data-meta-line">' + metaLine(code, key) + '</div>';
    }

    function verifiedCountryCards() {
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
        let html = '';
        codes.forEach(function (code) {
            html += '<div class="card"><div style="font-weight:800;color:var(--accent-purple);margin-bottom:10px;">' + code + '</div>' +
                '<div class="data-row"><span>Policy rate</span><b>' + safeCountryValue(code, 'policy_rate', function (d) { return d.rate; }, '%') + '</b></div>' +
                '<div class="data-row"><span>Headline inflation</span><b>' + safeCountryValue(code, 'cpi_yoy', function (d) { return d.macroData && d.macroData.cpi_yoy; }, '%') + '</b></div>' +
                '<div class="data-row"><span>Real GDP growth YoY</span><b>' + safeCountryValue(code, 'gdp_growth', function (d) { return d.macroData && d.macroData.gdpGrowth; }, '%') + '</b></div>' +
                '<div class="data-row"><span>Unemployment</span><b>' + safeCountryValue(code, 'unemployment', function (d) { return d.macroData && d.macroData.unemployment; }, '%') + '</b></div>' +
                '<div class="data-row"><span>10Y nominal yield</span><b>' + safeCountryValue(code, 'yield_10y', function (d) { return d.yieldCurve && d.yieldCurve['10Y']; }, '%') + '</b></div></div>';
        });
        return html;
    }

    function renderDashboard() {
        let html = '<h3 style="margin-bottom:12px;">📊 G10 Macro Dashboard</h3>';
        html += '<div class="data-integrity-banner">This overview uses only dated, source-verified observations. Missing or delayed series display as —; source and observation dates appear below each value.</div>';
        html += '<div class="grid">' + verifiedCountryCards() + '</div>';
        const fx = allData.fxRates || {};
        html += '<div class="card" style="margin-top:15px;"><b>ECB reference FX snapshot</b><div class="data-meta-line">' +
            esc(fx.period ? 'Observation date: ' + fx.period : 'No dated FX reference rate received') + ' · Frankfurter / ECB reference rates</div></div>';
        document.getElementById('dashboard').innerHTML = html;
    }

    function renderOverview() {
        let html = '<h3 style="margin-bottom:12px;">🌍 G10 Overview</h3>';
        html += '<div class="data-integrity-banner">Policy rate, headline inflation, GDP and unemployment are shown only when dated source observations are available.</div>';
        html += '<div class="grid">' + verifiedCountryCards() + '</div>';
        document.getElementById('overview').innerHTML = html;
    }

    function renderInflation() {
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
        let html = '<h3 style="margin-bottom:12px;">📈 Inflation</h3>';
        html += '<div class="data-integrity-banner">Euro-area inflation uses HICP. Other economies use national headline CPI. Core CPI and PPI are not shown numerically until verified feeds are connected.</div><div class="grid">';
        codes.forEach(function (code) {
            html += '<div class="card"><b style="color:var(--accent-purple);">' + code + '</b>' +
                '<div class="data-row"><span>Headline CPI / HICP YoY</span><b>' +
                safeCountryValue(code, 'cpi_yoy', function (d) { return d.macroData && d.macroData.cpi_yoy; }, '%') + '</b></div>' +
                '<div class="data-row"><span>Core inflation</span><b>—</b></div><div class="data-meta-line">' + metaLine(code, 'core_inflation') + '</div>' +
                '<div class="data-row"><span>PPI YoY</span><b>—</b></div><div class="data-meta-line">' + metaLine(code, 'ppi_yoy') + '</div></div>';
        });
        html += '</div>';
        document.getElementById('inflation').innerHTML = html;
    }

    function renderLabour() {
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
        let html = '<h3 style="margin-bottom:12px;">👥 Labour market</h3>';
        html += '<div class="data-integrity-banner">Unemployment uses the OECD harmonised monthly series (15+, both sexes, seasonally adjusted). Wage growth and participation remain unverified.</div><div class="grid">';
        codes.forEach(function (code) {
            html += '<div class="card"><b style="color:var(--accent-purple);">' + code + '</b>' +
                '<div class="data-row"><span>Unemployment</span><b>' +
                safeCountryValue(code, 'unemployment', function (d) { return d.macroData && d.macroData.unemployment; }, '%') + '</b></div>' +
                '<div class="data-row"><span>Wage growth</span><b>—</b></div><div class="data-meta-line">' + metaLine(code, 'wage_growth') + '</div>' +
                '<div class="data-row"><span>Participation</span><b>—</b></div><div class="data-meta-line">' + metaLine(code, 'participation_rate') + '</div></div>';
        });
        html += '</div>';
        document.getElementById('labour').innerHTML = html;
    }

    function renderPMI() {
        const codes = ['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF','SEK','NOK'];
        let html = '<h3 style="margin-bottom:12px;">🏭 Purchasing Managers’ Index</h3>';
        html += '<div class="data-integrity-banner">Previously stored PMI values were illustrative static data. No numeric PMI is shown until a validated survey provider and release date are connected.</div><div class="grid">';
        codes.forEach(function (code) {
            html += '<div class="card"><b style="color:var(--accent-purple);">' + code + '</b>' +
                '<div class="data-row"><span>Manufacturing</span><b>—</b></div><div class="data-meta-line">' + metaLine(code, 'manufacturing_pmi') + '</div>' +
                '<div class="data-row"><span>Services</span><b>—</b></div><div class="data-meta-line">' + metaLine(code, 'services_pmi') + '</div>' +
                '<div class="data-row"><span>Composite</span><b>—</b></div></div>';
        });
        html += '</div>';
        document.getElementById('pmi').innerHTML = html;
    }

    function renderUnavailableSection(id, title, explanation) {
        const target = document.getElementById(id);
        if (!target) return;
        target.innerHTML = '<h3 style="margin-bottom:12px;">' + esc(title) + '</h3>' +
            '<div class="data-integrity-banner">' + esc(explanation) + '</div>' +
            '<div class="card"><span class="data-status unverified">UNVERIFIED</span> ' +
            'This section remains available, but its previous sample values are withheld until validated data and an observation timestamp are available.</div>';
    }

    function renderPairMatrix() {
        renderUnavailableSection('pairs', '💱 FX pair matrix', 'The stored sample pair quotes are not live market prices. A verified market-price feed is not connected; daily ECB reference rates are not intraday quotes.');
    }
    function renderRiskReward() {
        renderUnavailableSection('riskreward', '🎯 Risk / Reward setups', 'The previous entries, targets and stops were sample values, not current market setups. They are withheld so they cannot be mistaken for trade plans.');
    }
    function renderPairDeepDive() {
        renderUnavailableSection('pairDeepDive', '📊 Pair deep dive', 'The previous spot prices, biases and conviction scores were static examples. Current market prices and sourced macro inputs are required.');
    }
    function renderCurrencyStrength() {
        renderUnavailableSection('currencyStrength', '🏆 Currency strength', 'The previous rankings were hard-coded examples. A comparable FX return window and documented scoring method are not connected.');
    }
    function renderTradingOpportunities() {
        renderUnavailableSection('tradingOpportunities', '⚡ Trading opportunities', 'The previous BUY/SELL ideas, entries, targets and confidence labels were sample content, not live signals. They are withheld until price data and validated signal logic are connected.');
    }
    function renderCross() {
        renderUnavailableSection('cross', '🔄 Cross-currency analysis', 'Stored cross-market figures have not been verified against dated market observations. ECB reference FX rates are daily reference rates, not live intraday quotes.');
    }
    function renderJuice() {
        renderUnavailableSection('juice', '💜 Macro juice', 'This composite score has no documented auditable formula or validated inputs. Its sample score is withheld pending documented methodology and sources.');
    }
    function renderHistory() {
        renderUnavailableSection('history', '📊 CPI history', 'A historical CPI chart requires dated time-series observations per country. The previous values did not form a verified history and are withheld.');
    }

    function addIntegrityBanners() {
        const sections = document.querySelectorAll('.content');
        sections.forEach(function (section) {
            if (!section.innerHTML || section.id === 'dataQuality') return;
            if (section.querySelector('.data-integrity-banner')) return;
            const banner = document.createElement('div');
            banner.className = 'data-integrity-banner';
            banner.textContent = 'DATA QUALITY: Only figures marked LIVE in the Data Quality tab have a verified dated source. Other seeded values, yield/COT/PMI metrics, calendar/news samples, rankings and example trading setups are unverified or illustrative; do not treat them as live trading signals.';
            section.insertBefore(banner, section.firstChild);
        });
    }

    // Export the helpers for the existing single-page dashboard.
    window.renderDataQuality = renderDataQuality;
    window.indicatorMetaLine = metaLine;
    window.qualityValue = fmt;
    window.renderCentralBanks = renderCentralBanks;
    window.mergeLiveData = mergeLiveData;
    window.renderYields = renderYields;
    window.renderPositioning = renderPositioning;
    window.renderSurprises = renderSurprises;
    window.getMacroScore = getMacroScore;
    window.getScoreClass = getScoreClass;
    window.renderScoreCard = renderScoreCard;
    window.renderDashboard = renderDashboard;
    window.renderOverview = renderOverview;
    window.renderInflation = renderInflation;
    window.renderLabour = renderLabour;
    window.renderPMI = renderPMI;
    window.renderPairMatrix = renderPairMatrix;
    window.renderRiskReward = renderRiskReward;
    window.renderPairDeepDive = renderPairDeepDive;
    window.renderCurrencyStrength = renderCurrencyStrength;
    window.renderTradingOpportunities = renderTradingOpportunities;
    window.renderCross = renderCross;
    window.renderJuice = renderJuice;
    window.renderHistory = renderHistory;

    // The original renderer still handles all existing tabs. Keep all sections,
    // but make data provenance visible and withhold scores built on stale inputs.
    const existingRenderAllTabs = window.renderAllTabs;
    if (typeof existingRenderAllTabs === 'function') {
        window.renderAllTabs = function () {
            existingRenderAllTabs();
            addIntegrityBanners();
            renderDataQuality();
        };
    }
})();