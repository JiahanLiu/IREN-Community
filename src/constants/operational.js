export const SCENARIO_YEARS = ['2025', '2026', '2027', '2028', '2029', '2030'];

// Percentage of Year Operational (%) per site and scenario year.
// null = site is off that year (excluded from revenue, earnings, MWs Active (IT)).
// 0 = site is on but not earning yet (still counts toward MWs Active (IT)).
export const SITE_OPERATIONAL_PERCENT = {
  'prince-george-air-cooled':    { 2025: 1.5,  2026: 85,   2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'prince-george-liquid-cooled': { 2025: null, 2026: null, 2027: 20,   2028: 100,  2029: 100,  2030: 100 },
  'mackenzie':                   { 2025: null, 2026: 4.1,  2027: 95.8, 2028: 100,  2029: 100,  2030: 100 },
  'canal-flats':                 { 2025: null, 2026: null, 2027: 20,   2028: 100,  2029: 100,  2030: 100 },
  'horizon-1-4':                 { 2025: null, 2026: 9.4,  2027: 87.5, 2028: 100,  2029: 100,  2030: 100 },
  'horizon-5-6':                 { 2025: null, 2026: null, 2027: 45,   2028: 100,  2029: 100,  2030: 100 },
  'childress-hall-1-3':          { 2025: null, 2026: 8.1,  2027: 91.6, 2028: 100,  2029: 100,  2030: 100 },
  'childress-hall-4-6-nvidia':   { 2025: null, 2026: null, 2027: 70,   2028: 100,  2029: 100,  2030: 100 },
  'childress-hall-7-9':          { 2025: null, 2026: null, 2027: 65,   2028: 100,  2029: 100,  2030: 100 },
  'childress-hall-10-15':        { 2025: null, 2026: null, 2027: 35,   2028: 100,  2029: 100,  2030: 100 },
  'sw1-block-1':                 { 2025: null, 2026: null, 2027: 20,   2028: 100,  2029: 100,  2030: 100 },
  'sw1-block-2':                 { 2025: null, 2026: null, 2027: null, 2028: 20,   2029: 100,  2030: 100 },
  'sw1-block-3':                 { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 20,   2030: 100 },
  'sw1-block-4':                 { 2025: null, 2026: null, 2027: null, 2028: null, 2029: null, 2030: 20  },
  'sw2-block-1':                 { 2025: null, 2026: null, 2027: null, 2028: 20,   2029: 100,  2030: 100 },
  'sw2-block-2':                 { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 20,   2030: 100 },
  'bundey-block-1':              { 2025: null, 2026: null, 2027: null, 2028: 20,   2029: 100,  2030: 100 },
  'bundey-block-2':              { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 20,   2030: 100 },
  'bundey-block-3':              { 2025: null, 2026: null, 2027: null, 2028: null, 2029: null, 2030: 20  },
  'nostrum-group-block-1':       { 2025: null, 2026: null, 2027: null, 2028: 20,   2029: 100,  2030: 100 },
  'nostrum-group-block-2':       { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 20,   2030: 100 },
  'kiowa-block-1':               { 2025: null, 2026: null, 2027: null, 2028: 20,   2029: 100,  2030: 100 },
  'kiowa-block-2':               { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 20,   2030: 100 },
  'kiowa-block-3':               { 2025: null, 2026: null, 2027: null, 2028: null, 2029: null, 2030: 20  },
};

// Percentage of Year Operational (%) shown when an off (null) site is toggled on. Default is 100.
export const OFF_SITE_OPERATIONAL_PERCENT = {
  'mackenzie': 0,
  'canal-flats': 0,
};
