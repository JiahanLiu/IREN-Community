import { GPU_TYPES, fillGpus, gpus } from './gpus';

export const SITE_TYPE_DEFAULTS = {
  Colocation: {
    loadInputMode: 'total',
    sizeUnit: 'MW',
    itLoadUnit: 'MW',
    pue: 1.5,
    revenuePerMW: 1.83,
    dcCostPerMW: 20,
    dcLifetime: 20,
    unusedItLoadMW: 0,
    operationalPercent: 100,
  },
  'Hyperscaler IaaS': {
    loadInputMode: 'total',
    sizeUnit: 'MW',
    itLoadUnit: 'MW',
    pue: 1.5,
    contractYears: 5,
    ebitdaMargin: 85,
    hardwareMode: 'gpus',
    totalHardwareCost: 0,
    dcCostPerMW: 20,
    dcLifetime: 20,
    prepaymentPercent: 25,
    interestRate: 7.5,
    debtYears: 5,
    residualValue: 0,
    autoscaleGPUs: true,
    autoCalculateRevenue: true,
    unusedItLoadMW: 0,
    operationalPercent: 100,
  },
  'IREN Cloud': {
    loadInputMode: 'total',
    sizeUnit: 'MW',
    itLoadUnit: 'MW',
    pue: 1.1,
    ebitdaMargin: 85,
    dcType: 'retrofit',
    retrofitCapexPerMW: 5,
    dcLifetime: 20,
    autoscaleGPUs: true,
    gpuPaidOffPercent: 0,
    gpuUsefulLife: 5,
    prepaymentPercent: 0,
    interestRate: 9,
    debtYears: 5,
    residualValue: 0,
    autoCalculateRevenue: true,
    unusedItLoadMW: 0,
    operationalPercent: 100,
  },
};

export const NEW_SITE_DATA = {
  Colocation: {
    ...SITE_TYPE_DEFAULTS.Colocation,
    sizeValue: 100,
    itLoad: 66.67,
  },
  'Hyperscaler IaaS': {
    ...SITE_TYPE_DEFAULTS['Hyperscaler IaaS'],
    sizeValue: 300,
    itLoad: 200,
    gpus: fillGpus('veraRubin2027', 200),
    defaultDCITLoad: 200,
  },
  'IREN Cloud': {
    ...SITE_TYPE_DEFAULTS['IREN Cloud'],
    sizeValue: 50,
    itLoad: 45.45,
    retrofitCapexPerMW: 0,
    gpus: fillGpus('b3002027', 50 / 1.1),
    defaultDCITLoad: 50 / 1.1,
  },
};

const gpuCostFromCounts = (counts) =>
  Object.entries(counts).reduce((sum, [type, count]) => (
    sum + (count || 0) * (GPU_TYPES[type]?.price || 0) / 1e6
  ), 0);

const paidOffPercent = (gpuCost, financed) =>
  gpuCost > 0 ? 100 * (1 - financed / gpuCost) : 0;

// $397.8M of GPU financing is allocated to Liquid Cooled first, then Air Cooled.
const PG_GPU_FINANCED = 397.8;
const PG_AIR_GPUS = { b200: 9700, b300: 9400, mi350x: 1100 };
const PG_LIQUID_GPUS = { gb3002026: 1200 };
const PG_LIQUID_GPU_COST = gpuCostFromCounts(PG_LIQUID_GPUS);
const PG_AIR_GPU_COST = gpuCostFromCounts(PG_AIR_GPUS);
const PG_LIQUID_FINANCED = Math.min(PG_GPU_FINANCED, PG_LIQUID_GPU_COST);
const PG_AIR_FINANCED = PG_GPU_FINANCED - PG_LIQUID_FINANCED;

