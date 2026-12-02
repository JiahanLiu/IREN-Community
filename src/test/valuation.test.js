import { describe, expect, it } from 'vitest';
import { SCENARIO_YEARS } from '../constants/scenarios';
import { calculateDefaultYearlyValuations } from '../model/dilution';
import { calculateValuation } from '../model/valuation';

const GOLDEN = {
  '2025': { sharePrice: 19.24826621553558, marketCap: 6788.8634942193985, annualRevenue: 764.31, earnings: 381.1512528718683, activeMW: 42.72727272727273 },
  '2026': { sharePrice: -7.905102039453618, marketCap: -4225.189678317408, annualRevenue: 972.906202, earnings: 346.79102894595405, activeMW: 324.9102968682747 },
  '2027': { sharePrice: 86.04509704421969, marketCap: 46635.491686519315, annualRevenue: 8051.2710883, earnings: 2742.7303418170904, activeMW: 829.4557514137292 },
  '2028': { sharePrice: 206.48469589451759, marketCap: 114390.68120509916, annualRevenue: 21074.138879, earnings: 8913.415171427521, activeMW: 1829.455751413729 },
  '2029': { sharePrice: 396.81988342973153, marketCap: 222810.82783936348, annualRevenue: 45707.47221232, earnings: 21218.530546054564, activeMW: 2756.1224180803956 },
  '2030': { sharePrice: 510.42357689365207, marketCap: 290426.4660390484, annualRevenue: 66907.47221228, earnings: 31808.589244625357, activeMW: 3289.455751413729 },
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
