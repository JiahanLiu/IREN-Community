export const SHARES_OUTSTANDING = 424.357381;
export const PREPAID_FORWARD_SHARES = 8.8179 + 5.701203;
export const DEFAULT_STARTING_CASH = 4150;
export const DILUTION_START_YEAR = '2026';
// Only December is left in CY2026, so it funds that share of next year's uncovered capex.
export const START_YEAR_REMAINING_MONTHS = 1;
export const LAST_MODELED_YEAR = '2030';
export const DEFAULT_DC_CAPEX_UNCOVERED_PERCENT = 30;
export const DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT = 0;
export const DC_CAPEX_ONLINE_YEAR_PERCENT = 70;
export const DC_ABF_START_YEAR = '2027';
export const DC_ABF_ADVANCE_PERCENT = 70;
export const DC_ABF_SAME_YEAR_OPERATIONAL_PERCENT = 50;
// Share of a year's positive net profit that can pay that year's capex before shares are issued.
export const CAPEX_PROFIT_PERCENT = 50;
// $/share. A price below this, including a negative one, counts as this in the
// average of last year's and this year's price used for capex and negative-cash raises.
export const DILUTION_PRICE_FLOOR = 1;
// $/share. Replaces the modeled dilution price for capex and negative-cash shares in these years.
// CY2026: average gross ATM price through Oct 30, 2026: $380.022M (Jan–Mar) + $2,112.035M (Apr–Jun)
// + ~$548M (Jul–Sep) + ~$630M (Oct) for 76,806,302 shares.
export const ACTUAL_DILUTION_PRICES = {
  '2026': (380.022 + 2112.035 + 548 + 630) / 76.806302,
};
// $M of actual funding that year, shown in that year's full-year capex breakdown only.
// Already reflected in starting cash and the share count, so the model does not use it.
// gpuFinancing: the three major GPU facilities disclosed for CY2026.
export const ACTUAL_CAPEX_FUNDING = {
  '2026': {
    gpuFinancing: 6455,
    atm: 3700,
    convertibleIds: ['2031-0.00', '2032-0.25', '2033-1.00-jun', '2033-1.00-dec'],
  },
};

export const NVIDIA_WARRANTS = {
  totalShares: 30,
  strike: 70,
  years: ['2027', '2028', '2029', '2030'],
};

const note = ({
  id,
  name,
  principal,
  conversionRate,
  cappedCallShares,
  cap,
  maturityYear,
}) => ({
  id,
  name,
  principal,
  conversionRate,
  cappedCallShares,
  cap,
  maturityYear,
  conversionShares: principal * conversionRate / 1000,
  conversionPrice: 1000 / conversionRate,
});

export const CONVERTIBLE_NOTES = [
  note({
    id: '2029-3.50',
    name: '3.50% notes due December 15, 2029',
    principal: 233.389,
    conversionRate: 73.3299,
    cappedCallShares: 26.243572,
    cap: 20.98,
    maturityYear: 2029,
  }),
  note({
    id: '2030-3.25',
    name: '3.25% notes due June 15, 2030',
    principal: 212.310,
    conversionRate: 59.4919,
    cappedCallShares: 26.176436,
    cap: 25.86,
    maturityYear: 2030,
  }),
  note({
    id: '2031-0.00',
    name: '0.00% notes due July 1, 2031',
    principal: 1000,
    conversionRate: 11.6784,
    cappedCallShares: 11.6784,
    cap: 120.18,
    maturityYear: 2031,
  }),
  note({
    id: '2032-0.25',
    name: '0.25% notes due June 1, 2032',
    principal: 1150,
    conversionRate: 19.4553,
    cappedCallShares: 22.373595,
    cap: 82.24,
    maturityYear: 2032,
  }),
  note({
    id: '2033-1.00-jun',
    name: '1.00% notes due June 1, 2033',
    principal: 1150,
    conversionRate: 19.4553,
    cappedCallShares: 22.373595,
    cap: 82.24,
    maturityYear: 2033,
  }),
  note({
    id: '2033-1.00-dec',
    name: '1.00% notes due December 1, 2033',
    principal: 3000,
    conversionRate: 13.6848,
    cappedCallShares: 41.0544,
    cap: 110.30,
    maturityYear: 2033,
  }),
];
