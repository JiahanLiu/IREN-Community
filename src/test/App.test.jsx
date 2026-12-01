import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';

describe('default CY2027 view', () => {
  it('shows the golden share price', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'CY2027 Valuation Summary' })).toBeInTheDocument();
    const sharePrice = screen.getByText('Share Price').closest('.result-item');
    expect(sharePrice).toHaveTextContent('$82.56');
    expect(screen.getByText(
      'Fully Diluted Shares = 352.7M × (1 + 40%) + 18.2M CEO Compensation = 512.0M',
    )).toBeInTheDocument();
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
    expect(marketCapValue).toHaveTextContent('$-4.30B');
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
    expect(within(resultGrid).getByText('Share Price').closest('.result-item')).not.toHaveTextContent('$82.56');
  });
});
