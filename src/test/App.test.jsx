import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { calculateDefaultYearlyValuations } from '../model/dilution';
import { formatShares, formatValue } from '../utils/formatters';

const modelParams = () => screen.getByRole('heading', { name: 'Model Parameters' }).closest('.accordion');

const openShareCalc = () => modelParams();

describe('default CY2027 view', () => {
  it('shows the golden share price', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'CY2027 Valuation Summary' })).toBeInTheDocument();
    const sharePrice = screen.getByText('Share Price').closest('.result-item');
    expect(sharePrice).toHaveTextContent('$83.20');

    const shareParams = modelParams();
    expect(within(shareParams).getByText(/Fully Diluted Shares = 424\.4M − 14\.5M Forwards/)).toBeInTheDocument();
    expect(within(shareParams).getByText(/SBC is counted in SG&A/)).toBeInTheDocument();
    expect(within(shareParams).getByRole('link', { name: '10-Q' })).toHaveAttribute('href', 'https://t.co/J6BQbrIxK5');
    expect(within(shareParams).getByText(/net-share settled/)).toBeInTheDocument();
    expect(within(shareParams).getByText(/back-calculated from settlement in two passes/)).toBeInTheDocument();
    expect(within(shareParams).getByText('How Nvidia warrants work:')).toBeInTheDocument();
    expect(within(shareParams).getByText(/7\.5M shares and 7\.5M × \$70\.00 = \$525M of\s+cash each year/)).toBeInTheDocument();
    expect(within(shareParams).getByText('How dilution for additional unfunded capex is calculated:')).toBeInTheDocument();
    expect(within(shareParams).getByText(/^The CY2026 count starts at 424\.36M shares/)).toBeInTheDocument();
    expect(within(shareParams).queryByText(/CY2025 uses 352\.7M shares/)).not.toBeInTheDocument();
    expect(within(shareParams).getByText(/^CY2029: .* = P × .* \+ V\(P\) → P = \$/)).toBeInTheDocument();
    expect(within(shareParams).getByText(/^CY2030: .* = P × .* \+ V\(P\) → P = \$/)).toBeInTheDocument();
    expect(within(shareParams).getByRole('img', { name: /Dilution cash and share flow/ })).toBeInTheDocument();

    fireEvent.click(within(shareParams).getByText('Calculation Details'));
    expect(within(shareParams).queryByText(/Fully Diluted Shares = 424\.4M/)).not.toBeInTheDocument();
  });
});

describe('negative EPS note', () => {
  it('shows under share price and market cap only when they are negative', () => {
    render(<App />);
    const resultGrid = document.querySelector('.result-grid');
    expect(within(resultGrid).queryByText('(negative reflects negative EPS)')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
    const shareItem = within(resultGrid).getByText('Share Price').closest('.result-item');
    const marketCapItem = within(resultGrid).getByText('Market Cap').closest('.result-item');
    expect(shareItem).toHaveTextContent('(negative reflects negative EPS)');
    expect(marketCapItem).toHaveTextContent('(negative reflects negative EPS)');
    const marketCapValue = marketCapItem.querySelector('.result-value');
    expect(marketCapValue).toHaveTextContent('$-3.94B');
    expect(marketCapValue).not.toHaveTextContent('M');
  });
});

describe('CY2025 BTC', () => {
  it('includes BTC revenue and net profit in the summary', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CY2025' }));

    expect(screen.getByRole('heading', { name: 'CY2025 Valuation Summary' })).toBeInTheDocument();
    const calcSteps = document.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('BTC: $757M');
    expect(calcSteps).toHaveTextContent('BTC Net Profit = BTC Revenue × 50%');
    expect(calcSteps).toHaveTextContent('Market Cap = Total Net Profit × P/E Ratio');
    expect(calcSteps).not.toHaveTextContent('Mirantis:');
  });
});

describe('CY2025 shares', () => {
  it('includes the locked convertible shares', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CY2025' }));

    const shareParams = modelParams();
    expect(within(shareParams).getByText('Convertibles:')).toBeInTheDocument();
    expect(within(shareParams).getByText(/^Fully Diluted Shares = 352\.7M \+ \d+\.\dM Convertibles = \d+\.\dM$/)).toBeInTheDocument();
  });
});

