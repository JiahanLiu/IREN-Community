import React from 'react';
import { BASE_2025_SHARES } from '../constants/scenarios';
import Accordion from './shared/Accordion';
import NumberField from './shared/NumberField';

function ShareParams({
  isOpen,
  setIsOpen,
  peRatio,
  onPeRatioChange,
  corporateTaxRate,
  onCorporateTaxRateChange,
  taxLossShieldPercent,
  onTaxLossShieldPercentChange,
  sgaExpense,
  onSgaExpenseChange,
  useDirectSharesInput,
  onUseDirectSharesInputChange,
  dilutionPercentage,
  onDilutionPercentageChange,
  directShares,
  onDirectSharesChange,
  currentShares,
  fullyDilutedShares,
}) {
  return (
    <Accordion
      title="Share Price Calculation Parameters"
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
    >
      <NumberField
        label="P/E Ratio"
        value={peRatio}
        onChange={onPeRatioChange}
      />
      <NumberField
        label="Corporate Tax Rate (%)"
        value={corporateTaxRate}
        onChange={onCorporateTaxRateChange}
      />
      <NumberField
        label="Tax Loss Carryforward Shield (% of Corporate Tax)"
        value={taxLossShieldPercent}
        onChange={onTaxLossShieldPercentChange}
      />
      <NumberField
        label="SG&A Expense ($M)"
        value={sgaExpense}
        onChange={onSgaExpenseChange}
      />

      <div className="input-row">
        <label>Shares Calculation Method</label>
        <div className="radio-group">
          <label>
            <input
              type="radio"
              checked={!useDirectSharesInput}
              onChange={() => {
                if (BASE_2025_SHARES > 0) {
                  const calculatedDilution = ((directShares / BASE_2025_SHARES) - 1) * 100;
                  onDilutionPercentageChange(Math.max(0, calculatedDilution));
                }
                onUseDirectSharesInputChange(false);
              }}
            />
            Calculate from 2025 Shares + Dilution
          </label>
          <label>
            <input
              type="radio"
              checked={useDirectSharesInput}
              onChange={() => {
                onUseDirectSharesInputChange(true);
                onDirectSharesChange(currentShares);
              }}
            />
            Direct Input
          </label>
        </div>
      </div>

      {!useDirectSharesInput ? (
        <>
          <NumberField
            label="Dilution Percentage (%)"
            value={dilutionPercentage}
            onChange={onDilutionPercentageChange}
          />
          <div className="calc-steps">
            <div>Fully Diluted Shares = {BASE_2025_SHARES}M × (1 + {dilutionPercentage}%) = {fullyDilutedShares.toFixed(1)}M</div>
          </div>
        </>
      ) : (
        <NumberField
          label="Fully Diluted Shares (millions)"
          value={directShares}
          onChange={onDirectSharesChange}
        />
      )}
    </Accordion>
  );
}

export default ShareParams;
