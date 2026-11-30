import { describe, expect, it } from 'vitest';
import { DEFAULT_GPU_HOURLY_RATES, DEFAULT_GPU_PRICES } from '../constants/gpus';
import {
  DEFAULT_SCENARIO_PARAMS,
  DEFAULT_VALUATION_INPUTS,
  SCENARIO_YEARS,
  getBtcRevenue,
  getCurrentSharesFromDilution,
  getMirantisRevenue,
} from '../constants/scenarios';
import { buildScenarioSites } from '../model/siteData';
import { calculateValuation } from '../model/valuation';

const GOLDEN = {
  '2025': { sharePrice: 19.26034818667028, marketCap: 6793.124805438608, annualRevenue: 764.31, earnings: 381.36701546524597, activeMW: 45.45454545454545 },
  '2026': { sharePrice: -10.221703037021447, marketCap: -4337.04917737243, annualRevenue: 963.6129616000001, earnings: 341.1272568419023, activeMW: 372.72727272727275 },
  '2027': { sharePrice: 66.86395925931669, marketCap: 33016.08580306539, annualRevenue: 7331.88012305, earnings: 2174.070388436968, activeMW: 863.6363636363636 },
  '2028': { sharePrice: 203.83128434515154, marketCap: 104242.37628337566, annualRevenue: 20326.653316, earnings: 8209.111963590509, activeMW: 1863.6363636363635 },
  '2029': { sharePrice: 416.9954690817592, marketCap: 213257.73782044786, annualRevenue: 44959.986649319995, earnings: 20354.779188105593, activeMW: 2790.30303030303 },
  '2030': { sharePrice: 549.3331509485257, marketCap: 280937.2133923402, annualRevenue: 66159.98664928, earnings: 30807.613227040107, activeMW: 3323.6363636363635 },
};

describe('default scenario valuations', () => {
  it.each(SCENARIO_YEARS)('keeps CY%s share price, market cap, revenue, earnings, and MW', (year) => {
    const params = DEFAULT_SCENARIO_PARAMS[year];
    const valuation = calculateValuation({
      sites: buildScenarioSites(year),
      gpuPrices: DEFAULT_GPU_PRICES,
      gpuHourlyRates: DEFAULT_GPU_HOURLY_RATES,
      btcRevenue: getBtcRevenue(year),
      mirantisRevenue: getMirantisRevenue(year),
      ...DEFAULT_VALUATION_INPUTS,
      sgaExpense: params.sgaExpense,
      taxLossShieldPercent: params.taxLossShieldPercent,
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
  it('applies SG&A, tax, loss-carryforward shield, BTC, P/E, and shares', () => {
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
      taxLossShieldPercent: 50,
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
    expect(valuation.taxLossShield).toBeCloseTo(90);
    expect(valuation.taxes).toBeCloseTo(90);
    expect(valuation.netProfit).toBeCloseTo(810);
    expect(valuation.totalNetProfitWithBtc).toBeCloseTo(860);
    expect(valuation.marketCap).toBeCloseTo(8600);
    expect(valuation.sharePrice).toBeCloseTo(86);
    expect(valuation.totalActiveMW).toBeCloseTo(50);
    expect(valuation.mirantisRevenue).toBe(0);
    expect(valuation.mirantisNetProfit).toBe(0);
  });

  it('adds Mirantis revenue and after-tax net profit the same way as BTC', () => {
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
      mirantisRevenue: 120,
      sgaExpense: 100,
      corporateTaxRate: 20,
      taxLossShieldPercent: 50,
      peRatio: 10,
      shares: 100,
    });

    expect(valuation.mirantisNetProfit).toBeCloseTo(102);
    expect(valuation.totalAnnualRevenue).toBeCloseTo(2120);
    expect(valuation.totalEarnings).toBeCloseTo(1102);
    expect(valuation.netProfit).toBeCloseTo(810);
    expect(valuation.totalNetProfitWithBtc).toBeCloseTo(912);
    expect(valuation.marketCap).toBeCloseTo(9120);
  });

  it('does not apply the loss-carryforward shield when pre-tax profit is negative', () => {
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
      sgaExpense: 2000,
      corporateTaxRate: 20,
      taxLossShieldPercent: 50,
    });

    expect(valuation.preTaxNetProfits).toBeCloseTo(-1000);
    expect(valuation.corporateTax).toBeCloseTo(-200);
    expect(valuation.taxLossShield).toBeCloseTo(0);
    expect(valuation.taxes).toBeCloseTo(-200);
    expect(valuation.netProfit).toBeCloseTo(-800);
  });
});
