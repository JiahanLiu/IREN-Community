export const SCENARIO_YEARS = ['2025', '2026', '2027', '2028', '2029', '2030'];

// Percentage of Year Operational (%) per site and scenario year.
// null = site is off that year (excluded from revenue, earnings, MWs Active).
// 0 = site is on but not earning yet (still counts toward MWs Active).
export const SITE_OPERATIONAL_PERCENT = {
  'prince-george':            { 2025: 1.5,  2026: 85,   2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'mackenzie':                { 2025: null, 2026: 4.1,  2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'canal-flats':              { 2025: null, 2026: null, 2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'horizon-1-4':              { 2025: null, 2026: 9.4,  2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'horizon-5-6':              { 2025: null, 2026: null, 2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'childress-block-7-nvidia': { 2025: null, 2026: 0,    2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'childress-block-8-10':     { 2025: null, 2026: 2.7,  2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'sw1':                      { 2025: null, 2026: null, 2027: 100,  2028: 100,  2029: 100,  2030: 100 },
  'sw2':                      { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 100,  2030: 100 },
  'oklahoma':                 { 2025: null, 2026: null, 2027: null, 2028: null, 2029: 100,  2030: 100 },
  'nostrum-group':            { 2025: null, 2026: null, 2027: null, 2028: null, 2029: null, 2030: 100 },
  'kiowa':                    { 2025: null, 2026: null, 2027: null, 2028: null, 2029: null, 2030: 100 },
};
