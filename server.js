const http = require('http');
const PORT = process.env.PORT || 5000;

const data = {
  // TOP STATS
  topStats: {
    dot: { value: 53.6, change: 0.3, direction: 'up' },
    institutions: { value: 53.6, change: -2.1, direction: 'down' },
    retail: { value: 46.8, change: 1.2, direction: 'up' },
    oil: { value: 95.50, change: -2.92, direction: 'down' },
    gold: { value: 1945.27, change: -0.83, direction: 'down' },
    silver: { value: 24.98, change: -1.16, direction: 'down' },
    dxy: { value: 104.3, change: 0.4, direction: 'up' },
    vix: { value: 18.5, change: 1.2, direction: 'up' },
    usHY: { value: 425, change: 15, direction: 'up' }
  },

  // COMPREHENSIVE G10 DATA
  g10Data: {
    USD: {
      name: 'United States',
      flag: '🇺🇸',
      rate: 3.75,
      inflation: 4.2,
      rateExpectation: { prev: 3.75, next6m: 3.50, next12m: 3.25, nextMeeting: '2026-09-16' },
      
      // MACRO DATA
      macroData: {
        unemployment: 3.9,
        wageGrowth: 4.0,
        ppi_yoy: 3.1,
        ppi_mom: 0.2,
        nfp: 206000,
        manufacturingPmi: 51.2,
        servicesPmi: 54.3,
        compositePmi: 53.8,
        retailSales: -0.4,
        industrialProduction: 1.2,
        gdpGrowth: 0.8,
        cpi_yoy: 4.2,
        cpi_mom: 0.3,
        cpi_3m: 3.8,
        coreInflation: 2.9,
        participationRate: 63.1
      },

      // REAL YIELDS & BONDS
      realYields: {
        rea_10y: 1.85,
        nom_10y: 4.25,
        tips_breakeven: 2.40,
        rea_2y: 2.15,
        rea_5y: 1.95,
        termPremium: 0.45,
        basisPoints_2s10s: 210
      },

      // YIELD CURVE
      yieldCurve: {
        '2Y': 4.10,
        '5Y': 4.05,
        '10Y': 4.25,
        '30Y': 4.35,
        spread_2s10s: 15
      },

      // COT POSITIONING (Commitments of Traders - DXY Futures)
      cot: {
        commercialNet: -85000,
        largeSpecNet: 125000,
        smallSpecNet: -40000,
        totalOpenInterest: 500000,
        commercialPercent: -17,
        largeSpecPercent: 25
      },

      // CREDIT SPREADS
      creditSpreads: {
        ig_oas: 95,
        hy_oas: 425,
        tt_oas: 175
      },

      // CAPITAL FLOWS
      capitalFlows: {
        fdi_3m: 45000,
        portfolio_inflow_week: 12000,
        equityFlow: 8500,
        bondFlow: 3500,
        netFlow: 11500
      },

      // MONETARY CONDITIONS
      monetaryConditions: {
        index: 75,
        rating: 'Tight',
        rateGap: 0.75,
        creditGrowth: 2.8,
        m2_growth: 3.2
      },

      // RISK SENTIMENT
      riskSentiment: {
        equity_implied_vol: 18.5,
        riskReversal_1m: 1.2,
        put_call_ratio: 1.15,
        safehaven_demand: 'Moderate',
        riskSentiment: 'Neutral'
      },

      // ECONOMIC SURPRISES
      surprises: {
        cisiEconomicSurpriseIndex: 35,
        nfpSurprise: 11000,
        cpiSurprise: -0.1,
        pmiSurprise: 2.3,
        surveyBeatPercent: 62
      },

      leadingIndicators: {
        ppi: { value: 3.1, change: -0.1, direction: 'down' },
        economicSentiment: { value: 93.5, change: 2.1, direction: 'up' },
        retailSales: { value: -0.4, change: 0.2, direction: 'down' },
        labourMarketIndex: { value: 65.3, change: -1.2, direction: 'down' }
      },

      themes: [
        { name: 'INFLATION', value: 4.2, sentiment: 'falling' },
        { name: 'GROWTH', value: 0.8, sentiment: 'stable' },
        { name: 'LABOUR', value: 3.9, sentiment: 'stable' },
        { name: 'POLICY', value: '3.75%', sentiment: 'unknown' }
      ],

      recentReleases: [
        { event: 'Unemployment Rate', value: '3.9%', prev: '4.0%', impact: 'BEAT', time: '1h ago', surprise: 10 },
        { event: 'Non Farm Payrolls', value: '206K', prev: '195K', impact: 'BEAT', time: '1h ago', surprise: 11 },
        { event: 'Average Hourly Earnings YoY', value: '4.0%', prev: '3.8%', impact: 'BEAT', time: '1h ago', surprise: 200 }
      ]
    },

    EUR: {
      name: 'Eurozone',
      flag: '🇪🇺',
      rate: 2.25,
      inflation: 3.2,
      rateExpectation: { prev: 2.25, next6m: 2.00, next12m: 1.75, nextMeeting: '2026-10-06' },
      
      macroData: {
        unemployment: 6.2,
        wageGrowth: 3.2,
        ppi_yoy: 2.8,
        ppi_mom: 0.0,
        manufacturingPmi: 48.5,
        servicesPmi: 52.1,
        compositePmi: 50.3,
        retailSales: -0.8,
        industrialProduction: -0.5,
        gdpGrowth: 0.1,
        cpi_yoy: 3.2,
        cpi_mom: 0.1,
        cpi_3m: 2.9,
        coreInflation: 2.5,
        participationRate: 65.2
      },

      realYields: {
        rea_10y: 0.65,
        nom_10y: 2.25,
        tips_breakeven: 1.60,
        rea_2y: 1.15,
        rea_5y: 0.85,
        termPremium: 0.30,
        basisPoints_2s10s: 110
      },

      yieldCurve: {
        '2Y': 2.05,
        '5Y': 2.10,
        '10Y': 2.25,
        '30Y': 2.50,
        spread_2s10s: 20
      },

      cot: {
        commercialNet: 125000,
        largeSpecNet: -95000,
        smallSpecNet: -30000,
        totalOpenInterest: 450000,
        commercialPercent: 28,
        largeSpecPercent: -21
      },

      creditSpreads: {
        ig_oas: 110,
        hy_oas: 520,
        tt_oas: 200
      },

      capitalFlows: {
        fdi_3m: 28000,
        portfolio_inflow_week: -5000,
        equityFlow: -3000,
        bondFlow: -2000,
        netFlow: -5000
      },

      monetaryConditions: {
        index: 55,
        rating: 'Neutral',
        rateGap: -0.25,
        creditGrowth: 1.8,
        m2_growth: 1.2
      },

      riskSentiment: {
        equity_implied_vol: 22.1,
        riskReversal_1m: -2.1,
        put_call_ratio: 1.35,
        safehaven_demand: 'Moderate',
        riskSentiment: 'Risk-off'
      },

      surprises: {
        cisiEconomicSurpriseIndex: -15,
        nfpSurprise: -8000,
        cpiSurprise: -0.2,
        pmiSurprise: -1.5,
        surveyBeatPercent: 42
      },

      leadingIndicators: {
        ppi: { value: 2.8, change: 0.1, direction: 'up' },
        economicSentiment: { value: 88.2, change: -1.5, direction: 'down' },
        retailSales: { value: -0.8, change: -0.2, direction: 'down' },
        labourMarketIndex: { value: 62.1, change: 0.5, direction: 'up' }
      },

      themes: [
        { name: 'INFLATION', value: 3.2, sentiment: 'falling' },
        { name: 'GROWTH', value: 0.1, sentiment: 'falling' },
        { name: 'LABOUR', value: 6.2, sentiment: 'rising' },
        { name: 'POLICY', value: 'Cut - Maybe', sentiment: 'cutting' }
      ],

      recentReleases: [
        { event: 'CPI Release', value: '3.2%', prev: '3.4%', impact: 'BEAT', time: '2h ago', surprise: -20 },
        { event: 'Manufacturing PMI', value: '48.5', prev: '49.2', impact: 'MISS', time: '3h ago', surprise: -70 },
        { event: 'Unemployment Rate', value: '6.2%', prev: '6.5%', impact: 'BEAT', time: '1d ago', surprise: 30 }
      ]
    },

    GBP: {
      name: 'United Kingdom',
      flag: '🇬🇧',
      rate: 3.75,
      inflation: 3.8,
      rateExpectation: { prev: 3.75, next6m: 3.50, next12m: 3.25, nextMeeting: '2026-08-20' },
      
      macroData: {
        unemployment: 4.1,
        wageGrowth: 5.2,
        ppi_yoy: 2.1,
        ppi_mom: -0.1,
        manufacturingPmi: 49.3,
        servicesPmi: 53.5,
        compositePmi: 51.4,
        retailSales: 1.3,
        industrialProduction: 0.8,
        gdpGrowth: 0.5,
        cpi_yoy: 3.8,
        cpi_mom: 0.2,
        cpi_3m: 3.5,
        coreInflation: 3.2,
        participationRate: 64.8
      },

      realYields: {
        rea_10y: 1.35,
        nom_10y: 3.75,
        tips_breakeven: 2.40,
        rea_2y: 1.65,
        rea_5y: 1.45,
        termPremium: 0.35,
        basisPoints_2s10s: 110
      },

      yieldCurve: {
        '2Y': 3.75,
        '5Y': 3.70,
        '10Y': 3.75,
        '30Y': 3.95,
        spread_2s10s: 0
      },

      cot: {
        commercialNet: -45000,
        largeSpecNet: 65000,
        smallSpecNet: -20000,
        totalOpenInterest: 380000,
        commercialPercent: -12,
        largeSpecPercent: 17
      },

      creditSpreads: {
        ig_oas: 105,
        hy_oas: 480,
        tt_oas: 185
      },

      capitalFlows: {
        fdi_3m: 18000,
        portfolio_inflow_week: 6000,
        equityFlow: 3500,
        bondFlow: 2500,
        netFlow: 6000
      },

      monetaryConditions: {
        index: 70,
        rating: 'Tight',
        rateGap: 0.50,
        creditGrowth: 2.2,
        m2_growth: 2.8
      },

      riskSentiment: {
        equity_implied_vol: 20.3,
        riskReversal_1m: 0.8,
        put_call_ratio: 1.12,
        safehaven_demand: 'Low',
        riskSentiment: 'Neutral'
      },

      surprises: {
        cisiEconomicSurpriseIndex: 22,
        nfpSurprise: 5000,
        cpiSurprise: 0.1,
        pmiSurprise: 1.2,
        surveyBeatPercent: 58
      },

      leadingIndicators: {
        ppi: { value: 2.1, change: -0.1, direction: 'down' },
        economicSentiment: { value: 85.4, change: 1.2, direction: 'up' },
        retailSales: { value: 1.3, change: 0.4, direction: 'up' },
        labourMarketIndex: { value: 68.5, change: -0.8, direction: 'down' }
      },

      themes: [
        { name: 'INFLATION', value: 3.8, sentiment: 'stable' },
        { name: 'GROWTH', value: 0.5, sentiment: 'stable' },
        { name: 'LABOUR', value: 5.2, sentiment: 'rising' },
        { name: 'POLICY', value: 'Hold', sentiment: 'unknown' }
      ],

      recentReleases: [
        { event: 'Unemployment Rate', value: '4.1%', prev: '4.2%', impact: 'BEAT', time: '5h ago', surprise: 10 },
        { event: 'Average Earnings Growth', value: '5.2%', prev: '5.0%', impact: 'BEAT', time: '5h ago', surprise: 200 },
        { event: 'Retail Sales', value: '1.3%', prev: '0.9%', impact: 'BEAT', time: '1d ago', surprise: 40 }
      ]
    },

    JPY: {
      name: 'Japan',
      flag: '🇯🇵',
      rate: 1.00,
      inflation: 1.9,
      rateExpectation: { prev: 1.00, next6m: 1.25, next12m: 1.50, nextMeeting: '2026-07-27' },
      
      macroData: {
        unemployment: 2.5,
        wageGrowth: 2.1,
        ppi_yoy: 1.5,
        ppi_mom: 0.1,
        manufacturingPmi: 50.8,
        servicesPmi: 51.2,
        compositePmi: 51.0,
        retailSales: 0.2,
        industrialProduction: -0.8,
        gdpGrowth: 0.0,
        cpi_yoy: 1.9,
        cpi_mom: 0.1,
        cpi_3m: 1.6,
        coreInflation: 1.5,
        participationRate: 62.5
      },

      realYields: {
        rea_10y: 1.15,
        nom_10y: 1.85,
        tips_breakeven: 0.70,
        rea_2y: 0.65,
        rea_5y: 0.90,
        termPremium: 0.50,
        basisPoints_2s10s: 120
      },

      yieldCurve: {
        '2Y': 0.95,
        '5Y': 1.20,
        '10Y': 1.85,
        '30Y': 2.15,
        spread_2s10s: 90
      },

      cot: {
        commercialNet: 185000,
        largeSpecNet: -125000,
        smallSpecNet: -60000,
        totalOpenInterest: 520000,
        commercialPercent: 35,
        largeSpecPercent: -24
      },

      creditSpreads: {
        ig_oas: 85,
        hy_oas: 380,
        tt_oas: 155
      },

      capitalFlows: {
        fdi_3m: 12000,
        portfolio_inflow_week: -8000,
        equityFlow: -5000,
        bondFlow: -3000,
        netFlow: -8000
      },

      monetaryConditions: {
        index: 35,
        rating: 'Very Loose',
        rateGap: -2.75,
        creditGrowth: 0.8,
        m2_growth: 2.1
      },

      riskSentiment: {
        equity_implied_vol: 19.2,
        riskReversal_1m: -3.5,
        put_call_ratio: 1.45,
        safehaven_demand: 'High',
        riskSentiment: 'Risk-off'
      },

      surprises: {
        cisiEconomicSurpriseIndex: -25,
        nfpSurprise: -12000,
        cpiSurprise: -0.3,
        pmiSurprise: 0.5,
        surveyBeatPercent: 40
      },

      leadingIndicators: {
        ppi: { value: 1.5, change: 0.1, direction: 'up' },
        economicSentiment: { value: 79.3, change: -2.3, direction: 'down' },
        retailSales: { value: 0.2, change: -0.1, direction: 'down' },
        labourMarketIndex: { value: 55.2, change: 1.5, direction: 'up' }
      },

      themes: [
        { name: 'INFLATION', value: 1.9, sentiment: 'stable' },
        { name: 'GROWTH', value: 0.0, sentiment: 'falling' },
        { name: 'LABOUR', value: 2.5, sentiment: 'stable' },
        { name: 'POLICY', value: '+25bps', sentiment: 'hiking' }
      ],

      recentReleases: [
        { event: 'CPI Release', value: '1.9%', prev: '2.0%', impact: 'MISS', time: '2d ago', surprise: -10 },
        { event: 'Industrial Production', value: '-0.8%', prev: '0.5%', impact: 'MISS', time: '3d ago', surprise: -130 },
        { event: 'Unemployment Rate', value: '2.5%', prev: '2.6%', impact: 'BEAT', time: '4d ago', surprise: 10 }
      ]
    },

    CAD: {
      name: 'Canada',
      flag: '🇨🇦',
      rate: 4.50,
      inflation: 2.7,
      rateExpectation: { prev: 4.50, next6m: 4.00, next12m: 3.50, nextMeeting: '2026-09-16' },
      
      macroData: {
        unemployment: 6.0,
        wageGrowth: 3.8,
        ppi_yoy: 2.4,
        ppi_mom: 0.0,
        manufacturingPmi: 47.3,
        servicesPmi: 50.8,
        compositePmi: 49.0,
        retailSales: -1.2,
        industrialProduction: -0.6,
        gdpGrowth: 0.1,
        cpi_yoy: 2.7,
        cpi_mom: 0.2,
        cpi_3m: 2.4,
        coreInflation: 2.2,
        participationRate: 61.8
      },

      realYields: {
        rea_10y: 1.55,
        nom_10y: 3.45,
        tips_breakeven: 1.90,
        rea_2y: 1.85,
        rea_5y: 1.65,
        termPremium: 0.25,
        basisPoints_2s10s: 160
      },

      yieldCurve: {
        '2Y': 3.65,
        '5Y': 3.50,
        '10Y': 3.45,
        '30Y': 3.80,
        spread_2s10s: -20
      },

      cot: {
        commercialNet: -65000,
        largeSpecNet: 85000,
        smallSpecNet: -20000,
        totalOpenInterest: 420000,
        commercialPercent: -15,
        largeSpecPercent: 20
      },

      creditSpreads: {
        ig_oas: 115,
        hy_oas: 510,
        tt_oas: 210
      },

      capitalFlows: {
        fdi_3m: 22000,
        portfolio_inflow_week: -3000,
        equityFlow: -2000,
        bondFlow: -1000,
        netFlow: -3000
      },

      monetaryConditions: {
        index: 72,
        rating: 'Tight',
        rateGap: 0.75,
        creditGrowth: 1.9,
        m2_growth: 1.8
      },

      riskSentiment: {
        equity_implied_vol: 21.5,
        riskReversal_1m: -1.8,
        put_call_ratio: 1.28,
        safehaven_demand: 'Moderate',
        riskSentiment: 'Neutral'
      },

      surprises: {
        cisiEconomicSurpriseIndex: -8,
        nfpSurprise: -15000,
        cpiSurprise: -0.05,
        pmiSurprise: -2.0,
        surveyBeatPercent: 45
      },

      leadingIndicators: {
        ppi: { value: 2.4, change: 0.0, direction: 'stable' },
        economicSentiment: { value: 82.1, change: 0.8, direction: 'up' },
        retailSales: { value: -1.2, change: -0.3, direction: 'down' },
        labourMarketIndex: { value: 59.5, change: -1.8, direction: 'down' }
      },

      themes: [
        { name: 'INFLATION', value: 2.7, sentiment: 'falling' },
        { name: 'GROWTH', value: 0.1, sentiment: 'falling' },
        { name: 'LABOUR', value: 6.0, sentiment: 'falling' },
        { name: 'POLICY', value: 'Cut - Hard', sentiment: 'cutting' }
      ],

      recentReleases: [
        { event: 'Unemployment Rate', value: '6.0%', prev: '5.9%', impact: 'MISS', time: '3h ago', surprise: 10 },
        { event: 'Employment Change', value: '-40K', prev: '+85K', impact: 'MISS', time: '3h ago', surprise: -125000 },
        { event: 'Retail Sales', value: '-1.2%', prev: '-0.8%', impact: 'MISS', time: '1d ago', surprise: -40 }
      ]
    },

    AUD: {
      name: 'Australia',
      flag: '🇦🇺',
      rate: 3.60,
      inflation: 3.5,
      rateExpectation: { prev: 3.60, next6m: 3.60, next12m: 3.35, nextMeeting: '2026-08-04' },
      
      macroData: {
        unemployment: 3.8,
        wageGrowth: 4.2,
        ppi_yoy: 2.8,
        ppi_mom: 0.1,
        manufacturingPmi: 49.8,
        servicesPmi: 52.5,
        compositePmi: 51.1,
        retailSales: 0.8,
        industrialProduction: 0.3,
        gdpGrowth: 0.2,
        cpi_yoy: 3.5,
        cpi_mom: 0.1,
        cpi_3m: 3.2,
        coreInflation: 2.9,
        participationRate: 66.2
      },

      realYields: {
        rea_10y: 0.95,
        nom_10y: 3.60,
        tips_breakeven: 2.65,
        rea_2y: 1.25,
        rea_5y: 1.05,
        termPremium: 0.40,
        basisPoints_2s10s: 135
      },

      yieldCurve: {
        '2Y': 3.55,
        '5Y': 3.60,
        '10Y': 3.60,
        '30Y': 3.85,
        spread_2s10s: 5
      },

      cot: {
        commercialNet: 55000,
        largeSpecNet: -75000,
        smallSpecNet: 20000,
        totalOpenInterest: 380000,
        commercialPercent: 14,
        largeSpecPercent: -20
      },

      creditSpreads: {
        ig_oas: 100,
        hy_oas: 450,
        tt_oas: 175
      },

      capitalFlows: {
        fdi_3m: 35000,
        portfolio_inflow_week: 9000,
        equityFlow: 5500,
        bondFlow: 3500,
        netFlow: 9000
      },

      monetaryConditions: {
        index: 65,
        rating: 'Neutral',
        rateGap: 0.25,
        creditGrowth: 3.1,
        m2_growth: 3.8
      },

      riskSentiment: {
        equity_implied_vol: 19.8,
        riskReversal_1m: 1.5,
        put_call_ratio: 1.08,
        safehaven_demand: 'Low',
        riskSentiment: 'Risk-on'
      },

      surprises: {
        cisiEconomicSurpriseIndex: 28,
        nfpSurprise: 8000,
        cpiSurprise: 0.05,
        pmiSurprise: 0.8,
        surveyBeatPercent: 56
      },

      leadingIndicators: {
        ppi: { value: 2.8, change: 0.1, direction: 'up' },
        economicSentiment: { value: 84.2, change: 1.5, direction: 'up' },
        retailSales: { value: 0.8, change: 0.2, direction: 'up' },
        labourMarketIndex: { value: 66.3, change: 0.3, direction: 'up' }
      },

      themes: [
        { name: 'INFLATION', value: 3.5, sentiment: 'falling' },
        { name: 'GROWTH', value: 0.2, sentiment: 'rising' },
        { name: 'LABOUR', value: 4.2, sentiment: 'rising' },
        { name: 'POLICY', value: 'Hold', sentiment: 'unknown' }
      ],

      recentReleases: [
        { event: 'Unemployment Rate', value: '3.8%', prev: '3.9%', impact: 'BEAT', time: '6h ago', surprise: 10 },
        { event: 'Wage Growth', value: '4.2%', prev: '4.0%', impact: 'BEAT', time: '1d ago', surprise: 200 },
        { event: 'Retail Sales', value: '0.8%', prev: '0.5%', impact: 'BEAT', time: '2d ago', surprise: 30 }
      ]
    },

    NZD: {
      name: 'New Zealand',
      flag: '🇳🇿',
      rate: 4.25,
      inflation: 3.1,
      rateExpectation: { prev: 4.25, next6m: 3.75, next12m: 3.25, nextMeeting: '2026-08-12' },
      
      macroData: {
        unemployment: 3.6,
        wageGrowth: 3.5,
        ppi_yoy: 2.3,
        ppi_mom: -0.1,
        manufacturingPmi: 50.5,
        servicesPmi: 51.8,
        compositePmi: 51.1,
        retailSales: -0.3,
        industrialProduction: -0.2,
        gdpGrowth: 0.1,
        cpi_yoy: 3.1,
        cpi_mom: 0.0,
        cpi_3m: 2.8,
        coreInflation: 2.6,
        participationRate: 63.5
      },

      realYields: {
        rea_10y: 1.25,
        nom_10y: 3.75,
        tips_breakeven: 2.50,
        rea_2y: 1.55,
        rea_5y: 1.35,
        termPremium: 0.35,
        basisPoints_2s10s: 120
      },

      yieldCurve: {
        '2Y': 3.85,
        '5Y': 3.80,
        '10Y': 3.75,
        '30Y': 4.05,
        spread_2s10s: -10
      },

      cot: {
        commercialNet: 35000,
        largeSpecNet: -55000,
        smallSpecNet: 20000,
        totalOpenInterest: 340000,
        commercialPercent: 10,
        largeSpecPercent: -16
      },

      creditSpreads: {
        ig_oas: 120,
        hy_oas: 525,
        tt_oas: 215
      },

      capitalFlows: {
        fdi_3m: 8000,
        portfolio_inflow_week: 2000,
        equityFlow: 1000,
        bondFlow: 1000,
        netFlow: 2000
      },

      monetaryConditions: {
        index: 68,
        rating: 'Tight',
        rateGap: 0.50,
        creditGrowth: 2.0,
        m2_growth: 2.3
      },

      riskSentiment: {
        equity_implied_vol: 20.5,
        riskReversal_1m: 0.5,
        put_call_ratio: 1.18,
        safehaven_demand: 'Low',
        riskSentiment: 'Neutral'
      },

      surprises: {
        cisiEconomicSurpriseIndex: 18,
        nfpSurprise: 4000,
        cpiSurprise: 0.0,
        pmiSurprise: 0.3,
        surveyBeatPercent: 52
      },

      leadingIndicators: {
        ppi: { value: 2.3, change: -0.1, direction: 'down' },
        economicSentiment: { value: 80.5, change: 0.9, direction: 'up' },
        retailSales: { value: -0.3, change: 0.1, direction: 'down' },
        labourMarketIndex: { value: 61.8, change: -0.6, direction: 'down' }
      },

      themes: [
        { name: 'INFLATION', value: 3.1, sentiment: 'falling' },
        { name: 'GROWTH', value: 0.1, sentiment: 'falling' },
        { name: 'LABOUR', value: 3.5, sentiment: 'stable' },
        { name: 'POLICY', value: 'Cut', sentiment: 'cutting' }
      ],

      recentReleases: [
        { event: 'Unemployment Rate', value: '3.6%', prev: '3.7%', impact: 'BEAT', time: '1d ago', surprise: 10 },
        { event: 'Wage Growth', value: '3.5%', prev: '3.4%', impact: 'BEAT', time: '1d ago', surprise: 100 },
        { event: 'CPI Release', value: '3.1%', prev: '3.3%', impact: 'BEAT', time: '2d ago', surprise: -20 }
      ]
    },

    CHF: {
      name: 'Switzerland',
      flag: '🇨🇭',
      rate: 1.50,
      inflation: 1.4,
      rateExpectation: { prev: 1.50, next6m: 1.25, next12m: 1.00, nextMeeting: '2026-09-17' },
      
      macroData: {
        unemployment: 2.1,
        wageGrowth: 2.8,
        ppi_yoy: 0.8,
        ppi_mom: 0.0,
        manufacturingPmi: 48.9,
        servicesPmi: 50.2,
        compositePmi: 49.5,
        retailSales: 0.1,
        industrialProduction: -0.3,
        gdpGrowth: 0.0,
        cpi_yoy: 1.4,
        cpi_mom: 0.0,
        cpi_3m: 1.2,
        coreInflation: 1.1,
        participationRate: 68.1
      },

      realYields: {
        rea_10y: 0.45,
        nom_10y: 1.50,
        tips_breakeven: 1.05,
        rea_2y: 0.75,
        rea_5y: 0.55,
        termPremium: 0.20,
        basisPoints_2s10s: 75
      },

      yieldCurve: {
        '2Y': 1.35,
        '5Y': 1.45,
        '10Y': 1.50,
        '30Y': 1.80,
        spread_2s10s: 15
      },

      cot: {
        commercialNet: -35000,
        largeSpecNet: 45000,
        smallSpecNet: -10000,
        totalOpenInterest: 300000,
        commercialPercent: -12,
        largeSpecPercent: 15
      },

      creditSpreads: {
        ig_oas: 75,
        hy_oas: 350,
        tt_oas: 130
      },

      capitalFlows: {
        fdi_3m: 15000,
        portfolio_inflow_week: 8000,
        equityFlow: 4500,
        bondFlow: 3500,
        netFlow: 8000
      },

      monetaryConditions: {
        index: 45,
        rating: 'Loose',
        rateGap: -1.25,
        creditGrowth: 1.2,
        m2_growth: 1.5
      },

      riskSentiment: {
        equity_implied_vol: 17.2,
        riskReversal_1m: -2.8,
        put_call_ratio: 1.42,
        safehaven_demand: 'High',
        riskSentiment: 'Risk-off'
      },

      surprises: {
        cisiEconomicSurpriseIndex: -18,
        nfpSurprise: -6000,
        cpiSurprise: -0.15,
        pmiSurprise: -1.2,
        surveyBeatPercent: 44
      },

      leadingIndicators: {
        ppi: { value: 0.8, change: 0.0, direction: 'stable' },
        economicSentiment: { value: 76.3, change: -0.5, direction: 'down' },
        retailSales: { value: 0.1, change: 0.0, direction: 'stable' },
        labourMarketIndex: { value: 58.2, change: -0.3, direction: 'down' }
      },

      themes: [
        { name: 'INFLATION', value: 1.4, sentiment: 'falling' },
        { name: 'GROWTH', value: 0.0, sentiment: 'stable' },
        { name: 'LABOUR', value: 2.1, sentiment: 'stable' },
        { name: 'POLICY', value: 'Cut', sentiment: 'cutting' }
      ],

      recentReleases: [
        { event: 'CPI Release', value: '1.4%', prev: '1.6%', impact: 'MISS', time: '3d ago', surprise: -20 },
        { event: 'Unemployment Rate', value: '2.1%', prev: '2.2%', impact: 'BEAT', time: '4d ago', surprise: 10 },
        { event: 'Manufacturing PMI', value: '48.9', prev: '49.5', impact: 'MISS', time: '5d ago', surprise: -60 }
      ]
    }
  },

  // CENTRAL BANK TRACKER
  centralBanks: [
    { country: 'US', bank: 'Federal Reserve', rate: 3.75, nextMeeting: '2026-09-16', decision: 'Hold', chair: 'Kevin Warsh' },
    { country: 'EUR', bank: 'ECB', rate: 2.25, nextMeeting: '2026-10-06', decision: 'Hold', chair: 'Christine Lagarde' },
    { country: 'GBP', bank: 'BoE', rate: 3.75, nextMeeting: '2026-08-20', decision: 'Hold', chair: 'Andrew Bailey' },
    { country: 'JPY', bank: 'BoJ', rate: 1.00, nextMeeting: '2026-07-27', decision: 'Hike', chair: 'Kazuo Ueda' },
    { country: 'CAD', bank: 'BoC', rate: 4.50, nextMeeting: '2026-09-16', decision: 'Cut', chair: 'Tiff Macklem' },
    { country: 'AUD', bank: 'RBA', rate: 3.60, nextMeeting: '2026-08-04', decision: 'Hold', chair: 'Michele Bullock' },
    { country: 'NZD', bank: 'RBNZ', rate: 4.25, nextMeeting: '2026-08-12', decision: 'Cut', chair: 'Adrian Orr' },
    { country: 'CHF', bank: 'SNB', rate: 1.50, nextMeeting: '2026-09-17', decision: 'Cut', chair: 'Karin Kimberly' }
  ],

  // TRADING SETUPS
  tradingSetups: [
    {
      name: 'USD/JPY Divergence',
      rationale: 'US holding 3.75%, Japan hiking to 1%. Rate diff widening.',
      entry: 160.50,
      target: 165.00,
      stop: 158.50,
      riskReward: '1:3.5',
      confidence: 'High',
      timeframe: '3-6 months',
      catalyst: 'BoJ June decision, Fed hold expected'
    },
    {
      name: 'AUD/USD Strength',
      rationale: 'Commodity super-cycle, rate advantage 3.60% vs 3.75%, China stimulus',
      entry: 0.6850,
      target: 0.7150,
      stop: 0.6700,
      riskReward: '1:2.8',
      confidence: 'Medium',
      timeframe: '2-4 months',
      catalyst: 'China data, commodity prices, RBA hold'
    },
    {
      name: 'EUR/USD Short',
      rationale: 'Growth divergence (0.1% vs 0.8%), ECB cuts vs Fed hold',
      entry: 1.0900,
      target: 1.0600,
      stop: 1.1050,
      riskReward: '1:2.2',
      confidence: 'Medium',
      timeframe: '2-3 months',
      catalyst: 'ECB cut signals, eurozone weakness'
    }
  ],

  // ECONOMIC CALENDAR
  calendar: [
    { date: '2026-07-20', country: 'US', event: 'CPI Release', previous: 4.3, forecast: 4.2, actual: null, importance: 'High' },
    { date: '2026-07-22', country: 'US', event: 'NFP', previous: 195000, forecast: 185000, actual: null, importance: 'High' },
    { date: '2026-07-27', country: 'JPY', event: 'BoJ Decision', previous: 0.50, forecast: 1.00, actual: null, importance: 'High' },
    { date: '2026-07-30', country: 'US', event: 'FOMC', previous: 3.50, forecast: 3.75, actual: 3.75, importance: 'High' },
    { date: '2026-08-01', country: 'EUR', event: 'ECB', previous: 2.00, forecast: 2.25, actual: null, importance: 'High' }
  ],

  // NEWS FEEDS
  news: [
    { title: 'Fed Chair Signals Pause in Rate Hikes', source: 'Reuters', category: 'Fed', impact: 'High', published: new Date().toISOString(), summary: 'Kevin Warsh hints at end of tightening cycle' },
    { title: 'ECB Hikes 25bps; More to Come', source: 'Bloomberg', category: 'ECB', impact: 'High', published: new Date().toISOString(), summary: 'ECB raises to 2.25%, expects additional hikes' },
    { title: 'USD/JPY Near 160 Intervention Level', source: 'FT', category: 'FX', impact: 'High', published: new Date().toISOString(), summary: 'Yen weakness escalates; MoF intervention risk rises' },
    { title: 'Commodity Supercycle Accelerates', source: 'WSJ', category: 'Macro', impact: 'Medium', published: new Date().toISOString(), summary: 'Oil and gold surge on geopolitical tensions' }
  ]
};

