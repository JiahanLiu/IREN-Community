import { describe, expect, it } from 'vitest';
import { calculateSiteNetProfit } from '../utils/calculations';
import { buildScenarioSites } from '../constants/sites';
import { DEFAULT_GPU_HOURLY_RATES, DEFAULT_GPU_PRICES } from '../constants/defaults';

const cloneSite = (site) => JSON.parse(JSON.stringify(site));

describe('operational percent', () => {
  it('halves annual revenue and earnings at 50% without changing cashflow or payback', () => {
    const fullSite = buildScenarioSites('2027').find(site => site.id === 'prince-george');
    const halfSite = cloneSite(fullSite);
    halfSite.data.operationalPercent = 50;

    const full = calculateSiteNetProfit(fullSite, DEFAULT_GPU_PRICES, DEFAULT_GPU_HOURLY_RATES);
    const half = calculateSiteNetProfit(halfSite, DEFAULT_GPU_PRICES, DEFAULT_GPU_HOURLY_RATES);

    expect(half.revenue).toBeCloseTo(full.revenue / 2);
    expect(half.netProfit).toBeCloseTo(full.netProfit / 2);
    expect(half.arr).toBeCloseTo(full.revenue);
    expect(half.paybackYears).toBe(full.paybackYears);
    expect(half.totalCashflow20yr).toBe(full.totalCashflow20yr);
    expect(half.paybackPeriod).toBe(full.paybackPeriod);
    expect(half.steps).toContain('Percentage of Year Operational: 50%');
  });

  it('returns zeros for a disabled site', () => {
    const oklahoma = buildScenarioSites('2027').find(site => site.id === 'oklahoma');
    expect(oklahoma.enabled).toBe(false);

    expect(calculateSiteNetProfit(oklahoma, DEFAULT_GPU_PRICES, DEFAULT_GPU_HOURLY_RATES)).toEqual({
      netProfit: 0,
      revenue: 0,
      arr: 0,
      steps: [],
      paybackYears: 0,
      totalCashflow20yr: 0,
      itLoad: 0,
      paybackPeriod: 0,
    });
  });
});
