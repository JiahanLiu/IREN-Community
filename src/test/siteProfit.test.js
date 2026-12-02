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
    prepaymentRevenuePercent: 0,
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
    expect(result.dcCost).toBeCloseTo(2000);
    expect(result.gpuCost).toBe(0);
  });

  it('computes IREN Cloud profit from revenue, GPU cost, and zero interest', () => {
    const result = calculateSiteNetProfit(irenCloudSite, { b300: 1000 }, {});

    expect(result.revenue).toBeCloseTo(100);
    expect(result.netProfit).toBeCloseTo(99.8);
    expect(result.gpuCost).toBeCloseTo(1);
  });

  it('reduces IREN Cloud debt and interest by the prepayment', () => {
    const withInterest = { ...irenCloudSite.data, interestRate: 10 };
    const noPrepay = calculateSiteNetProfit({ ...irenCloudSite, data: withInterest }, { b300: 1000 }, {});
    const prepaid = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...withInterest, prepaymentRevenuePercent: 1 } },
      { b300: 1000 },
      {},
    );

    expect(prepaid.steps).toContain('Prepayment (% of Revenue): $100.00M × 1% = $1.00M');
    expect(prepaid.steps).toContain('GPU Debt: $1.00M - $1.00M = $0.00M');
    expect(prepaid.netProfit).toBeGreaterThan(noPrepay.netProfit);
    expect(prepaid.netProfit).toBeCloseTo(99.8);
  });

  it('finances IREN Cloud data center capex and lowers net profit by DC interest per year', () => {
    const withInterest = { ...irenCloudSite.data, interestRate: 10 };
    const noDc = calculateSiteNetProfit(
      { ...irenCloudSite, data: withInterest },
      { b300: 1000 },
      {},
    );
    const withDc = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...withInterest, retrofitCapexPerMW: 1 } },
      { b300: 1000 },
      {},
    );

    expect(withDc.steps).toContain('DC Debt: $10.00M');
    const totalInterestStep = withDc.steps.find((step) => step.startsWith('Total Interest:'));
    const dcInterest = Number(totalInterestStep.match(/DC \$([0-9.]+)M/)[1]);
    expect(withDc.netProfit).toBeCloseTo(noDc.netProfit - 0.5 - dcInterest / 5);
  });

  it('does not apply excess GPU prepayment to IREN Cloud data center debt', () => {
    const result = calculateSiteNetProfit(
      {
        ...irenCloudSite,
        data: { ...irenCloudSite.data, interestRate: 10, retrofitCapexPerMW: 1, prepaymentRevenuePercent: 2 },
      },
      { b300: 1000 },
      {},
    );

    expect(result.steps).toContain('Prepayment (% of Revenue): $100.00M × 2% = $2.00M');
    expect(result.prepaymentExcess).toBeCloseTo(1);
    expect(result.steps).toContain('GPU Debt: $1.00M - $2.00M = $0.00M');
    expect(result.steps).toContain('DC Debt: $10.00M');
    expect(result.steps).toContain('Initial Debt: $0.00M + $10.00M = $10.00M');
  });

  it('counts IREN Cloud 20-year cashflow as GPU interest times 4 plus DC interest once', () => {
    const result = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...irenCloudSite.data, interestRate: 10, retrofitCapexPerMW: 1 } },
      { b300: 1000 },
      {},
    );

    const interest20Step = result.steps.find((step) => step.startsWith('20-Year Interest:'));
    expect(interest20Step).toMatch(/^20-Year Interest: \$[0-9.]+M × 4 \+ \$[0-9.]+M = \$[0-9.]+M$/);
    const interest20yr = Number(interest20Step.match(/= \$([0-9.]+)M$/)[1]);
    expect(result.totalCashflow20yr).toBeCloseTo(2000 - 4 - 10 - interest20yr);
  });

  it('puts paid-off GPU cash back into IREN Cloud 20-year cashflow and payback', () => {
    const unpaid = calculateSiteNetProfit(irenCloudSite, { b300: 1000 }, {});
    const paid = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...irenCloudSite.data, gpuPaidOffPercent: 50 } },
      { b300: 1000 },
      {},
    );

    expect(paid.netProfit).toBeCloseTo(unpaid.netProfit);
    expect(paid.totalCashflow20yr).toBeCloseTo(unpaid.totalCashflow20yr);
    expect(paid.paybackPeriod).toBeCloseTo(unpaid.paybackPeriod);
    expect(paid.steps).toContain('20-Year GPU Cost: $1.00M × 4 = $4.00M (includes 50% paid off)');
    expect(paid.steps).toContain('Payback Period: ($1.00M + $0.00M + $0.00M) / $100.00M/yr = 0.0 years');
  });

  it('depreciates all IREN Cloud GPUs but only finances the unpaid portion', () => {
    const withDebt = { ...irenCloudSite.data, interestRate: 10 };
    const unpaid = calculateSiteNetProfit({ ...irenCloudSite, data: withDebt }, { b300: 100000 }, {});
    const paid = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...withDebt, gpuPaidOffPercent: 50 } },
      { b300: 100000 },
      {},
    );
    const interestPerYear = (result) => Number(
      result.steps.find((step) => step.startsWith('Average Interest/yr:')).match(/= \$([0-9.]+)M\/yr$/)[1]
    );

    expect(paid.steps).toContain('Financed GPU Cost: $100.00M × (1 - 50% paid off) = $50.00M');
    expect(paid.steps).toContain('GPU Debt: $50.00M - $0.00M = $50.00M');
    expect(paid.steps).toContain('GPU Depreciation: $100.00M / 5 yrs = $20.00M/yr');
    expect(unpaid.steps).toContain('GPU Depreciation: $100.00M / 5 yrs = $20.00M/yr');
    expect(interestPerYear(paid)).toBeCloseTo(interestPerYear(unpaid) / 2, 1);
    expect(paid.netProfit).toBeCloseTo(100 - 20 - interestPerYear(paid), 1);
  });

  it('computes hyperscaler profit from contract revenue and hardware cost', () => {
    const result = calculateSiteNetProfit(hyperscalerSite, {}, {});

    expect(result.revenue).toBeCloseTo(100);
    expect(result.netProfit).toBeCloseTo(80);
    expect(result.gpuCost).toBeCloseTo(100);
  });

  it('finances Hyperscaler data center capex and lowers net profit by DC interest per year', () => {
    const withInterest = { ...hyperscalerSite.data, interestRate: 10 };
    const noDc = calculateSiteNetProfit({ ...hyperscalerSite, data: withInterest }, {}, {});
    const withDc = calculateSiteNetProfit(
      { ...hyperscalerSite, data: { ...withInterest, dcCostPerMW: 2 } },
      {},
      {},
    );

    expect(withDc.steps).toContain('DC Debt: $20.00M');
    const totalInterestStep = withDc.steps.find((step) => step.startsWith('Total Interest:'));
    const dcInterest = Number(totalInterestStep.match(/DC \$([0-9.]+)M/)[1]);
    expect(withDc.netProfit).toBeCloseTo(noDc.netProfit - 1 - dcInterest / 5);
  });
});

