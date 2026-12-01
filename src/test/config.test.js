import { describe, expect, it } from 'vitest';
import { GPU_KEYS, GPU_TYPES } from '../constants/gpus';
import { SCENARIO_YEARS, SITE_OPERATIONAL_PERCENT } from '../constants/operational';
import { SITES } from '../constants/sites';
import { buildScenarioSites, getMergedPhase } from '../model/siteData';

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
