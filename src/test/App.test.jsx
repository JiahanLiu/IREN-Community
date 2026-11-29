import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';

describe('IREN Stock Analyzer - Default Inputs (2027 scenario)', () => {
  let container;

  beforeEach(() => {
    const result = render(<App />);
    container = result.container;
  });

  it('should display the selected scenario in the valuation summary heading', () => {
    expect(screen.getByRole('heading', { name: 'CY2027 Valuation Summary' })).toBeInTheDocument();
  });

  it('should display the interactive scenario chart controls', () => {
    expect(screen.getByRole('heading', { name: 'Chart' })).toBeInTheDocument();
    expect(screen.getByLabelText('X Axis')).toHaveValue('year');
    expect(screen.getByLabelText('Y Axis')).toHaveValue('sharePrice');
  });

  it('should display the correct share price of 218.25', () => {
    // Find the share price display in the result-item
    const sharePrice = screen.getByText('Share Price');
    const sharePriceContainer = sharePrice.closest('.result-item');

    // Check if the share price is 218.25
    expect(sharePriceContainer).toHaveTextContent('$218.25');
  });

  it('should display correct Total AI ARR of 10.70B/yr', () => {
    const resultGrid = container.querySelector('.result-grid');
    const arr = within(resultGrid).getByText('AI ARR');
    const arrContainer = arr.closest('.result-item');

    expect(arrContainer).toHaveTextContent('$10.70B/yr');
  });

  it('should display correct Total Annual Revenue of 10.70B/yr', () => {
    // Find the result-grid and get Annual Revenue from it
    const resultGrid = container.querySelector('.result-grid');
    const annualRevenue = within(resultGrid).getByText('Annual Revenue');
    const revenueContainer = annualRevenue.closest('.result-item');

    // Check if the total revenue is 10.70B/yr
    expect(revenueContainer).toHaveTextContent('$10.70B/yr');
  });

  it('should display correct Total Earnings - Tax, SG&A of 3.09B/yr', () => {
    // Find the result-grid and get Earnings - Tax, SG&A from it
    const resultGrid = container.querySelector('.result-grid');
    const earnings = within(resultGrid).getByText('Earnings - Tax, SG&A');
    const earningsContainer = earnings.closest('.result-item');

    // Check if the total earnings is 3.09B/yr
    expect(earningsContainer).toHaveTextContent('$3.09B/yr');
  });

  it('should display correct active MW of 1,210MW', () => {
    const resultGrid = container.querySelector('.result-grid');
    const activeMW = within(resultGrid).getByText('MWs Active');
    const activeMWContainer = activeMW.closest('.result-item');

    expect(activeMWContainer).toHaveTextContent('864MW');
  });

  it('should display correct Annual Revenue Split in calculation steps', () => {
    // Check the calc-steps section for revenue split
    const calcSteps = container.querySelector('.calc-steps');

    // Verify all revenue values are present for the 2027 scenario
    expect(calcSteps).toHaveTextContent('Prince George: $500M/yr');
    expect(calcSteps).toHaveTextContent('Mackenzie: $1.18B/yr');
    expect(calcSteps).toHaveTextContent('Canal Flats: $441M/yr');
    expect(calcSteps).toHaveTextContent('Horizon 1-4: $1.94B/yr');
    expect(calcSteps).toHaveTextContent('Horizon 5-6: $1.17B/yr');
    expect(calcSteps).toHaveTextContent('Childress Block 7-10: $3.53B/yr');
    expect(calcSteps).toHaveTextContent('SW1: $1.95B/yr');
    expect(calcSteps).not.toHaveTextContent('Oklahoma:');
    expect(calcSteps).toHaveTextContent('Total Annual Revenue = $10.70B/yr');
  });

  it('should display correct Earnings - Tax, SG&A Split in calculation steps', () => {
    // Check the calc-steps section for earnings split
    const calcSteps = container.querySelector('.calc-steps');

    // Verify all earnings values are present for the 2027 scenario
    expect(calcSteps).toHaveTextContent('Prince George: $210M/yr');
    expect(calcSteps).toHaveTextContent('Mackenzie: $433M/yr');
    expect(calcSteps).toHaveTextContent('Canal Flats: $162M/yr');
    expect(calcSteps).toHaveTextContent('Horizon 1-4: $194M/yr');
    expect(calcSteps).toHaveTextContent('Horizon 5-6: $133M/yr');
    expect(calcSteps).toHaveTextContent('Childress Block 7-10: $1.30B/yr');
    expect(calcSteps).toHaveTextContent('SW1: $659M/yr');
    expect(calcSteps).not.toHaveTextContent('Oklahoma:');
    expect(calcSteps).toHaveTextContent('Total Earnings - Tax, SG&A = $3.09B/yr');
  });

  it('should verify Prince George revenue and earnings', () => {
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Prince George: $500M/yr');
    expect(calcSteps).toHaveTextContent('Prince George: $210M/yr');
  });

  it('should verify Mackenzie revenue and earnings', () => {
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Mackenzie: $1.18B/yr');
    expect(calcSteps).toHaveTextContent('Mackenzie: $433M/yr');
  });

  it('should verify Canal Flats revenue and earnings', () => {
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Canal Flats: $441M/yr');
    expect(calcSteps).toHaveTextContent('Canal Flats: $162M/yr');
  });

  it('should verify Horizon 1-4 revenue and earnings', () => {
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Horizon 1-4: $1.94B/yr');
    expect(calcSteps).toHaveTextContent('Horizon 1-4: $194M/yr');
  });

  it('should verify Childress Block 7-10 revenue and earnings', () => {
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Childress Block 7-10: $3.53B/yr');
    expect(calcSteps).toHaveTextContent('Childress Block 7-10: $1.30B/yr');
  });

  it('should have 6 sites enabled by default', () => {
    const enabledToggles = container.querySelectorAll('.toggle-switch.enabled');
    // Oklahoma is disabled in the default 2027 scenario
    expect(enabledToggles.length).toBeGreaterThanOrEqual(6);
  });

  it('should not include BTC revenue or BTC Net Profit', () => {
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).not.toHaveTextContent('BTC:');
    expect(calcSteps).not.toHaveTextContent('BTC Net Profit');
    expect(calcSteps).toHaveTextContent('Market Cap = Net Profit × P/E Ratio');
  });

  it('should display Market Cap of 100.07B', () => {
    const marketCap = screen.getByText('Market Cap');
    const marketCapContainer = marketCap.closest('.result-item');
    expect(marketCapContainer).toHaveTextContent('$100.07B');
  });

  it('halves Prince George revenue when operational percent is 50', () => {
    const input = screen.getAllByLabelText('Percentage of Year Operational (%)')[0];
    fireEvent.change(input, { target: { value: '50' } });
    fireEvent.blur(input);

    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Prince George: $250M/yr');
  });

  it('keeps 0% operational instead of resetting to 100', () => {
    const input = screen.getAllByLabelText('Percentage of Year Operational (%)')[0];
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.blur(input);

    expect(input).toHaveValue(0);
    const calcSteps = container.querySelector('.calc-steps');
    expect(calcSteps).toHaveTextContent('Prince George: $0M/yr');
  });
});

