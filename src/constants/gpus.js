import { HOURS_PER_YEAR } from '../model/units';

const hourlyRateForRevenuePerMW = (revenuePerMW, gpusPerMW) =>
  (revenuePerMW * 1e6) / (gpusPerMW * HOURS_PER_YEAR);

// Prince George - Air Cooled: $500M ARR / multiplier-weighted B200, B300, MI350X GPU-hours.
const BASE_HOURLY_RATE = 500000000 / ((9700 * 3.08 + 9400 * 3.85 + 1100 * 2.91) * HOURS_PER_YEAR);
// Horizon 1-4: $1.94B / 365 / 76000 GPUs / 24 hours
const MSFT_GB300_HOURLY_RATE = 1940000000 / 365 / 76000 / 24;
// Mackenzie and Childress Hall 1-3: $0.68B ARR / 20000 GPUs / 8760 hours
const B300_2026_HOURLY_RATE = 680000000 / (20000 * HOURS_PER_YEAR);
const B300_2026_PRICE = 70000;

const B300_GPUS_PER_MW = 458.33;
const GB300_GPUS_PER_MW = B300_GPUS_PER_MW;
const B200_GPUS_PER_MW = 518.13; // 1000 / 1.93 kW per GPU (ancillary included)
const VERA_RUBIN_GPUS_PER_MW = 303; // GIGABYTE/Schneider Rubin design
// Childress Hall 4-6 Nvidia: $0.68B ARR / B200 GPUs filling 60 MW at 1.375 PUE (rounded down) / 8760 hours
const B200_2026_HOURLY_RATE = 680000000 / (Math.floor((60 / 1.375) * B200_GPUS_PER_MW) * HOURS_PER_YEAR);

// Key = type + pricing year, newest pricing year first.
// price: $/GPU. hourlyRate: $/GPU-hr. gpusPerMW: GPUs per MW of IT load.
export const GPU_TYPES = {
  veraRubin2027: {
    name: 'Vera Rubin - 2027 Pricing',
    price: 115000,
    gpusPerMW: VERA_RUBIN_GPUS_PER_MW,
    hourlyRate: hourlyRateForRevenuePerMW(25, VERA_RUBIN_GPUS_PER_MW),
  },
  gb3002027: {
    name: 'GB300 - 2027 Pricing',
    price: 80000,
    gpusPerMW: GB300_GPUS_PER_MW,
    hourlyRate: hourlyRateForRevenuePerMW(22, GB300_GPUS_PER_MW),
  },
  b3002027: {
    name: 'B300 - 2027 Pricing',
    price: 75000,
    gpusPerMW: B300_GPUS_PER_MW,
    hourlyRate: hourlyRateForRevenuePerMW(22, B300_GPUS_PER_MW),
  },
  gb3002026: {
    name: 'GB300 - 2026 Pricing',
    price: 80167,
    gpusPerMW: GB300_GPUS_PER_MW,
    hourlyRate: hourlyRateForRevenuePerMW(15.58, GB300_GPUS_PER_MW),
  },
  b3002026: {
    name: 'B300 - 2026 Pricing',
    price: B300_2026_PRICE,
    gpusPerMW: B300_GPUS_PER_MW,
    hourlyRate: B300_2026_HOURLY_RATE,
  },
  b2002026: {
    name: 'B200 - 2026 Pricing',
    price: Math.floor((B300_2026_PRICE / 1.15) * 100) / 100,
    gpusPerMW: B200_GPUS_PER_MW,
    hourlyRate: B200_2026_HOURLY_RATE,
  },
  msftGb3002025: {
    name: 'MSFT GB300 - 2025 Pricing',
    price: 76315.78,
    gpusPerMW: GB300_GPUS_PER_MW,
    hourlyRate: MSFT_GB300_HOURLY_RATE,
  },
  b300: {
    name: 'B300 - 2025 Pricing',
    price: 61117.21,
    gpusPerMW: B300_GPUS_PER_MW,
    hourlyRate: BASE_HOURLY_RATE * 3.85,
  },
  b200: {
    name: 'B200 - 2025 Pricing',
    price: 45952.38,
    gpusPerMW: B200_GPUS_PER_MW,
    hourlyRate: BASE_HOURLY_RATE * 3.08,
  },
  mi350x: {
    name: 'MI350X - 2025 Pricing',
    price: 42788.92,
    gpusPerMW: B200_GPUS_PER_MW,
    hourlyRate: BASE_HOURLY_RATE * 2.91,
  },
};

export const GPU_KEYS = Object.keys(GPU_TYPES);

export const GPU_DISPLAY_NAMES = Object.fromEntries(
  GPU_KEYS.map((key) => [key, GPU_TYPES[key].name])
);

export const DEFAULT_GPU_PRICES = Object.fromEntries(
  GPU_KEYS.map((key) => [key, GPU_TYPES[key].price])
);

export const DEFAULT_GPU_HOURLY_RATES = Object.fromEntries(
  GPU_KEYS.map((key) => [key, GPU_TYPES[key].hourlyRate])
);

export const DEFAULT_GPUS_PER_MW_IT = Object.fromEntries(
  GPU_KEYS.map((key) => [key, GPU_TYPES[key].gpusPerMW])
);

export const emptyGpus = () => Object.fromEntries(GPU_KEYS.map((key) => [key, 0]));

export const gpus = (counts = {}) => ({ ...emptyGpus(), ...counts });

export const fillGpus = (gpuType, itLoadMW) =>
  gpus({ [gpuType]: Math.round(itLoadMW * GPU_TYPES[gpuType].gpusPerMW) });
