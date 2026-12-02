import { describe, expect, it } from 'vitest';
import { DEFAULT_GPU_HOURLY_RATES, DEFAULT_GPU_PRICES, GPU_KEYS, GPU_TYPES } from '../constants/gpus';
import { SCENARIO_YEARS, SITE_OPERATIONAL_PERCENT } from '../constants/operational';
import { SITE_TYPE_DEFAULTS, SITES } from '../constants/sites';
import { buildScenarioSites, getEffectiveRevenue, getMergedPhase } from '../model/siteData';
import { calculateSiteNetProfit } from '../model/siteProfit';

describe('operational table', () => {
  it('has the same site ids as SITES', () => {
    expect(Object.keys(SITE_OPERATIONAL_PERCENT).sort()).toEqual(
      SITES.map((site) => site.id).sort()
    );
  });

  it('has a null or 0-100 value for every site and year', () => {
    SITES.forEach((site) => {
      const row = SITE_OPERATIONAL_PERCENT[site.id];
      expect(Object.keys(row).sort()).toEqual([...SCENARIO_YEARS].sort());
      SCENARIO_YEARS.forEach((year) => {
        const value = row[year];
        if (value === null) return;
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      });
    });
  });

  it('keeps off sites disabled and uses their off-year operational %', () => {
    const byId = (year, id) => buildScenarioSites(year).find((site) => site.id === id);

    const mackenzie2025 = byId('2025', 'mackenzie');
    expect(mackenzie2025.enabled).toBe(false);
    expect(mackenzie2025.data.operationalPercent).toBe(0);
    expect(mackenzie2025.data.gpus.b3002026).toBe(33333);

    const canalFlats2026 = byId('2026', 'canal-flats');
    expect(canalFlats2026.enabled).toBe(false);
    expect(canalFlats2026.data.operationalPercent).toBe(0);
    expect(canalFlats2026.data.gpus.gb3002027).toBe(12500);

    expect(byId('2025', 'horizon-5-6').data.operationalPercent).toBe(100);
  });
});

describe('hyperscaler prepayment', () => {
  it('defaults to 25% of revenue and keeps Horizon 1-4 at 20%', () => {
    const byId = (year, id) => buildScenarioSites(year).find((site) => site.id === id);

    expect(SITE_TYPE_DEFAULTS['Hyperscaler IaaS'].prepaymentMode).toBe('revenue');
    expect(SITE_TYPE_DEFAULTS['Hyperscaler IaaS'].prepaymentRevenuePercent).toBe(25);
    expect(SITE_TYPE_DEFAULTS['Hyperscaler IaaS'].prepaymentGpuPercent).toBe(50);
    expect(byId('2027', 'horizon-1-4').data.prepaymentRevenuePercent).toBe(20);
    expect(byId('2027', 'horizon-5-6').data.prepaymentRevenuePercent).toBe(25);
    expect(byId('2027', 'sw1-block-1').data.prepaymentRevenuePercent).toBe(25);
  });
});

describe('IREN Cloud prepayment and already-paid DC', () => {
  it('defaults to 50% of GPU cost, keeps PG Air at 0%, and sets already-paid DC percents', () => {
    const byId = (year, id) => buildScenarioSites(year).find((site) => site.id === id);

    expect(SITE_TYPE_DEFAULTS['IREN Cloud'].prepaymentMode).toBe('gpu');
    expect(SITE_TYPE_DEFAULTS['IREN Cloud'].prepaymentGpuPercent).toBe(50);
    expect(byId('2027', 'prince-george-air-cooled').data.prepaymentGpuPercent).toBe(0);
    expect(byId('2027', 'prince-george-liquid-cooled').data.prepaymentGpuPercent).toBe(50);
    expect(byId('2026', 'horizon-1-4').data.dcCapexPaidPercent).toBe(100);
    expect(byId('2026', 'mackenzie').data.dcCapexPaidPercent).toBe(100);
    expect(byId('2026', 'childress-hall-1-3').data.dcCapexPaidPercent).toBe(100);
    expect(byId('2027', 'horizon-5-6').data.dcCapexPaidPercent).toBe(25);
    expect(byId('2027', 'childress-hall-4-6-nvidia').data.dcCapexPaidPercent).toBe(25);
    expect(byId('2027', 'sw1-block-1').data.dcCapexPaidPercent).toBe(12.5);
  });
});

