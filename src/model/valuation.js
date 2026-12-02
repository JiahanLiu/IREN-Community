import { BTC_NET_PROFIT_MARGIN, MIRANTIS_NET_PROFIT_MARGIN } from '../constants/scenarios';
import { calculateSiteNetProfit } from './siteProfit';
import { getUsedItLoadMW } from './units';

export const calculateValuation = ({
  sites = [],
  gpuPrices,
  gpuHourlyRates,
  btcRevenue = 0,
  mirantisRevenue = 0,
  sgaExpense = 0,
  corporateTaxRate = 0,
  taxLossShieldPercent = 0,
  peRatio = 0,
  shares = 0,
  dcCapexUncoveredPercent = 0,
  gpuCapexUncoveredPercent = 0,
}) => {
  const funding = { dcCapexUncoveredPercent, gpuCapexUncoveredPercent };
  const siteResults = sites.map((site) => ({
    site,
    ...calculateSiteNetProfit(site, gpuPrices, gpuHourlyRates, funding),
  }));

  const totalArr = siteResults.reduce((sum, result) => sum + (result.arr || 0), 0);
  const totalSiteRevenue = siteResults.reduce((sum, result) => sum + result.revenue, 0);
  const totalSiteNetProfit = siteResults.reduce((sum, result) => sum + result.netProfit, 0);
  const totalActiveMW = siteResults.reduce((sum, result) => (
    result.site.enabled ? sum + getUsedItLoadMW(result.site.data) : sum
  ), 0);

  const btcNetProfit = btcRevenue * BTC_NET_PROFIT_MARGIN / 100;
  const mirantisNetProfit = mirantisRevenue * MIRANTIS_NET_PROFIT_MARGIN / 100;
  const totalAnnualRevenue = totalSiteRevenue + btcRevenue + mirantisRevenue;
  const totalEarnings = totalSiteNetProfit + btcNetProfit + mirantisNetProfit;
  const preTaxNetProfits = totalSiteNetProfit - (sgaExpense || 0);
  const corporateTax = preTaxNetProfits * ((corporateTaxRate || 0) / 100);
  const taxLossShield = corporateTax > 0
    ? corporateTax * ((taxLossShieldPercent || 0) / 100)
    : 0;
  const taxes = corporateTax - taxLossShield;
  const netProfit = preTaxNetProfits - taxes;
  const totalNetProfitWithBtc = netProfit + btcNetProfit + mirantisNetProfit;
  const marketCap = totalNetProfitWithBtc * (peRatio || 0);
  const fullyDilutedShares = shares || 0;
  const sharePrice = fullyDilutedShares > 0 ? marketCap / fullyDilutedShares : 0;

  return {
    siteResults,
    totalArr,
    totalSiteRevenue,
    totalSiteNetProfit,
    totalAnnualRevenue,
    totalEarnings,
    totalActiveMW,
    btcRevenue,
    btcNetProfit,
    mirantisRevenue,
    mirantisNetProfit,
    sgaExpense: sgaExpense || 0,
    preTaxNetProfits,
    corporateTaxRate: corporateTaxRate || 0,
    taxLossShieldPercent: taxLossShieldPercent || 0,
    corporateTax,
    taxLossShield,
    taxes,
    netProfit,
    totalNetProfitWithBtc,
    peRatio: peRatio || 0,
    marketCap,
    fullyDilutedShares,
    sharePrice,
  };
};
