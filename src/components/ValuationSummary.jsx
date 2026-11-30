import React from 'react';
import { BTC_NET_PROFIT_MARGIN, MIRANTIS_NET_PROFIT_MARGIN } from '../constants/scenarios';
import { formatShares, formatValue } from '../utils/formatters';

const NEGATIVE_EPS_NOTE = '(negative reflects negative EPS)';

function ValuationSummary({ title, valuation }) {
  const enabledResults = valuation.siteResults.filter((result) => result.site.enabled);
  const hasBtc = valuation.btcRevenue > 0;
  const hasMirantis = valuation.mirantisRevenue > 0;
  const hasOtherNetProfit = hasBtc || hasMirantis;

  return (
    <div className="results-card">
      <h2>{title}</h2>
      <div className="result-grid">
        <div className="result-item">
          <label>Share Price</label>
          <div className="result-value highlight">${(Number(valuation.sharePrice) || 0).toFixed(2)}</div>
          {valuation.sharePrice < 0 && <div className="result-note">{NEGATIVE_EPS_NOTE}</div>}
        </div>
        <div className="result-item">
          <label>Market Cap</label>
          <div className="result-value">{formatValue(valuation.marketCap)}</div>
          {valuation.marketCap < 0 && <div className="result-note">{NEGATIVE_EPS_NOTE}</div>}
        </div>
        <div className="result-item">
          <label>AI ARR</label>
          <div className="result-value">{formatValue(valuation.totalArr, '$', '/yr')}</div>
        </div>
        <div className="result-item">
          <label>Revenue</label>
          <div className="result-value">{formatValue(valuation.totalAnnualRevenue, '$', '/yr')}</div>
        </div>
        <div className="result-item">
          <label>Earnings - Tax, SG&A</label>
          <div className="result-value">{formatValue(valuation.totalEarnings, '$', '/yr')}</div>
        </div>
        <div className="result-item">
          <label>MWs Active</label>
          <div className="result-value">{Math.round(valuation.totalActiveMW).toLocaleString()}MW</div>
        </div>
      </div>

      <div className="calc-steps">
        <div className="calc-steps-section-header">Revenue Split:</div>
        {enabledResults.map((result) => (
          <div key={result.site.id}>
            {result.site.name}: {formatValue(result.revenue)}/yr
          </div>
        ))}
        {hasBtc && (
          <div>BTC: {formatValue(valuation.btcRevenue)}/yr</div>
        )}
        {hasMirantis && (
          <div>Mirantis: {formatValue(valuation.mirantisRevenue)}/yr</div>
        )}
        <div className="calc-steps-total">Total Revenue = {formatValue(valuation.totalAnnualRevenue)}/yr</div>

        <div className="calc-steps-section-header calc-steps-section-header-margin">Earnings - Tax, SG&A Split:</div>
        {enabledResults.map((result) => (
          <div key={result.site.id}>
            {result.site.name}: {formatValue(result.netProfit)}/yr
          </div>
        ))}
        {hasBtc && (
          <div>BTC: {formatValue(valuation.btcNetProfit)}/yr</div>
        )}
        {hasMirantis && (
          <div>Mirantis: {formatValue(valuation.mirantisNetProfit)}/yr</div>
        )}
        <div className="calc-steps-total">Total Earnings - Tax, SG&A = {formatValue(valuation.totalEarnings)}/yr</div>

        <div className="calc-steps-section-header calc-steps-section-header-margin">Net Profit and Share Price Calculations:</div>
        <div>Pre-tax Net Profits = Earnings - Tax, SG&A - SG&A = {formatValue(valuation.totalSiteNetProfit)} - {formatValue(valuation.sgaExpense)} = {formatValue(valuation.preTaxNetProfits)}</div>
        <div>Corporate Tax = Pre-tax Net Profits × Corporate Tax Rate = {formatValue(valuation.preTaxNetProfits)} × {valuation.corporateTaxRate}% = {formatValue(valuation.corporateTax)}</div>
        <div>Tax Abatement and Tax Loss Realization = Corporate Tax × Tax Abatement and Tax Loss Realization Rate = {formatValue(valuation.corporateTax)} × {valuation.taxAbatementRate}% = {formatValue(valuation.taxAbatement)}</div>
        <div>Taxes = Corporate Tax - Tax Abatement and Tax Loss Realization = {formatValue(valuation.corporateTax)} - {formatValue(valuation.taxAbatement)} = {formatValue(valuation.taxes)}</div>
        <div>Net Profit = Pre-tax Net Profits - Taxes = {formatValue(valuation.preTaxNetProfits)} - {formatValue(valuation.taxes)} = {formatValue(valuation.netProfit)}</div>
        {hasBtc && (
          <div>BTC Net Profit = BTC Revenue × {BTC_NET_PROFIT_MARGIN}% = {formatValue(valuation.btcRevenue)} × {BTC_NET_PROFIT_MARGIN}% = {formatValue(valuation.btcNetProfit)} (50% net profit margin because ASIC + GPU paid with dilution)</div>
        )}
        {hasMirantis && (
          <div>Mirantis Net Profit = Mirantis Revenue × {MIRANTIS_NET_PROFIT_MARGIN}% = {formatValue(valuation.mirantisRevenue)} × {MIRANTIS_NET_PROFIT_MARGIN}% = {formatValue(valuation.mirantisNetProfit)}</div>
        )}
        {hasOtherNetProfit && (
          <div>
            Total Net Profit = Net Profit
            {hasBtc ? ` + BTC Net Profit` : ''}
            {hasMirantis ? ` + Mirantis Net Profit` : ''}
            {' = '}{formatValue(valuation.netProfit)}
            {hasBtc ? ` + ${formatValue(valuation.btcNetProfit)}` : ''}
            {hasMirantis ? ` + ${formatValue(valuation.mirantisNetProfit)}` : ''}
            {' = '}{formatValue(valuation.totalNetProfitWithBtc)}
          </div>
        )}
        <div>
          Market Cap = {hasOtherNetProfit ? 'Total Net Profit' : 'Net Profit'} × P/E Ratio = {formatValue(hasOtherNetProfit ? valuation.totalNetProfitWithBtc : valuation.netProfit)} × {valuation.peRatio} = {formatValue(valuation.marketCap)}
        </div>
        <div>Share Price = Market Cap / Fully Diluted Shares = {formatValue(valuation.marketCap)} / {formatShares(valuation.fullyDilutedShares)} = ${(Number(valuation.sharePrice) || 0).toFixed(2)}</div>
      </div>
    </div>
  );
}

export default ValuationSummary;
