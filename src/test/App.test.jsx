import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { calculateDefaultYearlyValuations } from '../model/dilution';
import { formatShares } from '../utils/formatters';

const modelParams = () => screen.getByRole('heading', { name: 'Model Parameters' }).closest('.accordion');

const openShareCalc = () => modelParams();

describe('default CY2027 view', () => {
  it('shows the golden share price', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'CY2027 Valuation Summary' })).toBeInTheDocument();
    const sharePrice = screen.getByText('Share Price').closest('.result-item');
    expect(sharePrice).toHaveTextContent('$84.18');

    const shareParams = modelParams();
    expect(within(shareParams).getByText(/Fully Diluted Shares = 424\.4M \+ 18\.2M CEO − 14\.5M Forwards/)).toBeInTheDocument();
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
    expect(marketCapValue).toHaveTextContent('$-4.19B');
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
    expect(within(shareParams).getByText('Convertibles (locked at settlement price):')).toBeInTheDocument();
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
    expect(within(resultGrid).getByText('Share Price').closest('.result-item')).not.toHaveTextContent('$84.18');
  });
});

describe('uncovered capex percents', () => {
  it('defaults to 30% DC and 0% GPU, and adds GPU need when GPU % is raised', () => {
    render(<App />);
    expect(screen.getByLabelText('DC Capex %')).toHaveValue(30);
    expect(screen.getByLabelText('GPU Capex %')).toHaveValue(0);

    const shareParams = openShareCalc();
    expect(shareParams).toHaveTextContent('GPU Capex Need');
    expect(shareParams.textContent).toMatch(/GPU Capex Need = .* × 0% = \$0M/);

    fireEvent.change(screen.getByLabelText('GPU Capex %'), { target: { value: '10' } });
    fireEvent.blur(screen.getByLabelText('GPU Capex %'));

    expect(shareParams.textContent).toMatch(/GPU Capex Need = .* × 10%/);
    expect(shareParams.textContent).not.toMatch(/GPU Capex Need = .* × 10% = \$0M/);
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
});

describe('CY2026 capex need', () => {
  it('funds 1/12 of the uncovered CY2027 capex because one month is left', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
    const shareParams = openShareCalc();

    expect(shareParams).toHaveTextContent('CY2026 Months Remaining: 1 of 12');
    expect(shareParams.textContent).toMatch(/DC Capex Need = \$7\.62B × 30% × 1\/12 = \$190M/);
    expect(shareParams.textContent).not.toMatch(/already paid/);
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