const { startLiveDataRefresh } = require('./dataFetcher');
const { startCentralBankAnalysis } = require('./centralBankAnalysis');
const indicatorExplainers = require('./indicatorExplainers');

startLiveDataRefresh(data, 15); // market data polled every 15 minutes; statistics update at their source release frequency
startCentralBankAnalysis(data, 24); // central bank statement analysis, once/day

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');
  // Route on pathname only so tracking/query parameters never bypass endpoints.
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = requestUrl.pathname;

  if (pathname === '/api/dashboard') {
    res.writeHead(200);
    res.end(JSON.stringify(data));
  } else if (pathname.startsWith('/api/currency/')) {
    const currency = pathname.split('/')[3].toUpperCase();
    res.writeHead(200);
    res.end(JSON.stringify(data.g10Data[currency] || { error: 'Not found' }));
  } else if (pathname === '/api/compare') {
    const params = requestUrl.searchParams;
    const c1 = params.get('c1');
    const c2 = params.get('c2');
    res.writeHead(200);
    res.end(JSON.stringify({
      c1: data.g10Data[c1],
      c2: data.g10Data[c2]
    }));
  } else if (pathname === '/api/health') {
    const memory = process.memoryUsage();
    res.writeHead(200);
    res.end(JSON.stringify({
      status: 'ok',
      memory: {
        rssMB: Math.round(memory.rss / 1024 / 1024),
        heapUsedMB: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotalMB: Math.round(memory.heapTotal / 1024 / 1024),
        externalMB: Math.round(memory.external / 1024 / 1024)
      },
      lastLiveUpdate: data.lastLiveUpdate || null,
      liveDataHealth: data.liveDataHealth || null,
      extendedDataHealth: data.extendedDataHealth || null,
      centralBankAnalysisHealth: data.centralBankAnalysisHealth || null
    }));
  } else if (pathname === '/api/calendar') {
    res.writeHead(200);
    res.end(JSON.stringify({ events: data.calendarData || [], meta: data.calendarMeta || { status: 'not_configured' } }));
  } else if (pathname === '/api/news') {
    res.writeHead(200);
    res.end(JSON.stringify({ articles: data.newsData || [], meta: data.newsMeta || { status: 'not_configured' } }));
  } else if (pathname.startsWith('/api/indicator')) {
    // /api/indicator?type=cpi_yoy&currency=USD&months=12
    const parsed = requestUrl;
    const type = parsed.searchParams.get('type');
    const currency = (parsed.searchParams.get('currency') || 'USD').toUpperCase();
    const requestedMonths = Number(parsed.searchParams.get('months') || 12);
    const months = Number.isFinite(requestedMonths) ? Math.max(1, Math.min(240, requestedMonths)) : 12;
    const explainer = indicatorExplainers[type] || null;
    const ccyData = data.g10Data[currency];
    if (!ccyData) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Unknown currency', validCurrencies: Object.keys(data.g10Data || {}) }));
      return;
    }

    const macro = ccyData.macroData || {};
    const labour = ccyData.labour || {};
    const yields = ccyData.yieldCurve || {};
    const real = ccyData.realYields || {};
    const paths = {
      policy_rate: ccyData.rate,
      cpi_yoy: macro.cpi_yoy,
      core_inflation: macro.coreInflation,
      ppi_yoy: macro.ppi_yoy,
      pce_yoy: macro.pce_yoy,
      core_pce_yoy: macro.core_pce_yoy,
      pce_mom: macro.pce_mom,
      core_pce_mom: macro.core_pce_mom,
      gdp_growth: macro.gdpGrowth,
      unemployment: macro.unemployment,
      us_unemployment_cps: labour.usUnemploymentCps,
      us_participation_cps: labour.usParticipationCps,
      us_employment_population_ratio_cps: labour.cpsEmploymentPopulationRatio,
      wage_growth: macro.wageGrowth,
      participation_rate: macro.participationRate,
      employment_rate: labour.employmentRate,
      employment_change: labour.employmentChange,
      nonfarm_payroll_employment: labour.nonfarm_payroll_employment,
      average_hourly_earnings: labour.average_hourly_earnings || macro.averageHourlyEarnings,
      average_weekly_hours: labour.average_weekly_hours,
      job_openings: labour.jobOpenings,
      hires: labour.hires,
      quits: labour.quits,
      layoffs: labour.layoffs,
      initial_claims: labour.initialClaims,
      continuing_claims: labour.continuingClaims,
      yield_2y: yields['2Y'],
      yield_10y: yields['10Y'],
      yield_30y: yields['30Y'],
      real_yield_5y: real.rea_5y,
      real_yield_10y: real.rea_10y,
      breakeven_5y: real.tips_breakeven_5y,
      breakeven_10y: real.tips_breakeven_10y
    };
    const actual = Object.prototype.hasOwnProperty.call(paths, type) ? paths[type] : null;
    const meta = data.indicatorMeta && data.indicatorMeta[currency]
      ? data.indicatorMeta[currency][type] || null : null;
    const historyAll = data.indicatorHistory && data.indicatorHistory[currency]
      ? data.indicatorHistory[currency][type] || [] : [];
    function periodTime(period) {
      const value = String(period || '');
      const quarter = value.match(/^(\d{4})-Q([1-4])$/i);
      if (quarter) return Date.UTC(Number(quarter[1]), (Number(quarter[2]) - 1) * 3, 1);
      if (/^\d{4}-\d{2}$/.test(value)) return Date.parse(value + '-01T00:00:00Z');
      const time = Date.parse(value);
      return Number.isFinite(time) ? time : null;
    }
    const cutoff = new Date();
    cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
    const history = historyAll.filter(point => {
      const time = periodTime(point.period);
      return time == null || time >= cutoff.getTime();
    });
    const previous = historyAll.length > 1 ? historyAll[historyAll.length - 2] : null;
    const eventKeywords = {
      cpi_yoy: /CPI|consumer price/i, core_inflation: /core CPI|core consumer price/i,
      pce_yoy: /PCE price index|PCE inflation|personal consumption/i,
      pce_mom: /PCE price index|PCE inflation|personal consumption/i,
      core_pce_yoy: /core PCE/i, core_pce_mom: /core PCE/i,
      unemployment: /unemployment rate/i,
      employment_change: /non.?farm payroll|employment change/i,
      wage_growth: /average hourly earnings|wage growth|employment cost/i,
      policy_rate: /interest rate decision|policy rate|central bank/i,
      gdp_growth: /GDP|gross domestic product/i,
      manufacturing_pmi: /manufacturing PMI|manufacturing purchasing managers/i,
      services_pmi: /services PMI|services purchasing managers/i
    };
    function eventTime(event) {
      if (!event || !event.date) return 0;
      const raw = String(event.date);
      return Date.parse((raw.includes('T') || /Z$|[+-]\d\d:\d\d$/.test(raw) ? raw : raw.replace(' ','T') + 'Z')) || 0;
    }
    const matchingEvents = (data.calendarData || []).filter(event =>
      String(event.currency || '').toUpperCase() === currency && eventKeywords[type] &&
      eventKeywords[type].test(event.event || '')
    ).sort((a,b) => eventTime(a) - eventTime(b));
    const nowMs = Date.now();
    const pastRelease = matchingEvents.filter(event => eventTime(event) <= nowMs && event.actual != null).slice(-1)[0] || null;
    const nextRelease = matchingEvents.find(event => eventTime(event) > nowMs) || null;
    function numericReleaseValue(value) {
      if (value == null || value === '') return null;
      const number = Number(String(value).replace(/,/g,'').replace(/%$/,'').trim());
      return Number.isFinite(number) ? number : null;
    }
    res.writeHead(200);
    res.end(JSON.stringify({
      currency, type, label: explainer ? explainer.label : type.replace(/_/g, ' '),
      what_is_this: explainer ? explainer.what_is_this : null,
      why_increase: explainer ? explainer.why_increase : null,
      why_decrease: explainer ? explainer.why_decrease : null,
      typical_impact: explainer ? explainer.typical_impact : null,
      forex_note: explainer ? explainer.forex_note : null,
      actual: typeof actual === 'number' && Number.isFinite(actual) ? actual : null,
      previous: previous || null,
      releaseComparison: pastRelease ? {
        date: pastRelease.date || null, event: pastRelease.event || null,
        actual: pastRelease.actual, forecast: pastRelease.forecast,
        previous: pastRelease.previous, unit: pastRelease.unit || null,
        source: pastRelease.source || 'Financial Modeling Prep'
      } : null,
      nextRelease: nextRelease ? {
        date: nextRelease.date || null, event: nextRelease.event || null,
        forecast: nextRelease.forecast, previous: nextRelease.previous,
        impact: nextRelease.impact || null
      } : null,
      forecast: pastRelease ? numericReleaseValue(pastRelease.forecast) : null,
      releaseActual: pastRelease ? numericReleaseValue(pastRelease.actual) : null,
      releasePrevious: pastRelease ? pastRelease.previous : null,
      calendarEvent: pastRelease,
      metadata: meta,
      history,
      historyAvailable: historyAll.length,
      lastLiveUpdate: data.lastLiveUpdate || null,
      sourceStatus: meta ? meta.status : 'unverified',
      usTreasury: currency === 'USD' ? data.usTreasury || {} : null,
      cot: data.cotData && data.cotData[currency] ? data.cotData[currency] : null
    }));
  } else if (pathname.startsWith('/api/event-reactions')) {
    const parsed = requestUrl;
    const type = parsed.searchParams.get('type') || '';
    const currency = (parsed.searchParams.get('currency') || 'USD').toUpperCase();
    const key = process.env.TWELVEDATA_API_KEY;
    if (!key) {
      res.writeHead(503);
      res.end(JSON.stringify({status:'not_configured',reason:'TWELVEDATA_API_KEY is required for historical intraday reactions.'}));
      return;
    }
    const patterns = {
      cpi_yoy:/CPI|consumer price/i, core_inflation:/core CPI|core consumer price/i,
      pce_yoy:/PCE price index|PCE inflation|personal consumption/i,
      pce_mom:/PCE price index|PCE inflation|personal consumption/i,
      core_pce_yoy:/core PCE/i, core_pce_mom:/core PCE/i,
      unemployment:/unemployment rate/i,
      employment_change:/non.?farm payroll|employment change/i,
      wage_growth:/average hourly earnings|wage growth|employment cost/i,
      policy_rate:/interest rate decision|policy rate|central bank/i,
      gdp_growth:/GDP|gross domestic product/i
    };
    if (!patterns[type]) {
      res.writeHead(400);
      res.end(JSON.stringify({error:'Historical reaction matching is not configured for this indicator.'}));
      return;
    }
    const events = (data.calendarData || []).filter(event =>
      String(event.currency || '').toUpperCase() === currency &&
      patterns[type].test(event.event || '') && event.actual != null && event.date
    ).sort((a,b) => String(a.date).localeCompare(String(b.date))).slice(-3);
    const pairMap = {
      USD:['EUR/USD','GBP/USD','USD/JPY'],
      EUR:['EUR/USD','EUR/GBP','EUR/JPY'], GBP:['GBP/USD','EUR/GBP','GBP/JPY'],
      JPY:['USD/JPY','EUR/JPY','GBP/JPY'], CAD:['USD/CAD','CAD/JPY','USD/CAD'],
      AUD:['AUD/USD','AUD/JPY','AUD/USD'], NZD:['NZD/USD','AUD/NZD','NZD/JPY'],
      CHF:['USD/CHF','EUR/CHF','CHF/JPY'], SEK:['USD/SEK','EUR/SEK'],
      NOK:['USD/NOK','EUR/NOK']
    };
    const symbols = Array.from(new Set(pairMap[currency] || [])).slice(0,3);
    if (!events.length || !symbols.length) {
      res.writeHead(200);
      res.end(JSON.stringify({status:'no_history',currency,type,results:[],note:'No matching past release with an actual value is available in the retained economic calendar.'}));
      return;
    }
    const results = [];
    const formatUtc = date => date.toISOString().replace('T',' ').slice(0,19);
    async function fetchHourlyReaction(symbol,event) {
      const rawDate = String(event.date).includes('T') || /Z$|[+-]\d\d:\d\d$/.test(String(event.date))
        ? String(event.date) : String(event.date).replace(' ','T') + 'Z';
      const releasedAt = new Date(rawDate);
      if (!Number.isFinite(releasedAt.getTime())) throw new Error('Unparseable release timestamp.');
      const from = new Date(releasedAt.getTime() - 2*60*60*1000);
      const to = new Date(releasedAt.getTime() + 30*60*60*1000);
      const url = new URL('https://api.twelvedata.com/time_series');
      url.searchParams.set('symbol',symbol);
      url.searchParams.set('interval','1h');
      url.searchParams.set('start_date',formatUtc(from));
      url.searchParams.set('end_date',formatUtc(to));
      url.searchParams.set('timezone','UTC');
      url.searchParams.set('outputsize','40');
      url.searchParams.set('apikey',key);
      const response = await fetch(url.toString());
      if (!response.ok) throw new Error('Twelve Data HTTP '+response.status);
      const json = await response.json();
      if (json.status === 'error' || !Array.isArray(json.values)) throw new Error(json.message || 'Intraday candles not returned.');
      const candles = json.values.map(row => ({
        time: Date.parse(String(row.datetime).replace(' ','T')+'Z'),
        close: Number(row.close)
      })).filter(row => Number.isFinite(row.time) && Number.isFinite(row.close)).sort((a,b)=>a.time-b.time);
      const before = candles.filter(row=>row.time<=releasedAt.getTime()).slice(-1)[0];
      const oneHour = candles.find(row=>row.time>=releasedAt.getTime()+60*60*1000);
      const oneDay = candles.find(row=>row.time>=releasedAt.getTime()+24*60*60*1000);
      if (!before || !oneHour || !oneDay) throw new Error('Required before / +1h / +24h candles are not available for this release.');
      const pip = /JPY/.test(symbol) ? 0.01 : 0.0001;
      return {
        symbol, event: event.event, releaseDate: event.date,
        releaseActual: event.actual, releaseForecast: event.estimate ?? event.forecast ?? null,
        baseline: before.close, after1h: oneHour.close, after24h: oneDay.close,
        change1h: oneHour.close-before.close, change24h: oneDay.close-before.close,
        pips1h: (oneHour.close-before.close)/pip, pips24h: (oneDay.close-before.close)/pip,
        percent1h: (oneHour.close/before.close-1)*100, percent24h:(oneDay.close/before.close-1)*100
      };
    }
    for (const event of events) {
      for (const symbol of symbols) {
        try { results.push(await fetchHourlyReaction(symbol,event)); }
        catch (error) { results.push({symbol,event:event.event,releaseDate:event.date,error:String(error.message||error)}); }
      }
    }
    res.writeHead(200);
    res.end(JSON.stringify({
      status:results.some(item=>!item.error)?(results.some(item=>item.error)?'partial':'live'):'error',
      currency,type,results,source:'Twelve Data hourly time-series; event calendar: FMP',
      note:'Price moves are observed changes from the last hourly close at/before the event to the first available closes at/after +1h and +24h. They are not causal attribution.'
    }));
  } else if (pathname.startsWith('/api/central-bank')) {
    // /api/central-bank?currency=USD
    const parsed = requestUrl;
    const currency = parsed.searchParams.get('currency');
    const analysis = data.centralBankAnalysis ? data.centralBankAnalysis[currency] : null;

    if (!analysis) {
      res.writeHead(404);
      res.end(JSON.stringify({
        error: 'No analysis available yet for this currency',
        note: 'Either the daily refresh hasn\'t run yet, or this bank has no confirmed statement feed configured — check /api/health'
      }));
      return;
    }

    res.writeHead(200);
    res.end(JSON.stringify({ currency, ...analysis }));
  } else {
    res.writeHead(200);
    res.end(JSON.stringify({ message: 'Ultimate G10 Macro Dashboard API' }));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Ultimate G10 Macro Dashboard API running on port ' + PORT);
});