describe('Mirantis revenue', () => {
  it('includes $45M of Mirantis revenue in CY2026 alongside BTC', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));

    const calcSteps = document.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Mirantis: $45M');
    expect(calcSteps).toHaveTextContent('Mirantis Net Profit = Mirantis Revenue × 85%');
    expect(calcSteps).toHaveTextContent('BTC Net Profit = BTC Revenue × 50%');
    expect(calcSteps).toHaveTextContent('Total Net Profit = Net Profit + BTC Net Profit + Mirantis Net Profit');
  });

  it('includes $120M of Mirantis revenue in CY2027 with no BTC', () => {
    render(<App />);

    const calcSteps = document.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Mirantis: $120M');
    expect(calcSteps).toHaveTextContent('Mirantis Net Profit = Mirantis Revenue × 85%');
    expect(calcSteps).toHaveTextContent('Total Net Profit = Net Profit + Mirantis Net Profit');
    expect(calcSteps).not.toHaveTextContent('BTC:');
  });
});

describe('live edits', () => {
  beforeEach(() => {
    render(<App />);
  });

  it('updates Prince George revenue when operational percent changes', () => {
    const input = screen.getAllByLabelText('Percentage of Year Operational (%)')[0];
    fireEvent.change(input, { target: { value: '50' } });
    fireEvent.blur(input);

    const calcSteps = document.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Prince George - Air Cooled: $250M');
  });

  it('updates the summary when a GPU hourly rate changes', () => {
    fireEvent.click(screen.getByRole('heading', { name: 'GPU Prices' }));
    const rateInput = screen.getByLabelText('B300 - 2025 Pricing Hourly Rate');
    fireEvent.change(rateInput, { target: { value: '0' } });
    fireEvent.blur(rateInput);

    const calcSteps = document.querySelector('.calc-steps');
    expect(calcSteps).not.toHaveTextContent('Prince George - Air Cooled: $500M');
    const resultGrid = document.querySelector('.result-grid');
    expect(within(resultGrid).getByText('Share Price').closest('.result-item')).not.toHaveTextContent('$83.20');
  });
});

describe('uncovered capex percents', () => {
  it('defaults to 30% DC and 0% GPU, and adds GPU need when GPU % is raised', () => {
    render(<App />);
    expect(screen.getByLabelText('DC Capex %')).toHaveValue(30);
    expect(screen.getByLabelText('GPU Capex %')).toHaveValue(0);

    const shareParams = openShareCalc();
    expect(shareParams).toHaveTextContent('GPU Capex Need');
    expect(shareParams.textContent).toMatch(/GPU Capex Need = .* × 0%.* = \$0M/);

    fireEvent.change(screen.getByLabelText('GPU Capex %'), { target: { value: '10' } });
    fireEvent.blur(screen.getByLabelText('GPU Capex %'));

    expect(shareParams.textContent).toMatch(/GPU Capex Need = .* × 10%/);
    expect(shareParams.textContent).not.toMatch(/GPU Capex Need = .* × 10% = \$0M/);
  });

  it('lists per-site GPU Capex % overrides and drops a site when its override is cleared', () => {
    render(<App />);
    const gpuOverridesRow = within(modelParams()).getByText('GPU Capex Not Covered % - Site Overrides').closest('.input-row');
    expect(gpuOverridesRow).toHaveTextContent('Prince George - Air Cooled: 71.74%, Horizon 1-4: 3.62%');
    expect(gpuOverridesRow).not.toHaveTextContent('Prince George - Liquid Cooled');
    expect(gpuOverridesRow).not.toHaveTextContent('Set in a Hyperscaler');

    const [pgAirOverride] = screen.getAllByLabelText('GPU Capex Not Covered % - Site Override');
    expect(pgAirOverride.value).toMatch(/^71\.74/);
    fireEvent.change(pgAirOverride, { target: { value: '' } });
    fireEvent.blur(pgAirOverride);

    expect(pgAirOverride).toHaveValue(null);
    expect(pgAirOverride).toHaveAttribute('placeholder', 'Blank uses Global Model Parameters (0%)');
    expect(gpuOverridesRow).toHaveTextContent('Horizon 1-4: 3.62%');
    expect(gpuOverridesRow).not.toHaveTextContent('Prince George - Air Cooled');
  });

  it('lists a DC Capex % override when one is set on a site', () => {
    render(<App />);
    const dcOverridesRow = within(modelParams()).getByText('DC Capex Not Covered % - Site Overrides').closest('.input-row');
    expect(dcOverridesRow).toHaveTextContent('None');

    const [pgAirDcOverride] = screen.getAllByLabelText('DC Capex Not Covered % - Site Override');
    expect(pgAirDcOverride).toHaveAttribute('placeholder', 'Blank uses Global Model Parameters (30%)');
    fireEvent.change(pgAirDcOverride, { target: { value: '100' } });
    fireEvent.blur(pgAirDcOverride);

    expect(dcOverridesRow).toHaveTextContent('Prince George - Air Cooled: 100%');
    const pgAir = screen.getByDisplayValue('Prince George - Air Cooled').closest('.site-wrapper');
    fireEvent.click(within(pgAir).getByText('Calculation Details'));
    expect(pgAir).toHaveTextContent('DC Cash/Dilution Funded (Site Override)');
    expect(pgAir).toHaveTextContent('× 100%');
  });
});

