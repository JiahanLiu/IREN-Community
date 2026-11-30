import { BTC_NET_PROFIT_MARGIN, MIRANTIS_NET_PROFIT_MARGIN } from '../constants/scenarios';
import { calculateSiteNetProfit } from './siteProfit';
import { getItLoadMW } from './units';

export const calculateValuation = ({
  sites = [],
  gpuPrices,
  gpuHourlyRates,
  btcRevenue = 0,
  mirantisRevenue = 0,
  sgaExpense = 0,
  corporateTaxRate = 0,
  taxAbatementRate = 0,
  peRatio = 0,
  shares = 0,
}) => {
  const siteResults = sites.map((site) => ({
    site,
    ...calculateSiteNetProfit(site, gpuPrices, gpuHourlyRates),
  }));

  const totalArr = siteResults.reduce((sum, result) => sum + (result.arr || 0), 0);
  const totalSiteRevenue = siteResults.reduce((sum, result) => sum + result.revenue, 0);
  const totalSiteNetProfit = siteResults.reduce((sum, result) => sum + result.netProfit, 0);
  const totalActiveMW = siteResults.reduce((sum, result) => (
    result.site.enabled ? sum + getItLoadMW(result.site.data) : sum
  ), 0);

  const btcNetProfit = btcRevenue * BTC_NET_PROFIT_MARGIN / 100;
  const mirantisNetProfit = mirantisRevenue * MIRANTIS_NET_PROFIT_MARGIN / 100;
  const totalAnnualRevenue = totalSiteRevenue + btcRevenue + mirantisRevenue;
  const totalEarnings = totalSiteNetProfit + btcNetProfit + mirantisNetProfit;
  const preTaxNetProfits = totalSiteNetProfit - (sgaExpense || 0);
  const corporateTax = preTaxNetProfits * ((corporateTaxRate || 0) / 100);
  const taxAbatement = corporateTax * ((taxAbatementRate || 0) / 100);
  const taxes = corporateTax - taxAbatement;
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
    taxAbatementRate: taxAbatementRate || 0,
    corporateTax,
    taxAbatement,
    taxes,
    netProfit,
    totalNetProfitWithBtc,
    peRatio: peRatio || 0,
    marketCap,
    fullyDilutedShares,
    sharePrice,
  };
};
