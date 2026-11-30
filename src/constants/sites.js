import { fillGpus, gpus } from './gpus';

export const SITE_TYPE_DEFAULTS = {
  Colocation: {
    loadInputMode: 'total',
    sizeUnit: 'MW',
    itLoadUnit: 'MW',
    pue: 1.5,
    revenuePerMW: 1.83,
    dcCostPerMW: 20,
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
    dcCostPerMW: 20,
    dcLifetime: 20,
    prepaymentPercent: 25,
    interestRate: 7.5,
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
    retrofitCapexPerMW: 5,
    dcLifetime: 20,
    autoscaleGPUs: true,
    gpuPaidOffPercent: 0,
    gpuUsefulLife: 5,
    debtPercent: 80,
    prepaymentPercent: 0,
    interestRate: 9,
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

export const SITES = [
  {
    id: 'prince-george',
    name: 'Prince George',
    type: 'IREN Cloud',
    pue: 1.1,
    gpuPaidOffPercent: 25,
    interestRate: 7,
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
    interestRate: 9,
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
    retrofitCapexPerMW: 15,
    interestRate: 9,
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
    id: 'childress-block-7-nvidia',
    name: 'Childress Block 7 Nvidia',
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
        sizeMW: 75,
        gpus: gpus({ b3002026: 25000 }),
      },
    },
  },
  {
    id: 'childress-block-8',
    name: 'Childress Block 8',
    type: 'IREN Cloud',
    pue: 1.375,
    retrofitCapexPerMW: 8,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 75,
        gpus: gpus({ b3002026: 25000 }),
      },
    },
  },
  {
    id: 'childress-block-9-10',
    name: 'Childress Block 9-10',
    type: 'IREN Cloud',
    pue: 1.375,
    retrofitCapexPerMW: 8,
    interestRate: 9,
    phases: {
      2025: {
        sizeMW: 150,
        gpus: gpus({ b3002027: 50000 }),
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