describe('dilution price', () => {
  it('shows the average of last year and this year prices, each floored at $1, and the shares diluted below the capex percents', () => {
    const { byYear } = calculateDefaultYearlyValuations();
    const average = (Math.max(byYear['2026'].sharePrice, 1) + Math.max(byYear['2027'].sharePrice, 1)) / 2;
    const issued = (year) => (
      byYear[year].capexShares + byYear[year].negativeCashSharesIssued + byYear[year].principalShares
    );
    const diluted = (year) => formatShares(byYear[year].baseShareIncrease + issued(year));

    render(<App />);
    const shareParams = modelParams();
    const dcField = screen.getByLabelText('DC Capex %').closest('.inline-number-field');
    const gpuField = screen.getByLabelText('GPU Capex %').closest('.inline-number-field');
    expect(dcField.closest('.input-row')).toBe(gpuField.closest('.input-row'));

    const priceRow = within(shareParams).getByText('CY2027 Dilution Price (Avg of CY2026 and CY2027)').closest('.input-row');
    expect(priceRow.querySelector('.dilution-price')).toHaveTextContent(`$${average.toFixed(2)}, ${diluted('2027')} shares diluted`);

    fireEvent.click(screen.getByRole('button', { name: 'CY2028' }));
    expect(byYear['2028'].capexShares).toBeGreaterThan(0);
    const priceRow2028 = within(shareParams).getByText('CY2028 Dilution Price (Avg of CY2027 and CY2028)').closest('.input-row');
    expect(priceRow2028.querySelector('.dilution-price')).toHaveTextContent(`, ${diluted('2028')} shares diluted`);
    expect(priceRow2028.querySelector('.dilution-price')).not.toHaveTextContent('between');

    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
    const priceRow2026 = within(shareParams).getByText('CY2026 Dilution Price (Actual ATM Average)').closest('.input-row');
    expect(priceRow2026.querySelector('.dilution-price')).toHaveTextContent(
      `$47.78, ${diluted('2026')} shares diluted (${formatShares(byYear['2026'].baseShareIncrease)} between CY2025 and CY2026 + ${formatShares(issued('2026'))} new)`
    );
    expect(within(shareParams).getByText(/^Actual CY2026 ATM Average Price = \$47\.78/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'CY2025' }));
    expect(within(shareParams).queryByText(/Dilution Price \(/)).not.toBeInTheDocument();
  });

  it('shows the capex funding breakdown under the Dilution Price row', () => {
    const { byYear } = calculateDefaultYearlyValuations();
    const row = byYear['2027'];

    render(<App />);
    const shareParams = modelParams();
    const valueOf = (label) => within(shareParams).getByText(label).closest('.input-row').querySelector('.dilution-price');

    expect(valueOf('Capex Funded by Prepayment')).toHaveTextContent(formatValue(row.capexFundedByPrepayment));
    expect(valueOf('Capex Funded by GPU Financing')).toHaveTextContent(formatValue(row.capexFundedByGpuFinancing));
    expect(valueOf('Capex Funded by DC ABF')).toHaveTextContent(formatValue(row.capexFundedByDcAbf));
    expect(valueOf('Capex Funded by Unrestricted Cash')).toHaveTextContent(formatValue(row.capexFundedByCash));
    expect(valueOf('Capex Funded by Dilution')).toHaveTextContent(formatValue(row.capexFundedByDilution));
    expect(within(shareParams).queryByText('Capex Already Paid (Restricted Cash)')).not.toBeInTheDocument();
    expect(valueOf('Unencumbered DC Assets')).toHaveTextContent(formatValue(row.capexUnencumberedDc));
    expect(valueOf('Total New Capex')).toHaveTextContent(
      `${formatValue(row.capexTotalNew)} (CY2027 DC ${formatValue(row.capexThisYearDc)} + CY2028 DC ${formatValue(row.capexNextYearDc)} + CY2027 GPU ${formatValue(row.capexNewGpuCapex)})`
    );
    expect(row.capexAbfShortfall).toBeGreaterThan(0);
    expect(within(shareParams).getByText(/DC ABF capped:/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
    const valueOf2026 = (label) => within(shareParams).getByText(label).closest('.input-row').querySelector('.dilution-price');
    const row2026 = byYear['2026'];
    expect(row2026.capexThisYearDc).toBeGreaterThan(0);
    expect(row2026.capexFundedByAlreadyPaid).toBeGreaterThan(0);
    expect(valueOf2026('Total New Capex')).toHaveTextContent(
      `${formatValue(row2026.capexTotalNew)} (CY2026 DC ${formatValue(row2026.capexThisYearDc)} + CY2027 DC ${formatValue(row2026.capexNextYearDc)} + CY2026 GPU ${formatValue(row2026.capexNewGpuCapex)})`
    );
    expect(valueOf2026('Total New Capex')).not.toHaveTextContent('Full year');
    expect(row2026.capexFundedByDcAbf).toBe(0);
    expect(formatValue(row2026.capexFundedByDilution)).toBe('$10.00B');
    expect(valueOf2026('Capex Funded by Dilution')).toHaveTextContent('$10.00B ($3.70B ATM + $6.30B convertibles)');
    expect(valueOf2026('Capex Funded by GPU Financing')).toHaveTextContent('$6.46B');
    expect(valueOf2026('Unencumbered DC Assets')).toHaveTextContent(
      `${formatValue(row2026.capexUnencumberedDc)} start, ${formatValue(row2026.capexAbfAvailable)} completed by Sept`
    );
    expect(valueOf2026('Unencumbered DC Assets')).not.toHaveTextContent('available at 70%');
    expect(row2026.capexGap).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'CY2030' }));
    const valueOf2030 = (label) => within(shareParams).getByText(label).closest('.input-row').querySelector('.dilution-price');
    const row2030 = byYear['2030'];
    expect(valueOf2030('Total New Capex')).toHaveTextContent(
      `${formatValue(row2030.capexTotalNew)} (CY2030 DC ${formatValue(row2030.capexThisYearDc)} + no CY2031 DC + CY2030 GPU ${formatValue(row2030.capexNewGpuCapex)})`
    );

    fireEvent.click(screen.getByRole('button', { name: 'CY2025' }));
    expect(within(shareParams).queryByText('Capex Funded by Prepayment')).not.toBeInTheDocument();
    expect(within(shareParams).queryByText('Total New Capex')).not.toBeInTheDocument();
  });
});