describe('GPU types', () => {
  it('has a positive price, hourly rate, and density for every GPU', () => {
    GPU_KEYS.forEach((key) => {
      const gpu = GPU_TYPES[key];
      expect(gpu.price).toBeGreaterThan(0);
      expect(gpu.hourlyRate).toBeGreaterThan(0);
      expect(gpu.gpusPerMW).toBeGreaterThan(0);
      expect(gpu.name).toBeTruthy();
    });
  });

  it('only uses known GPU keys in site phases', () => {
    SITES.forEach((site) => {
      Object.values(site.phases || {}).forEach((phase) => {
        Object.keys(phase.gpus || {}).forEach((gpuType) => {
          expect(GPU_KEYS).toContain(gpuType);
        });
      });
    });
  });

  it('keeps B300 - 2026 unit price at 1.15x B200 - 2026', () => {
    expect(GPU_TYPES.b3002026.price / GPU_TYPES.b2002026.price).toBeCloseTo(1.15, 6);
  });

  it('fills Childress Hall 4-6 with B200 - 2026 at $680M ARR', () => {
    const site = buildScenarioSites('2028').find((s) => s.id === 'childress-hall-4-6-nvidia');
    expect(site.data.gpus.b2002026).toBe(22609);
    expect(site.data.gpus.b3002026).toBe(0);
    expect(getEffectiveRevenue(site, DEFAULT_GPU_HOURLY_RATES)).toBeCloseTo(680, 6);
  });
});

describe('site GPUs across years', () => {
  it('keeps the same GPU counts and size in every scenario year', () => {
    const firstById = Object.fromEntries(
      buildScenarioSites(SCENARIO_YEARS[0]).map((site) => [site.id, site])
    );

    SCENARIO_YEARS.slice(1).forEach((year) => {
      buildScenarioSites(year).forEach((site) => {
        const first = firstById[site.id];
        expect(site.data.gpus).toEqual(first.data.gpus);
        expect(site.data.sizeValue).toBe(first.data.sizeValue);
      });
    });
  });
});

describe('GPU financing overrides', () => {
  const gpuDebt = (siteId, modelGpuCapexUncoveredPercent) => {
    const site = buildScenarioSites('2027').find((s) => s.id === siteId);
    const result = calculateSiteNetProfit(site, DEFAULT_GPU_PRICES, DEFAULT_GPU_HOURLY_RATES, {
      gpuCapexUncoveredPercent: modelGpuCapexUncoveredPercent,
    });
    return Number(result.steps.find((step) => step.startsWith('GPU Debt:')).match(/= \$([0-9.]+)M$/)[1]);
  };

  it.each([0, 10])('finances Horizon 1-4 GPUs with $3.65B of debt at a %s%% model GPU Capex %%', (percent) => {
    expect(gpuDebt('horizon-1-4', percent)).toBeCloseTo(3650, 2);
  });

  it('finances $349.7M of Prince George GPUs at a 0% model GPU Capex % after Liquid Cooled prepays 50%', () => {
    const financed = gpuDebt('prince-george-air-cooled', 0) + gpuDebt('prince-george-liquid-cooled', 0);
    expect(financed).toBeCloseTo(349.7, 1);
  });

  it.each([0, 10])('keeps Prince George - Air Cooled GPU debt at $301.6M at a %s%% model GPU Capex %%', (percent) => {
    expect(gpuDebt('prince-george-air-cooled', percent)).toBeCloseTo(301.6, 1);
  });
});

describe('phase merge', () => {
  const fakeSite = {
    phases: {
      2025: { sizeMW: 10, gpus: { a: 1 } },
      2027: { gpus: { b: 2 } },
      2028: { sizeMW: 20 },
    },
  };

  it('uses the first phase for years before the first phase', () => {
    expect(getMergedPhase(fakeSite, '2024')).toEqual({ sizeMW: 10, gpus: { a: 1 } });
  });

  it('keeps earlier fields and replaces a later gpus map', () => {
    expect(getMergedPhase(fakeSite, '2026')).toEqual({ sizeMW: 10, gpus: { a: 1 } });
    expect(getMergedPhase(fakeSite, '2027')).toEqual({ sizeMW: 10, gpus: { b: 2 } });
    expect(getMergedPhase(fakeSite, '2028')).toEqual({ sizeMW: 20, gpus: { b: 2 } });
  });
});

describe('buildScenarioSites isolation', () => {
  it('does not share site data objects across builds or sites', () => {
    const first = buildScenarioSites('2027');
    const second = buildScenarioSites('2027');

    first[0].data.operationalPercent = 1;
    first[0].data.gpus.b300 = 1;
    first[1].data.operationalPercent = 2;

    expect(second[0].data.operationalPercent).toBe(100);
    expect(second[0].data.gpus.b300).not.toBe(1);
    expect(first[1].data.operationalPercent).toBe(2);
    expect(first[0].data).not.toBe(first[1].data);
  });
});
