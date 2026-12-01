import { gpus } from '../constants/gpus';
import { OFF_SITE_OPERATIONAL_PERCENT, SITE_OPERATIONAL_PERCENT } from '../constants/operational';
import { SITES, SITE_TYPE_DEFAULTS } from '../constants/sites';
import { HOURS_PER_YEAR, getUsedItLoadMW } from './units';

const clone = (value) => JSON.parse(JSON.stringify(value));

export const getMergedPhase = (site, scenarioId) => {
  const phases = site.phases || {};
  const years = Object.keys(phases).map(Number).sort((a, b) => a - b);
  if (years.length === 0) return {};

  const year = Number(scenarioId);
  const applicable = years.filter((phaseYear) => phaseYear <= year);
  const toApply = applicable.length > 0 ? applicable : [years[0]];

  return toApply.reduce((merged, phaseYear) => ({
    ...merged,
    ...phases[phaseYear],
  }), {});
};

export const getEffectiveGpus = (data = {}) => {
  const baseline = gpus(data.gpus);
  if (!data.autoscaleGPUs) return baseline;

  const currentLoad = getUsedItLoadMW(data);
  const defaultLoad = data.defaultDCITLoad || currentLoad;
  const ratio = defaultLoad > 0 ? currentLoad / defaultLoad : 1;

  return Object.fromEntries(
    Object.keys(baseline).map((type) => [type, Math.round((baseline[type] || 0) * ratio)])
  );
};

const gpuTypesForRates = (gpuMap, gpuHourlyRates) => (
  new Set([...Object.keys(gpuMap || {}), ...Object.keys(gpuHourlyRates || {})])
);

export const calculateIrenCloudRevenue = (gpuMap, gpuHourlyRates) => {
  const dollars = [...gpuTypesForRates(gpuMap, gpuHourlyRates)].reduce((sum, type) => (
    sum + ((gpuMap[type] || 0) * (gpuHourlyRates[type] || 0) * HOURS_PER_YEAR)
  ), 0);

  return Math.round(dollars) / 1e6;
};

export const calculateHyperscalerRevenue = (gpuMap, gpuHourlyRates, contractYears = 1) => {
  const dollars = [...gpuTypesForRates(gpuMap, gpuHourlyRates)].reduce((sum, type) => (
    sum + ((gpuMap[type] || 0) * (gpuHourlyRates[type] || 0) * contractYears * HOURS_PER_YEAR)
  ), 0);

  return Math.round(dollars) / 1e6;
};

export const getEffectiveRevenue = (site, gpuHourlyRates) => {
  const data = site.data || {};
  if (!data.autoCalculateRevenue) return data.toplineRevenue || 0;

  const gpuMap = getEffectiveGpus(data);
  if (site.type === 'IREN Cloud') {
    return calculateIrenCloudRevenue(gpuMap, gpuHourlyRates);
  }
  if (site.type === 'Hyperscaler IaaS') {
    return calculateHyperscalerRevenue(gpuMap, gpuHourlyRates, data.contractYears || 1);
  }
  return data.toplineRevenue || 0;
};

export const buildScenarioSites = (scenarioId) => {
  const year = String(scenarioId);

  return SITES.map((site) => {
    const operational = SITE_OPERATIONAL_PERCENT[site.id]?.[year];
    const enabled = operational != null;
    const operationalPercent = enabled ? operational : (OFF_SITE_OPERATIONAL_PERCENT[site.id] ?? 100);
    const phase = getMergedPhase(site, year);
    const typeDefaults = SITE_TYPE_DEFAULTS[site.type] || {};
    const { id, name, type, phases, ...siteFields } = site;
    const pue = phase.pue ?? siteFields.pue ?? typeDefaults.pue ?? 1;
    const sizeMW = phase.sizeMW ?? 0;
    const itLoad = sizeMW / pue;
    const unusedItLoadMW = phase.unusedItLoadMW ?? siteFields.unusedItLoadMW ?? typeDefaults.unusedItLoadMW ?? 0;
    const gpuMap = gpus(phase.gpus || {});

    const data = {
      ...typeDefaults,
      ...siteFields,
      ...phase,
      loadInputMode: 'total',
      sizeValue: sizeMW,
      sizeUnit: 'MW',
      itLoad,
      itLoadUnit: 'MW',
      pue,
      unusedItLoadMW,
      gpus: clone(gpuMap),
      defaultDCITLoad: Math.max(0, itLoad - unusedItLoadMW),
      operationalPercent,
    };
    delete data.sizeMW;

    return {
      id,
      name,
      type,
      enabled,
      accordionOpen: true,
      data: clone(data),
    };
  });
};
