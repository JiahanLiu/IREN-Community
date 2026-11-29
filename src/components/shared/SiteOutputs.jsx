import React from 'react';
import { formatPaybackYears } from '../../utils/formatters';

function SiteOutputs({ result }) {
  const cashflowPerMW = result.itLoad > 0 ? result.totalCashflow20yr / result.itLoad : 0;

  return (
    <div className="site-outputs">
      <div className="output-item">
        <span className="output-label">AI ARR</span>
        <span className="output-value revenue">${((result.arr ?? result.revenue) / 1000).toFixed(2)}B/yr</span>
      </div>
      <div className="output-item">
        <span className="output-label">Annual Revenue</span>
        <span className="output-value revenue">${(result.revenue / 1000).toFixed(2)}B/yr</span>
      </div>
      <div className="output-item">
        <span className="output-label">Earnings - Tax, SG&A</span>
        <span className="output-value earnings">${result.netProfit.toFixed(2)}M/yr</span>
      </div>
      <div className="output-item">
        <span className="output-label">Positive Cashflow</span>
        <span className="output-value earnings">{formatPaybackYears(result.paybackYears)}</span>
      </div>
      <div className="output-item">
        <span className="output-label">20yr-Cashflow/MW</span>
        <span className="output-value earnings">${cashflowPerMW.toFixed(2)}M/MW</span>
      </div>
      <div className="output-item">
        <span className="output-label">Payback Period</span>
        <span className="output-value earnings">{result.paybackPeriod === Infinity || isNaN(result.paybackPeriod) ? 'N/A' : `${result.paybackPeriod.toFixed(1)} Years`}</span>
      </div>
    </div>
  );
}

export default SiteOutputs;