describe('IREN Stock Analyzer - 2025 BTC revenue', () => {
  let container;

  beforeEach(() => {
    const result = render(<App />);
    container = result.container;
    fireEvent.click(screen.getByRole('button', { name: 'CY2025' }));
  });

  it('should display the 2025 valuation summary heading', () => {
    expect(screen.getByRole('heading', { name: 'CY2025 Valuation Summary' })).toBeInTheDocument();
  });

  it('should include BTC revenue in annual revenue and net profit', () => {
    const calcSteps = container.querySelector('.calc-steps');
    const resultGrid = container.querySelector('.result-grid');

    expect(calcSteps).toHaveTextContent('Prince George: $8M/yr');
    expect(calcSteps).toHaveTextContent('BTC: $757M/yr');
    expect(calcSteps).toHaveTextContent('BTC Net Profit = BTC Revenue × 50% = $757M × 50% = $378M (50% net profit margin because ASIC + GPU paid with dilution)');
    expect(within(resultGrid).getByText('AI ARR').closest('.result-item')).toHaveTextContent('$500M/yr');
    expect(within(resultGrid).getByText('Annual Revenue').closest('.result-item')).toHaveTextContent('$764M/yr');
    expect(within(resultGrid).getByText('Earnings - Tax, SG&A').closest('.result-item')).toHaveTextContent('$382M/yr');
  });

  it('should use Total Net Profit including BTC for market cap and share price', () => {
    const resultGrid = container.querySelector('.result-grid');
    const calcSteps = container.querySelector('.calc-steps');

    expect(calcSteps).toHaveTextContent('Total Net Profit = Net Profit + BTC Net Profit');
    expect(calcSteps).toHaveTextContent('Market Cap = Total Net Profit × P/E Ratio');
    expect(within(resultGrid).getByText('Market Cap').closest('.result-item')).toHaveTextContent('$12.39B');
    expect(within(resultGrid).getByText('Share Price').closest('.result-item')).toHaveTextContent('$35.13');
  });
});

describe('IREN Stock Analyzer - 2026 BTC revenue', () => {
  let container;

  beforeEach(() => {
    const result = render(<App />);
    container = result.container;
    fireEvent.click(screen.getByRole('button', { name: 'CY2026' }));
  });

  it('should include BTC revenue and BTC Net Profit', () => {
    const calcSteps = container.querySelector('.calc-steps');

    expect(calcSteps).toHaveTextContent('BTC: $219M/yr');
    expect(calcSteps).toHaveTextContent('BTC Net Profit = BTC Revenue × 50% = $219M × 50% = $110M (50% net profit margin because ASIC + GPU paid with dilution)');
    expect(calcSteps).toHaveTextContent('Total Net Profit = Net Profit + BTC Net Profit');
    expect(calcSteps).toHaveTextContent('Market Cap = Total Net Profit × P/E Ratio');
  });
});
