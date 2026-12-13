'use strict';

// Static educational explainers. The live value, history, previous reading,
// source and observation period are supplied separately by the API.
module.exports = {
  policy_rate: {
    label: 'Central-bank policy rate',
    what_is_this: 'The central bank’s key administered rate. It influences overnight money-market rates, borrowing costs and broader financial conditions.',
    why_increase: 'A central bank may raise its rate when inflation is persistent, demand is strong, wage growth is fast or inflation expectations are drifting higher.',
    why_decrease: 'A central bank may cut when inflation pressure is easing, demand and employment are weakening, or financial conditions are too restrictive.',
    typical_impact: 'A higher expected policy path can support a currency through relative yields. A lower expected path can weigh on it. The surprise versus market pricing matters more than the level alone.',
    forex_note: 'Compare the expected path with other central banks. A rate increase that was fully priced may have little positive effect; guidance can outweigh the decision.'
  },
  cpi_yoy: {
    label: 'Consumer price inflation (CPI, YoY)',
    what_is_this: 'The percentage change in the consumer price index compared with the same month a year earlier. CPI measures the price of a representative household consumption basket.',
    why_increase: 'Inflation can rise because of energy or food shocks, rent and housing costs, services demand, wage pass-through, supply bottlenecks, taxes or a weaker currency raising import prices.',
    why_decrease: 'Inflation can fall as energy and goods prices ease, supply chains normalise, demand cools, rent momentum slows or earlier price increases drop out of the annual comparison.',
    typical_impact: 'A higher-than-expected reading can lift expected policy rates and support the currency. A downside surprise can lower rate expectations and weigh on it.',
    forex_note: 'Check core and services inflation, monthly momentum, revisions and the central bank reaction function. High inflation caused by a negative supply shock can hurt growth and the currency.'
  },
  core_inflation: {
    label: 'Core CPI inflation',
    what_is_this: 'A CPI measure excluding selected volatile components, usually food and energy. Country definitions differ and should not be treated as identical without checking the source.',
    why_increase: 'Persistent services inflation, shelter costs, wages and demand can keep core prices rising even when energy prices are stable.',
    why_decrease: 'Lower rent momentum, slower wage-sensitive services inflation, weaker demand and normalising supply costs can ease core inflation.',
    typical_impact: 'A core inflation surprise can move rate expectations because central banks often use it to assess persistent price pressure.',
    forex_note: 'The market reaction depends on whether the surprise changes the expected policy path relative to other economies.'
  },
  pce_yoy: {
    label: 'Headline PCE inflation (YoY)',
    what_is_this: 'The BEA Personal Consumption Expenditures price index, measuring prices of goods and services consumed by or on behalf of U.S. households. It allows for changes in consumer spending patterns.',
    why_increase: 'Energy, food, housing-related services, healthcare and other consumption prices can lift headline PCE; weights and consumer substitution differ from CPI.',
    why_decrease: 'Lower energy or food prices, slower services inflation, easing goods prices and softer demand can reduce headline PCE momentum.',
    typical_impact: 'A hotter-than-expected PCE report can raise the expected Federal Reserve rate path and support USD; a cooler surprise can do the reverse.',
    forex_note: 'Check core PCE, monthly annualised momentum, personal income/spending, revisions and what was already priced. Headline PCE can be volatile.'
  },
  core_pce_yoy: {
    label: 'Core PCE inflation (YoY)',
    what_is_this: 'The BEA PCE price index excluding food and energy. It is a key measure of underlying U.S. inflation monitored by the Federal Reserve.',
    why_increase: 'Sticky services inflation, housing services, wage-sensitive categories and persistent demand can lift core PCE.',
    why_decrease: 'Disinflation in services, rents and goods, weaker demand and easing wage pressure can bring core PCE down.',
    typical_impact: 'A core PCE upside surprise can lift Fed-rate expectations and support USD; a downside surprise can lower them.',
    forex_note: 'The Fed focuses on a broad set of evidence, not one print. Compare monthly momentum, revisions and inflation breadth.'
  },
  pce_mom: {
    label: 'Headline PCE inflation (MoM)',
    what_is_this: 'The month-over-month change in the BEA headline PCE price index.',
    why_increase: 'A sharp monthly move in energy, food, services or goods prices can lift the index.',
    why_decrease: 'Falling or slower-moving component prices can bring monthly inflation down.',
    typical_impact: 'A monthly surprise can change near-term inflation momentum and Fed expectations, especially when broad-based.',
    forex_note: 'Do not annualise one month mechanically without considering volatility and revisions.'
  },
  core_pce_mom: {
    label: 'Core PCE inflation (MoM)',
    what_is_this: 'The month-over-month change in the BEA PCE price index excluding food and energy.',
    why_increase: 'Persistent services, housing-related and other underlying prices can accelerate core PCE.',
    why_decrease: 'Easing services prices and softer demand can slow core PCE.',
    typical_impact: 'Markets often examine the monthly core PCE pace for near-term Fed-policy implications.',
    forex_note: 'Assess several months of momentum and revisions; a single monthly value is not a trend.'
  },
  ppi_yoy: {
    label: 'Producer price inflation (PPI, YoY)',
    what_is_this: 'The annual change in prices received by domestic producers for their output. It can provide information about pipeline cost pressures.',
    why_increase: 'Higher raw materials, energy, transport, wages or supply constraints can raise producer prices.',
    why_decrease: 'Lower input costs, cheaper freight and energy, weaker demand or improved supply can ease producer prices.',
    typical_impact: 'PPI can influence inflation expectations but usually has an indirect FX impact compared with CPI or PCE.',
    forex_note: 'Producer costs may be absorbed in margins rather than passed through to consumers; check composition and CPI/PCE follow-through.'
  },
  gdp_growth: {
    label: 'Real GDP growth',
    what_is_this: 'The percentage change in the volume of goods and services produced by an economy. The dashboard identifies whether a value is quarter-on-quarter or year-on-year.',
    why_increase: 'Household consumption, investment, government demand, exports or inventory accumulation can lift output.',
    why_decrease: 'Higher borrowing costs, weaker consumption, falling investment, reduced exports or inventory drawdowns can slow output.',
    typical_impact: 'Stronger-than-expected growth can support a currency if it improves the expected policy and return outlook; weaker growth can weigh on it.',
    forex_note: 'Check the GDP composition, revisions, inflation-adjusted basis and whether growth strength is already reflected in rates and prices.'
  },
  unemployment: {
    label: 'Unemployment rate',
    what_is_this: 'The share of the labour force without a job that is actively seeking work and available to work, using the reporting agency’s definition.',
    why_increase: 'Layoffs, slower hiring or a larger number of jobseekers entering the labour force can lift the unemployment rate.',
    why_decrease: 'More hiring or fewer layoffs can lower unemployment; it can also fall if people stop looking for work, so participation matters.',
    typical_impact: 'A higher-than-expected rate can signal labour-market cooling and reduce expected policy rates; a lower rate can have the opposite effect.',
    forex_note: 'Read unemployment with payrolls, participation, hours, wages and revisions. A falling rate caused by lower participation is not necessarily strong.'
  },
  us_unemployment_cps: {
    label: 'U.S. unemployment rate (household survey)',
    what_is_this: 'The monthly unemployment rate from the U.S. Current Population Survey (CPS), using the civilian labour force age 16 and older. It is a different survey from the establishment payroll survey.',
    why_increase: 'Layoffs, weaker hiring or more people entering the labour force and looking for work can raise the unemployment rate.',
    why_decrease: 'More people finding work or fewer people seeking work can lower it; falling participation can also reduce the rate without stronger hiring.',
    typical_impact: 'A higher-than-expected rate can cool expectations for Federal Reserve policy and weigh on USD; a lower reading can support USD when employment and participation confirm strength.',
    forex_note: 'Read with nonfarm payrolls, participation, employment-population ratio, wages, hours and revisions. CPS and payroll employment are different surveys.'
  },
  us_participation_cps: {
    label: 'U.S. labour-force participation (CPS)',
    what_is_this: 'The share of the civilian noninstitutional population age 16 and older that is employed or actively seeking work, from the BLS Current Population Survey.',
    why_increase: 'More people entering or re-entering the labour force can raise participation and expand available labour supply.',
    why_decrease: 'Retirement, education, illness, demographic shifts or discouraged workers leaving the labour force can lower participation.',
    typical_impact: 'A rising rate can ease wage pressure by expanding labour supply, but rising participation alongside job growth can signal stronger economic momentum.',
    forex_note: 'The direction is not automatically USD-positive or negative; compare participation with employment, unemployment, hours and earnings.'
  },
  us_employment_population_ratio_cps: {
    label: 'U.S. employment-population ratio (CPS)',
    what_is_this: 'The percentage of the civilian noninstitutional population age 16 and older that is employed, from the BLS Current Population Survey.',
    why_increase: 'More people finding jobs or stronger labour demand can lift the employment-population ratio.',
    why_decrease: 'Job losses, weaker hiring or people leaving employment can reduce the ratio.',
    typical_impact: 'A rising ratio generally indicates improved labour utilisation; currency impact depends on wage pressure, productivity and the expected Fed path.',
    forex_note: 'Compare with participation and the unemployment rate. The household survey is not the same as the establishment payroll count.'
  },
  wage_growth: {
    label: 'Wage growth',
    what_is_this: 'The rate of change in employee earnings. Measures differ by country and may cover hourly earnings, average weekly earnings, negotiated wages or labour costs.',
    why_increase: 'Tight labour supply, stronger bargaining power, productivity gains or inflation catch-up can raise wages.',
    why_decrease: 'Cooling labour demand, reduced hours, slower hiring or lower inflation compensation can slow wage growth.',
    typical_impact: 'Wage growth above expectations can sustain services inflation and support tighter policy expectations; slower growth can imply less inflation pressure.',
    forex_note: 'Distinguish nominal and real wages, composition effects and productivity. Faster wages are not automatically inflationary if productivity is also rising.'
  },
  participation_rate: {
    label: 'Labour-force participation rate',
    what_is_this: 'The share of the specified working-age population that is employed or actively seeking employment. Age bands and seasonal adjustment differ by source.',
    why_increase: 'More people may enter or re-enter work, including through better job prospects, migration or demographic changes.',
    why_decrease: 'Retirement, education, illness, discouraged workers or demographic shifts can reduce the share active in the labour force.',
    typical_impact: 'A rising rate can expand labour supply and ease wage pressure, but if employment rises with it, it may signal stronger growth.',
    forex_note: 'Read it alongside employment, unemployment and the employment-population ratio; the direction alone is ambiguous.'
  },
  employment_rate: {
    label: 'Employment-population ratio',
    what_is_this: 'The share of the specified population that is employed. It differs from the unemployment rate because it includes people outside the labour force in the denominator.',
    why_increase: 'More people finding jobs, higher participation combined with hiring, or stronger labour demand can lift the ratio.',
    why_decrease: 'Job losses, weak hiring or people leaving employment can lower the ratio.',
    typical_impact: 'A rising employment ratio usually indicates firmer labour utilisation, but the currency effect depends on wages and rate expectations.',
    forex_note: 'Age band and survey source matter; compare only like-for-like series.'
  },
  employment_change: {
    label: 'Employment change / payrolls',
    what_is_this: 'The net change in employment over the reference period. The U.S. BLS nonfarm payroll series is an establishment survey and is not identical to household employment.',
    why_increase: 'Stronger business demand, seasonal hiring, public-sector hiring or fewer layoffs can increase payrolls.',
    why_decrease: 'Demand weakness, layoffs, reduced hours or temporary factors can reduce payrolls.',
    typical_impact: 'A positive upside surprise can support a currency by lifting growth and expected rates; a downside surprise can weigh on it.',
    forex_note: 'Check revisions, participation, unemployment, wages, hours and sector breadth. One noisy release rarely defines the full labour trend.'
  },
  job_openings: {
    label: 'Job openings (JOLTS)',
    what_is_this: 'The number of unfilled jobs employers are actively recruiting for, as measured by the U.S. Job Openings and Labor Turnover Survey.',
    why_increase: 'Strong demand for workers, business expansion or difficulty filling vacancies can lift openings.',
    why_decrease: 'Hiring caution, weaker demand or fewer unfilled positions can reduce openings.',
    typical_impact: 'More openings can point to a tighter labour market and support higher rate expectations; falling openings can signal cooling.',
    forex_note: 'Openings are not hires. Compare openings with quits, hires and unemployment to assess labour-market balance.'
  },
  initial_claims: {
    label: 'Initial jobless claims',
    what_is_this: 'The number of people filing first-time claims for unemployment insurance during a week in the United States.',
    why_increase: 'Layoffs, business closures or reduced labour demand can raise first-time claims.',
    why_decrease: 'Fewer layoffs or stronger employment conditions can lower claims.',
    typical_impact: 'A sustained rise can signal labour deterioration and weigh on USD through lower expected rates; a fall can support USD.',
    forex_note: 'Weekly claims are noisy; watch the four-week average, continuing claims and seasonal effects.'
  },
  continuing_claims: {
    label: 'Continuing jobless claims',
    what_is_this: 'The number of people continuing to receive unemployment benefits after an initial claim, subject to programme eligibility and reporting lags.',
    why_increase: 'Longer job searches or slower re-employment can lift continuing claims.',
    why_decrease: 'Faster re-employment or benefit exhaustion can reduce continuing claims.',
    typical_impact: 'Persistent increases can suggest difficulty finding work and may weigh on the currency through rate expectations.',
    forex_note: 'Interpret with initial claims, unemployment and employment releases; programme rules affect comparisons.'
  },
  manufacturing_pmi: {
    label: 'Manufacturing PMI',
    what_is_this: 'A survey-based diffusion index of manufacturing business conditions. A reading above 50 generally signals expansion from the prior month; below 50 contraction.',
    why_increase: 'New orders, output, exports, hiring or supplier demand can strengthen survey responses.',
    why_decrease: 'Weak orders, inventories, production cuts, export softness or higher input costs can weaken responses.',
    typical_impact: 'A strong surprise can support a currency if it improves the growth outlook; a weak reading can do the opposite.',
    forex_note: 'Examine new orders, employment, prices paid and country-specific survey differences. PMI is not a direct measure of output growth.'
  },
  services_pmi: {
    label: 'Services PMI',
    what_is_this: 'A survey-based diffusion index tracking business conditions in the services sector, often including activity, new business, employment and prices.',
    why_increase: 'Stronger consumer and business demand, new orders and activity can push the index higher.',
    why_decrease: 'Weak demand, lower new business, tighter financial conditions or cost pressure can pull it lower.',
    typical_impact: 'Services data can be important where services dominate GDP and inflation; a positive surprise may support the currency.',
    forex_note: 'Compare activity and prices components. A strong activity reading with easing prices can have a different policy impact from broad inflation pressure.'
  },
  yield_2y: {
    label: '2-year government bond yield',
    what_is_this: 'The market yield on a government security with roughly two years to maturity. It is often more sensitive to expected central-bank policy over the near term.',
    why_increase: 'Markets may price fewer cuts, more hikes, stronger growth or higher inflation/risk compensation.',
    why_decrease: 'Markets may price easier policy, weaker growth, lower inflation or greater demand for safe assets.',
    typical_impact: 'A relative rise in two-year yields can support a currency if driven by a higher expected policy path.',
    forex_note: 'Compare the move with other countries’ yields and separate policy repricing from risk-off safe-haven flows.'
  },
  yield_10y: {
    label: '10-year government bond yield',
    what_is_this: 'The market yield on a government bond with around ten years to maturity. It reflects expected short rates, inflation, real growth, term premium and supply/demand.',
    why_increase: 'Higher expected real rates, inflation compensation, stronger growth, increased government bond supply or a higher term premium can lift the yield.',
    why_decrease: 'Lower expected policy rates, disinflation, weaker growth or safe-haven demand can lower the yield.',
    typical_impact: 'A relative rise can support the currency, but a rise driven by fiscal or inflation risk can instead hurt confidence.',
    forex_note: 'Check real yields, breakevens, curve shape and cross-country differentials before assigning a currency bias.'
  },
  yield_30y: {
    label: '30-year Treasury yield',
    what_is_this: 'The long-term U.S. government borrowing yield, reflecting long-run inflation and growth expectations, term premium and supply/demand.',
    why_increase: 'Higher term premium, inflation compensation, fiscal supply or long-run real-rate expectations can lift it.',
    why_decrease: 'Lower inflation expectations, safe-haven demand or lower long-run rate expectations can reduce it.',
    typical_impact: 'A move may affect USD through global financial conditions, but it is less directly tied to the next policy decision than the two-year yield.',
    forex_note: 'Inspect the 2s10s and 10s30s curves and real yields; long-end moves can reflect supply rather than stronger fundamentals.'
  },
  real_yield_5y: {
    label: '5-year real Treasury yield (TIPS)',
    what_is_this: 'The market yield on five-year Treasury Inflation-Protected Securities. It is an inflation-adjusted yield measure.',
    why_increase: 'Higher expected real policy rates, stronger real growth expectations or increased real-rate compensation can lift it.',
    why_decrease: 'Lower real-rate expectations, weaker growth or safe-haven demand can pull it down.',
    typical_impact: 'Higher U.S. real yields often create a headwind for non-yielding gold and can support USD, all else equal.',
    forex_note: 'Real-yield correlations are not constant. Check risk sentiment, central-bank expectations and the currency’s relative real yield.'
  },
  real_yield_10y: {
    label: '10-year real Treasury yield (TIPS)',
    what_is_this: 'The market yield on ten-year U.S. Treasury Inflation-Protected Securities, an inflation-adjusted yield proxy.',
    why_increase: 'Markets may price higher real policy rates, better real growth or a higher real term premium.',
    why_decrease: 'Weaker real growth expectations, easier policy expectations or safe-haven demand can lower it.',
    typical_impact: 'Rising real yields often pressure gold and can support USD; falling real yields can help gold, but other drivers can dominate.',
    forex_note: 'Compare real yields with breakevens and nominal yields to identify whether a move comes from real rates or inflation compensation.'
  },
  breakeven_5y: {
    label: '5-year breakeven inflation',
    what_is_this: 'The difference between nominal Treasury yields and TIPS real yields at a similar maturity. It is a market-based inflation-compensation measure, not a pure forecast.',
    why_increase: 'Higher inflation expectations, inflation-risk compensation or TIPS liquidity effects can lift it.',
    why_decrease: 'Lower inflation expectations, falling inflation-risk compensation or liquidity shifts can reduce it.',
    typical_impact: 'Higher breakevens can lift nominal yields but may weaken real yields; the net USD and gold reaction depends on the real-rate move.',
    forex_note: 'Do not equate breakevens with expected CPI. Consider liquidity and inflation-risk premia.'
  },
  breakeven_10y: {
    label: '10-year breakeven inflation',
    what_is_this: 'The difference between the nominal 10-year Treasury yield and the 10-year TIPS real yield. It includes expected inflation and risk/liquidity premia.',
    why_increase: 'Markets may demand more inflation compensation because of energy shocks, fiscal concerns or higher expected future prices.',
    why_decrease: 'Lower inflation risk, disinflation or changing TIPS liquidity can pull breakevens lower.',
    typical_impact: 'Breakevens alone do not determine USD direction. The accompanying real-yield and nominal-yield moves matter.',
    forex_note: 'Use real yields, breakevens and nominal yields together to analyse USD and gold.'
  }
};
