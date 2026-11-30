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
  '2025': { sharePrice: 17.560597076531984, marketCap: 6193.62258889283, annualRevenue: 764.31, earnings: 381.4952463146239, activeMW: 45.45454545454545 },
  '2026': { sharePrice: -13.782567726128965, marketCap: -5847.917299317841, annualRevenue: 960.733668514, earnings: 354.91384411697095, activeMW: 372.72727272727275 },
  '2027': { sharePrice: 91.86439074704457, marketCap: 45360.798863075666, annualRevenue: 7688.208116982, earnings: 2673.4454873753502, activeMW: 863.6363636363636 },
  '2028': { sharePrice: 308.26126077545604, marketCap: 157649.43267947983, annualRevenue: 20726.662043, earnings: 9138.845259653062, activeMW: 1863.6363636363635 },
  '2029': { sharePrice: 556.2832378981376, marketCap: 284491.59210967604, annualRevenue: 45359.99537632, earnings: 22081.753234727934, activeMW: 2790.30303030303 },
  '2030': { sharePrice: 727.6765410986552, marketCap: 372144.6982659687, annualRevenue: 66559.99537628001, earnings: 33220.7105718438, activeMW: 3323.6363636363635 },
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
      sgaExpense: params.sgaExpense,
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