export const SITES = [
  {
    id: 'prince-george-air-cooled',
    name: 'Prince George - Air Cooled',
    type: 'IREN Cloud',
    pue: 1.1,
    gpuPaidOffPercent: paidOffPercent(PG_AIR_GPU_COST, PG_AIR_FINANCED),
    interestRate: 7,
    phases: {
      2025: {
        sizeMW: 47,
        gpus: gpus(PG_AIR_GPUS),
      },
    },
  },
  {
    id: 'prince-george-liquid-cooled',
    name: 'Prince George - Liquid Cooled',
    type: 'IREN Cloud',
    pue: 1.1,
    gpuPaidOffPercent: paidOffPercent(PG_LIQUID_GPU_COST, PG_LIQUID_FINANCED),
    interestRate: 7,
    phases: {
      2025: {
        sizeMW: 3,
        gpus: gpus(PG_LIQUID_GPUS),
      },
    },
  },
  {
    id: 'mackenzie',
    name: 'Mackenzie',
    type: 'IREN Cloud',
    pue: 1.1,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 80,
        gpus: gpus({ b3002026: 33333 }),
      },
    },
  },
  {
    id: 'canal-flats',
    name: 'Canal Flats',
    type: 'IREN Cloud',
    pue: 1.1,
    retrofitCapexPerMW: 15,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 30,
        gpus: gpus({ gb3002027: 12500 }),
      },
    },
  },
  {
    id: 'horizon-1-4',
    name: 'Horizon 1-4',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    unusedItLoadMW: 300 / 1.5 - 76000 / GPU_TYPES.msftGb3002025.gpusPerMW,
    dcCostPerMW: 15,
    prepaymentPercent: 20,
    interestRate: 6,
    phases: {
      2025: {
        sizeMW: 300,
        gpus: gpus({ msftGb3002025: 76000 }),
      },
    },
  },
  {
    id: 'horizon-5-6',
    name: 'Horizon 5-6',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    dcCostPerMW: 18,
    interestRate: 7.5,
    phases: {
      2025: {
        sizeMW: 150,
        gpus: fillGpus('veraRubin2027', 100),
      },
    },
  },
  {
    id: 'childress-hall-1-3',
    name: 'Childress Hall 1-3',
    type: 'IREN Cloud',
    pue: 1.375,
    retrofitCapexPerMW: 8,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 60,
        gpus: gpus({ b3002026: 20000 }),
      },
    },
  },
  {
    id: 'childress-hall-4-6-nvidia',
    name: 'Childress Hall 4-6 Nvidia',
    type: 'IREN Cloud',
    pue: 1.375,
    retrofitCapexPerMW: 8,
    interestRate: 7.5,
    phases: {
      2025: {
        sizeMW: 20,
        gpus: gpus({ b3002026: 6666 }),
      },
      2027: {
        sizeMW: 60,
        gpus: gpus({ b3002026: 20000 }),
      },
    },
  },
  {
    id: 'childress-hall-7-9',
    name: 'Childress Hall 7-9',
    type: 'IREN Cloud',
    pue: 1.375,
    retrofitCapexPerMW: 8,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 60,
        gpus: gpus({ b3002027: 20000 }),
      },
    },
  },
  {
    id: 'childress-hall-10-15',
    name: 'Childress Hall 10-15',
    type: 'IREN Cloud',
    pue: 1.375,
    retrofitCapexPerMW: 8,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 120,
        gpus: gpus({ b3002027: 40000 }),
      },
    },
  },
  {
    id: 'sw1-block-1',
    name: 'SW1 Block 1 - 2027',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2027: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'sw1-block-2',
    name: 'SW1 Block 2 - 2028',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2028: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'sw1-block-3',
    name: 'SW1 Block 3 - 2029',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2029: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'sw1-block-4',
    name: 'SW1 Block 4 - 2030',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2030: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'sw2-block-1',
    name: 'SW2 Block 1 - 2028',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2028: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'sw2-block-2',
    name: 'SW2 Block 2 - 2029',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2029: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'bundey-block-1',
    name: 'Bundey Block 1 - 2028',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2028: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'bundey-block-2',
    name: 'Bundey Block 2 - 2029',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2029: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'bundey-block-3',
    name: 'Bundey Block 3 - 2030',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2030: {
        sizeMW: 200,
        gpus: fillGpus('veraRubin2027', 200 / 1.5),
      },
    },
  },
  {
    id: 'nostrum-group-block-1',
    name: 'Nostrum Group Block 1 - 2028',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2028: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'nostrum-group-block-2',
    name: 'Nostrum Group Block 2 - 2029',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2029: {
        sizeMW: 190,
        gpus: fillGpus('veraRubin2027', 190 / 1.5),
      },
    },
  },
  {
    id: 'kiowa-block-1',
    name: 'Kiowa Block 1 - 2028',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2028: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'kiowa-block-2',
    name: 'Kiowa Block 2 - 2029',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2029: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
  {
    id: 'kiowa-block-3',
    name: 'Kiowa Block 3 - 2030',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2030: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
    },
  },
];
