import { fillGpus, gpus } from './gpus';

export const SITE_TYPE_DEFAULTS = {
  Colocation: {
    loadInputMode: 'total',
    sizeUnit: 'MW',
    itLoadUnit: 'MW',
    pue: 1.5,
    revenuePerMW: 1.83,
    dcCostPerMW: 15,
    dcLifetime: 20,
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
    dcCostPerMW: 15,
    dcLifetime: 20,
    prepaymentPercent: 20,
    interestRate: 7,
    debtYears: 5,
    residualValue: 0,
    autoscaleGPUs: true,
    autoCalculateRevenue: true,
    operationalPercent: 100,
  },
  'IREN Cloud': {
    loadInputMode: 'total',
    sizeUnit: 'MW',
    itLoadUnit: 'MW',
    pue: 1.1,
    ebitdaMargin: 85,
    dcType: 'retrofit',
    retrofitCapexPerMW: 3.2,
    dcLifetime: 20,
    autoscaleGPUs: true,
    gpuPaidOffPercent: 0,
    gpuUsefulLife: 5,
    debtPercent: 80,
    interestRate: 7,
    debtYears: 5,
    residualValue: 0,
    autoCalculateRevenue: true,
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
    sizeValue: 100,
    itLoad: 66.67,
    gpus: gpus(),
    toplineRevenue: 1000,
    hardwareMode: 'total',
    totalHardwareCost: 1000,
    autoCalculateRevenue: false,
  },
  'IREN Cloud': {
    ...SITE_TYPE_DEFAULTS['IREN Cloud'],
    sizeValue: 50,
    itLoad: 45.45,
    retrofitCapexPerMW: 0,
    gpus: gpus({ b300: 9500, b200: 9600, mi350x: 1100, gb300: 1200 }),
    defaultDCITLoad: 50 / 1.1,
    toplineRevenue: 500,
  },
};

export const SITES = [
  {
    id: 'prince-george',
    name: 'Prince George',
    type: 'IREN Cloud',
    pue: 1.1,
    gpuPaidOffPercent: 25,
    phases: {
      2025: {
        sizeMW: 50,
        gpus: gpus({ b300: 9500, b200: 9600, mi350x: 1100, gb300: 1200 }),
      },
    },
  },
  {
    id: 'mackenzie',
    name: 'Mackenzie',
    type: 'IREN Cloud',
    pue: 1.1,
    phases: {
      2025: {
        sizeMW: 80,
        gpus: gpus({ b300: 13818, b200: 13964, mi350x: 1600, gb300: 1745 }),
      },
      2026: {
        gpus: gpus({ b3002026: 33333 }),
      },
    },
  },
  {
    id: 'canal-flats',
    name: 'Canal Flats',
    type: 'IREN Cloud',
    pue: 1.1,
    phases: {
      2025: {
        sizeMW: 30,
        gpus: gpus({ b300: 5182, b200: 5236, mi350x: 600, gb300: 655 }),
      },
      2027: {
        gpus: gpus({ gb3002027: 12545 }),
      },
    },
  },
  {
    id: 'horizon-1-4',
    name: 'Horizon 1-4',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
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
    phases: {
      2025: {
        sizeMW: 150,
        gpus: fillGpus('veraRubin2027', 100),
      },
    },
  },
  {
    id: 'childress-block-7-nvidia',
    name: 'Childress Block 7 Nvidia',
    type: 'IREN Cloud',
    pue: 1.375,
    phases: {
      2025: {
        sizeMW: 20,
        gpus: gpus({ b3002026: 6666 }),
      },
      2027: {
        sizeMW: 75,
        gpus: gpus({ b3002026: 25000 }),
      },
    },
  },
  {
    id: 'childress-block-8-10',
    name: 'Childress Block 8-10',
    type: 'IREN Cloud',
    pue: 1.375,
    phases: {
      2025: {
        sizeMW: 225,
        gpus: gpus({ b3002027: 75000 }),
      },
    },
  },
  {
    id: 'sw1',
    name: 'SW1',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2025: {
        sizeMW: 300,
        gpus: fillGpus('veraRubin2027', 200),
      },
      2028: {
        sizeMW: 1400,
        gpus: fillGpus('veraRubin2027', 1400 / 1.5),
      },
    },
  },
  {
    id: 'sw2',
    name: 'SW2',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2025: {
        sizeMW: 600,
        gpus: fillGpus('veraRubin2027', 400),
      },
    },
  },
  {
    id: 'oklahoma',
    name: 'Oklahoma',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2025: {
        sizeMW: 300,
        gpus: gpus({ msftGb3002025: 92000 }),
      },
      2029: {
        sizeMW: 1000,
        gpus: fillGpus('veraRubin2027', 1000 / 1.5),
      },
    },
  },
  {
    id: 'nostrum-group',
    name: 'Nostrum Group',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2025: {
        sizeMW: 490,
        gpus: fillGpus('veraRubin2027', 490 / 1.5),
      },
    },
  },
  {
    id: 'kiowa',
    name: 'Kiowa',
    type: 'Hyperscaler IaaS',
    pue: 1.5,
    phases: {
      2025: {
        sizeMW: 1200,
        gpus: fillGpus('veraRubin2027', 800),
      },
    },
  },
];
