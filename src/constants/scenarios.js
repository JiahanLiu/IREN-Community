import { SCENARIO_YEARS } from './operational';

export { SCENARIO_YEARS };

export const DEFAULT_SCENARIO = '2027';
export const BASE_2025_SHARES = 352.7;

export const getCurrentSharesFromDilution = (dilutionPercentage) =>
  BASE_2025_SHARES * (1 + (dilutionPercentage || 0) / 100);

export const DEFAULT_SCENARIO_PARAMS = {
  '2025': { peRatio: 20, dilutionPercentage: 0 },
  '2026': { peRatio: 50, dilutionPercentage: 20.3 },
  '2027': { peRatio: 25, dilutionPercentage: 40 },
  '2028': { peRatio: 20, dilutionPercentage: 45 },
  '2029': { peRatio: 14, dilutionPercentage: 45 },
  '2030': { peRatio: 12, dilutionPercentage: 45 },
};

export const BTC_REVENUE_BY_SCENARIO = { '2025': 756.81, '2026': 219 }; // $M
export const BTC_NET_PROFIT_MARGIN = 50; // percentage
export const getBtcRevenue = (scenarioId) => BTC_REVENUE_BY_SCENARIO[scenarioId] || 0;

export const DEFAULT_VALUATION_INPUTS = {
  corporateTaxRate: 21,
  taxAbatementRate: 85,
  sgaExpense: 138,
};
