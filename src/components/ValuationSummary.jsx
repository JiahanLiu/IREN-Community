import React from 'react';
import { BTC_NET_PROFIT_MARGIN } from '../constants/scenarios';
import { formatShares, formatValue } from '../utils/formatters';

const NEGATIVE_EPS_NOTE = '(negative reflects negative EPS)';

function ValuationSummary({ title, valuation }) {
  const enabledResults = valuation.siteResults.filter((result) => result.site.enabled);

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
        {valuation.btcRevenue > 0 && (
          <div>BTC: {formatValue(valuation.btcRevenue)}/yr</div>
        )}
        <div className="calc-steps-total">Total Revenue = {formatValue(valuation.totalAnnualRevenue)}/yr</div>

        <div className="calc-steps-section-header calc-steps-section-header-margin">Earnings - Tax, SG&A Split:</div>
        {enabledResults.map((result) => (
          <div key={result.site.id}>
            {result.site.name}: {formatValue(result.netProfit)}/yr
          </div>
        ))}
        {valuation.btcRevenue > 0 && (
          <div>BTC: {formatValue(valuation.btcNetProfit)}/yr</div>
        )}
        <div className="calc-steps-total">Total Earnings - Tax, SG&A = {formatValue(valuation.totalEarnings)}/yr</div>

        <div className="calc-steps-section-header calc-steps-section-header-margin">Net Profit and Share Price Calculations:</div>
        <div>Pre-tax Net Profits = Earnings - Tax, SG&A - SG&A = {formatValue(valuation.totalSiteNetProfit)} - {formatValue(valuation.sgaExpense)} = {formatValue(valuation.preTaxNetProfits)}</div>
        <div>Corporate Tax = Pre-tax Net Profits × Corporate Tax Rate = {formatValue(valuation.preTaxNetProfits)} × {valuation.corporateTaxRate}% = {formatValue(valuation.corporateTax)}</div>
        <div>Tax Abatement and Tax Loss Realization = Corporate Tax × Tax Abatement and Tax Loss Realization Rate = {formatValue(valuation.corporateTax)} × {valuation.taxAbatementRate}% = {formatValue(valuation.taxAbatement)}</div>
        <div>Taxes = Corporate Tax - Tax Abatement and Tax Loss Realization = {formatValue(valuation.corporateTax)} - {formatValue(valuation.taxAbatement)} = {formatValue(valuation.taxes)}</div>
        <div>Net Profit = Pre-tax Net Profits - Taxes = {formatValue(valuation.preTaxNetProfits)} - {formatValue(valuation.taxes)} = {formatValue(valuation.netProfit)}</div>
        {valuation.btcRevenue > 0 && (
          <>
            <div>BTC Net Profit = BTC Revenue × {BTC_NET_PROFIT_MARGIN}% = {formatValue(valuation.btcRevenue)} × {BTC_NET_PROFIT_MARGIN}% = {formatValue(valuation.btcNetProfit)} (50% net profit margin because ASIC + GPU paid with dilution)</div>
            <div>Total Net Profit = Net Profit + BTC Net Profit = {formatValue(valuation.netProfit)} + {formatValue(valuation.btcNetProfit)} = {formatValue(valuation.totalNetProfitWithBtc)}</div>
          </>
        )}
        <div>
          Market Cap = {valuation.btcRevenue > 0 ? 'Total Net Profit' : 'Net Profit'} × P/E Ratio = {formatValue(valuation.btcRevenue > 0 ? valuation.totalNetProfitWithBtc : valuation.netProfit)} × {valuation.peRatio} = {formatValue(valuation.marketCap)}
        </div>
        <div>Share Price = Market Cap / Fully Diluted Shares = {formatValue(valuation.marketCap)} / {formatShares(valuation.fullyDilutedShares)} = ${(Number(valuation.sharePrice) || 0).toFixed(2)}</div>
      </div>
    </div>
  );
}

export default ValuationSummary;
