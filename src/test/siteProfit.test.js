import { describe, expect, it } from 'vitest';
import { DEFAULT_GPU_HOURLY_RATES, gpus } from '../constants/gpus';
import { getEffectiveGpus, getEffectiveRevenue } from '../model/siteData';
import { calculateSiteNetProfit } from '../model/siteProfit';

const colocationSite = {
  id: 'colo',
  type: 'Colocation',
  enabled: true,
  data: {
    loadInputMode: 'total',
    sizeValue: 100,
    sizeUnit: 'MW',
    pue: 1,
    revenuePerMW: 2,
    dcCostPerMW: 20,
    dcLifetime: 20,
    operationalPercent: 100,
  },
};

const irenCloudSite = {
  id: 'cloud',
  type: 'IREN Cloud',
  enabled: true,
  data: {
    loadInputMode: 'total',
    sizeValue: 10,
    sizeUnit: 'MW',
    pue: 1,
    toplineRevenue: 100,
    autoCalculateRevenue: false,
    ebitdaMargin: 100,
    dcType: 'retrofit',
    retrofitCapexPerMW: 0,
    dcLifetime: 20,
    gpus: gpus({ b300: 1000 }),
    gpuPaidOffPercent: 0,
    gpuUsefulLife: 5,
    interestRate: 0,
    debtYears: 5,
    residualValue: 0,
    operationalPercent: 100,
    autoscaleGPUs: false,
  },
};

const hyperscalerSite = {
  id: 'hyper',
  type: 'Hyperscaler IaaS',
  enabled: true,
  data: {
    loadInputMode: 'total',
    sizeValue: 10,
    sizeUnit: 'MW',
    pue: 1,
    toplineRevenue: 500,
    autoCalculateRevenue: false,
    contractYears: 5,
    ebitdaMargin: 100,
    hardwareMode: 'total',
    totalHardwareCost: 100,
    dcCostPerMW: 0,
    dcLifetime: 20,
    prepaymentPercent: 0,
    interestRate: 0,
    debtYears: 5,
    residualValue: 0,
    gpus: gpus(),
    operationalPercent: 100,
    autoscaleGPUs: false,
  },
};

describe('site profit by type', () => {
  it('computes colocation profit from load, revenue/MW, and DC depreciation', () => {
    const result = calculateSiteNetProfit(colocationSite, {}, {});

    expect(result.itLoad).toBe(100);
    expect(result.revenue).toBeCloseTo(200);
    expect(result.netProfit).toBeCloseTo(100);
    expect(result.arr).toBeCloseTo(200);
  });

  it('computes IREN Cloud profit from revenue, GPU cost, and zero interest', () => {
    const result = calculateSiteNetProfit(irenCloudSite, { b300: 1000 }, {});

    expect(result.revenue).toBeCloseTo(100);
    expect(result.netProfit).toBeCloseTo(99.8);
  });

  it('reduces IREN Cloud debt and interest by the prepayment', () => {
    const withInterest = { ...irenCloudSite.data, interestRate: 10 };
    const noPrepay = calculateSiteNetProfit({ ...irenCloudSite, data: withInterest }, { b300: 1000 }, {});
    const prepaid = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...withInterest, prepaymentPercent: 1 } },
      { b300: 1000 },
      {},
    );

    expect(prepaid.steps).toContain('Prepayment: $100.00M × 1% = $1.00M');
    expect(prepaid.steps).toContain('Initial Debt: $1.00M - $1.00M = $0.00M');
    expect(prepaid.netProfit).toBeGreaterThan(noPrepay.netProfit);
    expect(prepaid.netProfit).toBeCloseTo(99.8);
  });

  it('computes hyperscaler profit from contract revenue and hardware cost', () => {
    const result = calculateSiteNetProfit(hyperscalerSite, {}, {});

    expect(result.revenue).toBeCloseTo(100);
    expect(result.netProfit).toBeCloseTo(80);
  });
});

describe('operational percent', () => {
  it('scales revenue and earnings but not ARR, cashflow, or payback', () => {
    const halfSite = {
      ...colocationSite,
      data: { ...colocationSite.data, operationalPercent: 50 },
    };
    const full = calculateSiteNetProfit(colocationSite, {}, {});
    const half = calculateSiteNetProfit(halfSite, {}, {});

    expect(half.revenue).toBeCloseTo(full.revenue / 2);
    expect(half.netProfit).toBeCloseTo(full.netProfit / 2);
    expect(half.arr).toBeCloseTo(full.arr);
    expect(half.paybackYears).toBe(full.paybackYears);
    expect(half.totalCashflow20yr).toBe(full.totalCashflow20yr);
    expect(half.paybackPeriod).toBe(full.paybackPeriod);
    expect(half.steps).toContain('Percentage of Year Operational: 50%');
  });

  it('returns zeros for a disabled site', () => {
    expect(calculateSiteNetProfit({ ...colocationSite, enabled: false }, {}, {})).toEqual({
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

describe('effective GPUs and revenue', () => {
  it('doubles autoscaled GPUs and auto-calculated revenue when load doubles', () => {
    const base = {
      type: 'IREN Cloud',
      data: {
        loadInputMode: 'total',
        sizeValue: 10,
        sizeUnit: 'MW',
        pue: 1,
        autoscaleGPUs: true,
        autoCalculateRevenue: true,
        defaultDCITLoad: 10,
        gpus: gpus({ b300: 100 }),
      },
    };
    const doubled = {
      ...base,
      data: { ...base.data, sizeValue: 20 },
    };
    const rates = { ...DEFAULT_GPU_HOURLY_RATES, b300: 1 };

    expect(getEffectiveGpus(doubled.data).b300).toBe(200);
    expect(getEffectiveRevenue(doubled, rates)).toBeCloseTo(getEffectiveRevenue(base, rates) * 2);
  });
});
