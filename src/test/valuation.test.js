import { describe, expect, it } from 'vitest';
import { DEFAULT_GPU_HOURLY_RATES, DEFAULT_GPU_PRICES } from '../constants/gpus';
import {
  DEFAULT_SCENARIO_PARAMS,
  DEFAULT_VALUATION_INPUTS,
  SCENARIO_YEARS,
  getBtcRevenue,
  getCurrentSharesFromDilution,
} from '../constants/scenarios';
import { buildScenarioSites } from '../model/siteData';
import { calculateValuation } from '../model/valuation';

const GOLDEN = {
  '2025': { sharePrice: 35.1296192568091, marketCap: 12390.21671187657, annualRevenue: 764.31, earnings: 381.55660995098754, activeMW: 45.45454545454545 },
  '2026': { sharePrice: 26.871155064905672, marketCap: 11401.380038844854, annualRevenue: 971.744286164, earnings: 369.882654390188, activeMW: 496.3636363636364 },
  '2027': { sharePrice: 512.7795473482927, marketCap: 235114.55025466566, annualRevenue: 16196.629445, earnings: 7074.043963556772, activeMW: 863.6363636363636 },
  '2028': { sharePrice: 1012.1738180225153, marketCap: 481941.5025823306, annualRevenue: 34529.9627784, earnings: 16725.213993540892, activeMW: 1596.969696969697 },
  '2029': { sharePrice: 1501.710437217506, marketCap: 741514.5796892601, annualRevenue: 61196.629445, earnings: 30763.279491554364, activeMW: 2663.6363636363635 },
  '2030': { sharePrice: 1783.029572253175, marketCap: 880424.3421871727, annualRevenue: 89363.2961116, earnings: 45590.98617383442, activeMW: 3790.30303030303 },
};

describe('default scenario valuations', () => {
  it.each(SCENARIO_YEARS)('keeps CY%s share price, market cap, revenue, earnings, and MW', (year) => {
    const params = DEFAULT_SCENARIO_PARAMS[year];
    const valuation = calculateValuation({
      sites: buildScenarioSites(year),
      gpuPrices: DEFAULT_GPU_PRICES,
      gpuHourlyRates: DEFAULT_GPU_HOURLY_RATES,
      btcRevenue: getBtcRevenue(year),
      ...DEFAULT_VALUATION_INPUTS,
      peRatio: params.peRatio,
      shares: getCurrentSharesFromDilution(params.dilutionPercentage),
    });
    const expected = GOLDEN[year];

    expect(valuation.sharePrice).toBeCloseTo(expected.sharePrice, 6);
    expect(valuation.marketCap).toBeCloseTo(expected.marketCap, 4);
    expect(valuation.totalAnnualRevenue).toBeCloseTo(expected.annualRevenue, 6);
    expect(valuation.totalEarnings).toBeCloseTo(expected.earnings, 6);
    expect(valuation.totalActiveMW).toBeCloseTo(expected.activeMW, 6);
  });
});

describe('valuation roll-up', () => {
  it('applies SG&A, tax, abatement, BTC, P/E, and shares', () => {
    const site = {
      id: 'colo',
      name: 'Colo',
      type: 'Colocation',
      enabled: true,
      data: {
        loadInputMode: 'total',
        sizeValue: 50,
        sizeUnit: 'MW',
        pue: 1,
        revenuePerMW: 40,
        dcCostPerMW: 20,
        dcLifetime: 1,
        operationalPercent: 100,
      },
    };

    const valuation = calculateValuation({
      sites: [site],
      gpuPrices: {},
      gpuHourlyRates: {},
      btcRevenue: 100,
      sgaExpense: 100,
      corporateTaxRate: 20,
      taxAbatementRate: 50,
      peRatio: 10,
      shares: 100,
    });

    expect(valuation.totalArr).toBeCloseTo(2000);
    expect(valuation.totalSiteRevenue).toBeCloseTo(2000);
    expect(valuation.totalSiteNetProfit).toBeCloseTo(1000);
    expect(valuation.btcNetProfit).toBeCloseTo(50);
    expect(valuation.totalAnnualRevenue).toBeCloseTo(2100);
    expect(valuation.totalEarnings).toBeCloseTo(1050);
    expect(valuation.preTaxNetProfits).toBeCloseTo(900);
    expect(valuation.corporateTax).toBeCloseTo(180);
    expect(valuation.taxAbatement).toBeCloseTo(90);
    expect(valuation.taxes).toBeCloseTo(90);
    expect(valuation.netProfit).toBeCloseTo(810);
    expect(valuation.totalNetProfitWithBtc).toBeCloseTo(860);
    expect(valuation.marketCap).toBeCloseTo(8600);
    expect(valuation.sharePrice).toBeCloseTo(86);
    expect(valuation.totalActiveMW).toBeCloseTo(50);
  });
});
