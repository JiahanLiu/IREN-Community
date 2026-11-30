import { SCENARIO_YEARS } from './operational';

export { SCENARIO_YEARS };

export const DEFAULT_SCENARIO = '2027';
export const BASE_2025_SHARES = 352.7;
// Co-CEO staking grants: 9,099,328 RSUs each to William and Daniel Roberts (July 1, 2026).
export const CEO_COMPENSATION_SHARES = 18.2;

export const getCurrentSharesFromDilution = (dilutionPercentage) =>
  BASE_2025_SHARES * (1 + (dilutionPercentage || 0) / 100) + CEO_COMPENSATION_SHARES;

export const DEFAULT_SCENARIO_PARAMS = {
  '2025': { peRatio: 25, dilutionPercentage:    0, sgaExpense:  138, taxLossShieldPercent: 80 },
  '2026': { peRatio: 25, dilutionPercentage: 20.3, sgaExpense:  600, taxLossShieldPercent: 80 },
  '2027': { peRatio: 25, dilutionPercentage:   40, sgaExpense:  800, taxLossShieldPercent: 80 },
  '2028': { peRatio: 18, dilutionPercentage:   60, sgaExpense: 1000, taxLossShieldPercent:  5 },
  '2029': { peRatio: 14, dilutionPercentage:   75, sgaExpense: 1100, taxLossShieldPercent:  0 },
  '2030': { peRatio: 12, dilutionPercentage:   85, sgaExpense: 1200, taxLossShieldPercent:  0 },
};

export const BTC_REVENUE_BY_SCENARIO = { '2025': 756.81, '2026': 219 }; // $M
export const BTC_NET_PROFIT_MARGIN = 50; // percentage
export const getBtcRevenue = (scenarioId) => BTC_REVENUE_BY_SCENARIO[scenarioId] || 0;

export const MIRANTIS_REVENUE_BY_SCENARIO = { '2026': 45, '2027': 120, '2028': 120, '2029': 120, '2030': 120 }; // $M
export const MIRANTIS_NET_PROFIT_MARGIN = 85; // percentage
export const getMirantisRevenue = (scenarioId) => MIRANTIS_REVENUE_BY_SCENARIO[scenarioId] || 0;

export const DEFAULT_VALUATION_INPUTS = {
  corporateTaxRate: 21,
};
