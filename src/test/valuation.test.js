import { describe, expect, it } from 'vitest';
import { SCENARIO_YEARS } from '../constants/scenarios';
import { calculateDefaultYearlyValuations } from '../model/dilution';
import { calculateValuation } from '../model/valuation';

const GOLDEN = {
  '2025': { sharePrice: 14.812310398924241, marketCap: 6789.101554791268, annualRevenue: 764.31, earnings: 381.1633065717098, activeMW: 42.72727272727273 },
  '2026': { sharePrice: -7.850569646102702, marketCap: -4189.692909604676, annualRevenue: 972.906202, earnings: 348.58833369090246, activeMW: 324.9102968682747 },
  '2027': { sharePrice: 84.17587798872064, marketCap: 47179.40321886735, annualRevenue: 8051.2710883, earnings: 2765.440635443313, activeMW: 829.4557514137292 },
  '2028': { sharePrice: 197.57917740479618, marketCap: 115286.37039854836, annualRevenue: 21074.138879, earnings: 8975.576958744421, activeMW: 1829.455751413729 },
  '2029': { sharePrice: 379.6652454376767, marketCap: 224380.08547720747, annualRevenue: 45707.47221232, earnings: 21360.416408427438, activeMW: 2756.1224180803956 },
  '2030': { sharePrice: 488.59592096781523, marketCap: 292421.9889010191, annualRevenue: 66907.47221228, earnings: 32019.08743681636, activeMW: 3289.455751413729 },
};

describe('default scenario valuations', () => {
  const yearly = calculateDefaultYearlyValuations();

  it.each(SCENARIO_YEARS)('keeps CY%s share price, market cap, revenue, earnings, and MW', (year) => {
    const valuation = yearly.byYear[year].valuation;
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