describe('prepayment basis', () => {
  it('prepays a percent of GPU cost when the basis is GPU', () => {
    const result = calculateSiteNetProfit(
      {
        ...hyperscalerSite,
        data: {
          ...hyperscalerSite.data,
          prepaymentMode: 'gpu',
          prepaymentGpuPercent: 40,
          interestRate: 10,
        },
      },
      {},
      {},
    );

    expect(result.steps).toContain('Prepayment (% of GPU Cost): $100.00M × 40% = $40.00M');
    expect(result.gpuPrepaymentFunded).toBeCloseTo(40);
    expect(result.prepaymentExcess).toBeCloseTo(0);
    expect(result.gpuDebt).toBeCloseTo(60);
  });

  it('treats all Colocation prepayment as excess because there is no GPU cost', () => {
    const result = calculateSiteNetProfit(
      { ...colocationSite, data: { ...colocationSite.data, prepaymentRevenuePercent: 10 } },
      {},
      {},
    );

    expect(result.steps).toContain('Prepayment (% of Revenue): $200.00M × 10% = $20.00M');
    expect(result.gpuPrepaymentFunded).toBe(0);
    expect(result.prepaymentExcess).toBeCloseTo(20);
    expect(result.netProfit).toBeCloseTo(100);
  });
});

describe('capex not covered by financing or prepayments', () => {
  const totalInterest = (result) => Number(
    result.steps.find((step) => step.startsWith('Total Interest:')).match(/^Total Interest: \$([0-9.]+)M/)[1]
  );

  it('removes the cash-funded share of DC and GPU cost from Hyperscaler debt', () => {
    const data = { ...hyperscalerSite.data, interestRate: 10, dcCostPerMW: 2 };
    const borrowed = calculateSiteNetProfit({ ...hyperscalerSite, data }, {}, {});
    const funded = calculateSiteNetProfit(
      { ...hyperscalerSite, data },
      {},
      {},
      { dcCapexUncoveredPercent: 20, gpuCapexUncoveredPercent: 50 },
    );

    expect(funded.steps).toContain('GPU Cash/Dilution Funded: $100.00M × 50% = $50.00M');
    expect(funded.steps).toContain('GPU Debt: $100.00M - $50.00M - $0.00M = $50.00M');
    expect(funded.steps).toContain('DC Cash/Dilution Funded: $20.00M × 20% = $4.00M');
    expect(funded.steps).toContain('DC Debt: $20.00M - $4.00M = $16.00M');
    expect(funded.steps).toContain('Initial Debt: $50.00M + $16.00M = $66.00M');
    expect(totalInterest(funded)).toBeCloseTo(totalInterest(borrowed) * 66 / 120, 1);
    expect(funded.netProfit).toBeGreaterThan(borrowed.netProfit);
  });

  it('applies the GPU share before the prepayment and floors GPU debt at zero', () => {
    const data = { ...hyperscalerSite.data, interestRate: 10, prepaymentRevenuePercent: 15 };
    const result = calculateSiteNetProfit(
      { ...hyperscalerSite, data },
      {},
      {},
      { gpuCapexUncoveredPercent: 40 },
    );

    expect(result.steps).toContain('GPU Debt: $100.00M - $40.00M - $75.00M = $0.00M');
    expect(result.gpuPrepaymentFunded).toBeCloseTo(60);
    expect(result.prepaymentExcess).toBeCloseTo(15);
    expect(result.gpuDebt).toBeCloseTo(0);
    expect(result.dcDebt).toBeCloseTo(0);
  });

  it('removes the cash-funded share of IREN Cloud DC and financed GPU cost from debt', () => {
    const data = { ...irenCloudSite.data, interestRate: 10, retrofitCapexPerMW: 1, gpuPaidOffPercent: 50 };
    const result = calculateSiteNetProfit(
      { ...irenCloudSite, data },
      { b300: 100000 },
      {},
      { dcCapexUncoveredPercent: 20, gpuCapexUncoveredPercent: 10 },
    );

    expect(result.steps).toContain('GPU Cash/Dilution Funded: $50.00M × 10% = $5.00M');
    expect(result.steps).toContain('GPU Debt: $50.00M - $5.00M - $0.00M = $45.00M');
    expect(result.steps).toContain('DC Debt: $10.00M - $2.00M = $8.00M');
  });

  it('uses a site GPU Capex % override instead of the model GPU Capex %', () => {
    const data = { ...hyperscalerSite.data, interestRate: 10, prepaymentRevenuePercent: 5, gpuCapexUncoveredPercent: 25 };
    const result = calculateSiteNetProfit(
      { ...hyperscalerSite, data },
      {},
      {},
      { gpuCapexUncoveredPercent: 50 },
    );

    expect(result.steps).toContain('GPU Cash/Dilution Funded (Site Override): $100.00M × 25% = $25.00M');
    expect(result.steps).toContain('GPU Debt: $100.00M - $25.00M - $25.00M = $50.00M');
  });

  it('treats a 0% site override as fully financed and a blank override as the model GPU Capex %', () => {
    const data = { ...irenCloudSite.data, interestRate: 10 };
    const zero = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...data, gpuCapexUncoveredPercent: 0 } },
      { b300: 100000 },
      {},
      { gpuCapexUncoveredPercent: 40 },
    );
    const blank = calculateSiteNetProfit(
      { ...irenCloudSite, data: { ...data, gpuCapexUncoveredPercent: '' } },
      { b300: 100000 },
      {},
      { gpuCapexUncoveredPercent: 40 },
    );

    expect(zero.steps).toContain('GPU Debt: $100.00M - $0.00M = $100.00M');
    expect(blank.steps).toContain('GPU Cash/Dilution Funded: $100.00M × 40% = $40.00M');
    expect(blank.steps).toContain('GPU Debt: $100.00M - $40.00M - $0.00M = $60.00M');
  });

  it('uses a site DC Capex % override instead of the model DC Capex %', () => {
    const data = { ...hyperscalerSite.data, interestRate: 10, dcCostPerMW: 2, dcCapexUncoveredPercent: 50 };
    const result = calculateSiteNetProfit(
      { ...hyperscalerSite, data },
      {},
      {},
      { dcCapexUncoveredPercent: 20 },
    );

    expect(result.steps).toContain('DC Cash/Dilution Funded (Site Override): $20.00M × 50% = $10.00M');
    expect(result.steps).toContain('DC Debt: $20.00M - $10.00M = $10.00M');
  });

  it('does not change colocation profit', () => {
    const funded = calculateSiteNetProfit(colocationSite, {}, {}, { dcCapexUncoveredPercent: 100 });
    expect(funded.netProfit).toBeCloseTo(calculateSiteNetProfit(colocationSite, {}, {}).netProfit);
  });

  it('does not change colocation profit when a site DC Capex % override is set', () => {
    const overridden = calculateSiteNetProfit(
      { ...colocationSite, data: { ...colocationSite.data, dcCapexUncoveredPercent: 100 } },
      {},
      {},
      { dcCapexUncoveredPercent: 30 },
    );
    expect(overridden.netProfit).toBeCloseTo(calculateSiteNetProfit(colocationSite, {}, {}).netProfit);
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
      dcCost: 0,
      gpuCost: 0,
      gpuPrepaymentFunded: 0,
      gpuDebt: 0,
      dcDebt: 0,
      prepaymentExcess: 0,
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

  it('autoscales GPUs from used IT and keeps hyperscaler DC cost on total IT', () => {
    const base = {
      ...hyperscalerSite,
      data: {
        ...hyperscalerSite.data,
        autoscaleGPUs: true,
        autoCalculateRevenue: true,
        hardwareMode: 'gpus',
        defaultDCITLoad: 10,
        gpus: gpus({ b300: 100 }),
        unusedItLoadMW: 0,
        dcCostPerMW: 2,
        interestRate: 10,
      },
    };
    const unused = {
      ...base,
      data: { ...base.data, unusedItLoadMW: 5 },
    };

    expect(getEffectiveGpus(unused.data).b300).toBe(50);
    expect(getEffectiveGpus(base.data).b300).toBe(100);

    const result = calculateSiteNetProfit(unused, { b300: 1000 }, DEFAULT_GPU_HOURLY_RATES);
    expect(result.steps).toContain('DC Debt: $20.00M');
    expect(result.steps).toContain('Unused IT Load: 5.00 MW');
    expect(result.steps).toContain('Used IT Load: 5.00 MW');
  });
});
