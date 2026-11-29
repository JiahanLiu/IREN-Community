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
  '2025': { sharePrice: 14.048477661225588, marketCap: 4954.898071114265, annualRevenue: 764.31, earnings: 381.4952463146239, activeMW: 45.45454545454545 },
  '2026': { sharePrice: 26.397380432237895, marketCap: 11200.358362375719, annualRevenue: 971.744286164, earnings: 365.7314581801904, activeMW: 496.3636363636364 },
  '2027': { sharePrice: 139.16319971864147, marketCap: 66261.86173003254, annualRevenue: 7755.9901334999995, earnings: 2874.6798855976267, activeMW: 863.6363636363636 },
  '2028': { sharePrice: 356.6276183092918, marketCap: 182384.71341764645, annualRevenue: 21196.629445, earnings: 9553.834456254333, activeMW: 1863.6363636363635 },
  '2029': { sharePrice: 624.3682020464599, marketCap: 324816.630671135, annualRevenue: 45829.96277832, earnings: 22496.742431329203, activeMW: 2790.30303030303 },
  '2030': { sharePrice: 752.2516442846976, marketCap: 391345.7535353389, annualRevenue: 67363.29611160001, earnings: 33810.840607067534, activeMW: 3390.30303030303 },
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