describe('CY2026 capex need', () => {
  it('funds December fractions, lists already-paid DC, and shows the full-year breakdown', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
    const shareParams = openShareCalc();

    expect(shareParams).toHaveTextContent('CY2026 Months Remaining: 1 of 12');
    expect(shareParams).toHaveTextContent('already paid');
    expect(shareParams).toHaveTextContent('Unencumbered DC');
    expect(shareParams).toHaveTextContent('funding gap uses December');
    expect(shareParams).toHaveTextContent('no ABF before CY2027');
  });
});

describe('CY2030 capex need', () => {
  it('funds this year’s GPU capex and has no next-year DC', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CY2030' }));
    const shareParams = openShareCalc();

    expect(shareParams).toHaveTextContent('Next Year DC = $0M (no CY2031 sites)');
    expect(shareParams).toHaveTextContent('This Year New GPU Capex (CY2030)');
    expect(shareParams.textContent).toMatch(/GPU Capex Need = /);
  });
});

describe('starting cash dilution', () => {
  it('issues negative-cash shares from CY2026 into CY2027 and capex shares in CY2027 when starting cash is 0', () => {
    render(<App />);
    const cashInput = screen.getByLabelText('Starting Unrestricted Cash ($M)');
    fireEvent.change(cashInput, { target: { value: '0' } });
    fireEvent.blur(cashInput);

    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
    const shareParams = openShareCalc();
    expect(shareParams).toHaveTextContent('Ending Unrestricted Cash');
    expect(shareParams.textContent).toMatch(/Negative-cash Dilution/);

    fireEvent.click(screen.getByRole('button', { name: 'CY2027' }));
    const shareParams2027 = modelParams();
    if (!shareParams2027.textContent.includes('Capex Dilution Shares')) {
      fireEvent.click(within(shareParams2027).getByText('Calculation Details'));
    }
    expect(shareParams2027.textContent).not.toMatch(/\+ 0\.0M Negative-cash/);
    expect(shareParams2027.textContent).not.toMatch(/Capex Dilution Shares = \$0M/);
  });
});
