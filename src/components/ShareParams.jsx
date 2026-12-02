import React from 'react';
import {
  ACTUAL_DILUTION_PRICES,
  DILUTION_START_YEAR,
  LAST_MODELED_YEAR,
  NEGATIVE_CASH_PRICE_FLOOR,
  NVIDIA_WARRANTS,
  SHARES_OUTSTANDING,
  START_YEAR_REMAINING_MONTHS,
} from '../constants/dilution';
import { SCENARIO_YEARS } from '../constants/scenarios';
import { MONTHS_PER_YEAR } from '../model/units';
import { formatScenarioName, formatShares, formatValue } from '../utils/formatters';
import Accordion from './shared/Accordion';
import CalcSteps from './shared/CalcSteps';
import NumberField from './shared/NumberField';

const formatPrice = (value) => `$${(Number(value) || 0).toFixed(2)}`;
const actualDilutionEntries = Object.entries(ACTUAL_DILUTION_PRICES);
const warrantYears = NVIDIA_WARRANTS.years;
const warrantSharesPerYear = NVIDIA_WARRANTS.totalShares / warrantYears.length;

const FLOW_LINE_HEIGHT = 14;

const FlowBox = ({ x, y, width, height, lines }) => {
  const firstBaseline = y + height / 2 - ((lines.length - 1) * FLOW_LINE_HEIGHT) / 2 + 4;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx="6" fill="#fff" stroke="#71DA80" strokeWidth="1.5" />
      {lines.map((line, index) => (
        <text key={line} x={x + width / 2} y={firstBaseline + index * FLOW_LINE_HEIGHT} textAnchor="middle">{line}</text>
      ))}
    </g>
  );
};

const FlowArrow = ({ x1, y1, x2, y2 }) => (
  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#495057" strokeWidth="1.25" markerEnd="url(#dilution-arrow)" />
);

const DilutionFlow = () => (
  <svg
    className="dilution-flow"
    viewBox="0 0 1106 168"
    role="img"
    aria-label="Dilution cash and share flow: cash in hand funds uncovered capex, a gap issues shares this year, and negative ending cash issues shares the next year"
  >
    <defs>
      <marker id="dilution-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L6,3 L0,6 Z" fill="#495057" />
      </marker>
    </defs>
    <FlowBox x={8} y={44} width={160} height={80} lines={['Cash in hand', 'start + warrant cash', '− convertible', 'principal (CY2029+)']} />
    <FlowArrow x1={168} y1={84} x2={190} y2={84} />
    <FlowBox x={192} y={44} width={160} height={80} lines={['Capex need', 'uncovered % of', 'next year’s capex']} />
    <FlowArrow x1={352} y1={84} x2={374} y2={84} />
    <FlowBox x={376} y={44} width={160} height={80} lines={['Funding gap', 'max(0, need − cash)']} />
    <FlowArrow x1={536} y1={84} x2={558} y2={84} />
    <FlowBox x={560} y={44} width={160} height={80} lines={['Capex shares', 'this year', 'gap / pre-dilution', 'price']} />
    <FlowArrow x1={720} y1={84} x2={742} y2={84} />
    <FlowBox x={744} y={44} width={160} height={80} lines={['Ending cash', 'cash + proceeds', '− need + profit']} />
    <FlowArrow x1={904} y1={70} x2={926} y2={44} />
    <FlowArrow x1={904} y1={98} x2={926} y2={124} />
    <FlowBox x={928} y={4} width={170} height={72} lines={['Issue shares at', 'average price;', 'count next year,', 'which starts at $0']} />
    <FlowBox x={928} y={92} width={170} height={72} lines={['Leftover cash', 'starts the next year']} />
  </svg>
);

const DilutionMethod = () => (
  <div className="dilution-method">
    <div className="calc-steps-section-header">How convertibles are calculated:</div>
    <p>
      Convertible notes are treated as net-share settled at or above the strike. At share price P, each
      note is worth V = max(0, N × max(P − K, 0) − M × max(min(P, C) − K, 0)) to its holders and adds
      V / P shares. N is conversion shares, K is the conversion price (also the capped-call strike), M is
      capped-call shares, and C is the cap. Between the strike and the cap, capped calls can offset the
      whole premium. Above the cap, only the value over the cap remains. Below the strike there is no
      conversion value (V = 0), so the note is paid off like debt, as described below.
    </p>
    <p>
      Convertible principal is paid in each note’s settlement year (CY2029 for the 2029 notes, CY2030 for the rest),
      whether the price is above or below the strike. Cash in hand that year is used first. If it is not
      enough, the shortfall is raised by issuing however many shares it takes at the settlement price.
    </p>
    <p>
      The share count depends on P, and P depends on the share count, so P is solved rather than divided
      out. Noteholders take V(P) dollars of the market cap, plus any convertible principal shortfall, and everyone else
      splits the rest: market cap = P × S + V(P) + shortfall, where S is every non-convertible share. The
      model finds P by bisection.
    </p>
    <p>
      Convertibles are then back-calculated from settlement in two passes. The first pass solves every
      year this way, with cash and capex shares carried forward. Each note’s settlement price is read from
      that pass: the CY2029 price for the 2029 notes, and the CY2030 price for all later notes (a stand-in
      for maturities after 2030). The conversion shares each note issues at its settlement price, and the
      shares raised for any convertible principal shortfall, are locked and carried back to every year from{' '}
      {formatScenarioName(SCENARIO_YEARS[0])}, so earlier years already include all the dilution expected at settlement.
    </p>
    <p>
      The second pass reruns every year with those locked shares, so P is simply market cap divided by
      fully diluted shares, and cash and capex dilution are recalculated. The model does not loop again,
      so the final CY2029 and CY2030 prices can differ slightly from the settlement prices used to lock the
      shares.
    </p>

    <div className="calc-steps-section-header calc-steps-section-header-margin">How Nvidia warrants work:</div>
    <p>
      Nvidia holds warrants for {formatShares(NVIDIA_WARRANTS.totalShares)} shares at a{' '}
      {formatPrice(NVIDIA_WARRANTS.strike)} strike. They are exercised as GPUs are delivered, spread evenly
      over {formatScenarioName(warrantYears[0])}–{formatScenarioName(warrantYears[warrantYears.length - 1])}:{' '}
      {formatShares(warrantSharesPerYear)} shares and {formatShares(warrantSharesPerYear)} ×{' '}
      {formatPrice(NVIDIA_WARRANTS.strike)} = {formatValue(warrantSharesPerYear * NVIDIA_WARRANTS.strike)} of
      cash each year. The cash is added to unrestricted cash in hand that year and is spent before any new
      shares are issued: on uncovered capex every year, and on convertible principal from CY2029, when the first
      convertible notes come due. The shares join the count in the year they are exercised and stay in
      every later year.
    </p>

    <div className="calc-steps-section-header calc-steps-section-header-margin">How dilution for additional unfunded capex is calculated:</div>
    <p>
      The CY2026 count starts at {SHARES_OUTSTANDING.toFixed(2)}M shares, plus CEO compensation, minus the
      Citi prepaid forwards. It already includes every convertible note’s dilution, back-calculated from the
      share price when each note comes due.
    </p>
    <p>
      Each year funds the uncovered portion of the next year’s new data-center and GPU capex, using the DC
      and GPU percentages above, from cash in hand after any convertible principal paid that year (CY2029 and
      CY2030 only). CY2026 has{' '}
      {START_YEAR_REMAINING_MONTHS} of {MONTHS_PER_YEAR} months left, so it funds only{' '}
      {START_YEAR_REMAINING_MONTHS}/{MONTHS_PER_YEAR} × DC % × CY2027’s new DC capex, plus the same share of
      GPU capex. CY2030 has no following year. Any capex shortfall is issued as new shares this year at the
      pre-dilution price (market cap divided by shares including convertibles and warrants, but not this
      year’s new capex shares). If the year still ends negative after adding net
      profit, the remaining hole is raised at the average of the previous and current year’s prices, with
      any price below {formatPrice(NEGATIVE_CASH_PRICE_FLOOR)} (including a negative one) counted as{' '}
      {formatPrice(NEGATIVE_CASH_PRICE_FLOOR)}. Those shares count from the next year, which starts at $0.
      {actualDilutionEntries.map(([year, price]) => (
        <React.Fragment key={year}>
          {' '}{formatScenarioName(year)} uses IREN’s actual average ATM sale price so far that year,{' '}
          {formatPrice(price)}, for both capex and negative-cash dilution.
        </React.Fragment>
      ))}
    </p>
    <p>
      The same percentages set how each site is financed. That share of
      the site’s DC and GPU cost is paid with cash in hand or new shares, so it is not borrowed and carries
      no interest. Only the rest, after customer prepayments, is financed with debt.
    </p>
    <DilutionFlow />
  </div>
);

const NoteSettlementStep = ({ entry }) => {
  const { note, settlementYear, settlementPrice: price, premium, shares } = entry;
  const strike = note.conversionPrice;
  const label = `${note.name}: ${formatScenarioName(settlementYear)} at ${formatPrice(price)}`;

  if (!(price > 0)) return <div>{label}: {formatShares(0)}</div>;
  if (price < strike) {
    return (
      <div>
        {label} (below K {formatPrice(strike)}): no conversion value = {formatShares(shares)}; {formatValue(note.principal)} convertible principal paid in {formatScenarioName(settlementYear)}
      </div>
    );
  }
  return (
    <div>
      {label}: {formatShares(note.conversionShares)} × ({formatPrice(price)} − {formatPrice(strike)}) − {formatShares(note.cappedCallShares)} × ({formatPrice(Math.min(price, note.cap))} − {formatPrice(strike)}) = {formatValue(premium)}; {formatValue(premium)} / {formatPrice(price)} = {formatShares(shares)}
    </div>
  );
};

const ConvertibleSteps = ({ row, convertibles, principalSettlements, pass1ByYear }) => {
  const settlementYears = [...new Set((convertibles || []).map((entry) => entry.settlementYear))];
  return (
    <>
      <div className="calc-steps-section-header calc-steps-section-header-margin">Convertibles (locked at settlement price):</div>
      <div>Settlement Prices (first pass, market cap = P × S + V(P) + shortfall):</div>
      {settlementYears.map((year) => {
        const pass1 = pass1ByYear?.[year];
        if (!pass1) return null;
        const noteValue = pass1.convertibleShares * pass1.sharePrice;
        const otherShares = pass1.fullyDilutedShares - pass1.convertibleShares - pass1.principalShares;
        return (
          <div key={year}>
            {formatScenarioName(year)}: {formatValue(pass1.marketCap)} = P × {formatShares(otherShares)} + V(P)
            {pass1.principalRaise > 0 ? ` + ${formatValue(pass1.principalRaise)}` : ''} → P = {formatPrice(pass1.sharePrice)}, V = {formatValue(noteValue)}
          </div>
        );
      })}
      <div>Conversion Shares per Note:</div>
      {(convertibles || []).map((entry) => (
        <NoteSettlementStep key={entry.note.id} entry={entry} />
      ))}
      <div>Convertible Principal Shortfall Shares:</div>
      {(principalSettlements || []).map((entry) => (
        <div key={entry.year}>
          {formatScenarioName(entry.year)}: max(0, {formatValue(entry.principalDue)} due − {formatValue(entry.cashInHand)} cash in hand) = {formatValue(entry.shortfall)}; {formatValue(entry.raised)} / {formatPrice(entry.settlementPrice)} = {formatShares(entry.shares)}
        </div>
      ))}
      <div className="calc-steps-total">
        Total Convertible Shares = {formatShares(row.convertiblePremiumShares)} conversion + {formatShares(row.convertiblePrincipalShares)} principal = {formatShares(row.convertibleShares)}
      </div>
    </>
  );
};

const DilutionPrice = ({ row }) => {
  if (!row || row.year < DILUTION_START_YEAR) return null;
  const priorYear = String(Number(row.year) - 1);
  const sharesIssued = row.capexShares + row.negativeCashSharesIssued + row.principalShares;
  const sharesDiluted = row.baseShareIncrease + sharesIssued;
  const priceSource = row.actualDilutionPrice > 0
    ? 'Actual ATM Average'
    : `Avg of ${formatScenarioName(priorYear)} and ${formatScenarioName(row.year)}`;
  return (
    <div className="input-row">
      <label>
        {formatScenarioName(row.year)} Dilution Price ({priceSource})
      </label>
      <div className="dilution-price">
        {formatPrice(row.dilutionPrice)}, {formatShares(sharesDiluted)} shares diluted
        {row.baseShareIncrease !== 0
          ? ` (${formatShares(row.baseShareIncrease)} between ${formatScenarioName(priorYear)} and ${formatScenarioName(row.year)} + ${formatShares(sharesIssued)} new)`
          : ''}
      </div>
    </div>
  );
};

const DilutionSteps = ({ row, convertibles, principalSettlements, pass1ByYear }) => {
  if (!row) return null;

  const convertibleSteps = (
    <ConvertibleSteps
      row={row}
      convertibles={convertibles}
      principalSettlements={principalSettlements}
      pass1ByYear={pass1ByYear}
    />
  );

  if (row.year < DILUTION_START_YEAR) {
    return (
      <CalcSteps defaultOpen>
        <DilutionMethod />
        {convertibleSteps}
        <div className="calc-steps-section-header calc-steps-section-header-margin">Fully Diluted Shares:</div>
        <div>
          Fully Diluted Shares = {formatShares(row.baseShares)} + {formatShares(row.convertibleShares)} Convertibles = {formatShares(row.fullyDilutedShares)}
        </div>
      </CalcSteps>
    );
  }

  const nextYear = String(Number(row.year) + 1);
  const dcPercent = row.dcCapexUncoveredPercent;
  const gpuPercent = row.gpuCapexUncoveredPercent;
  const partialYear = row.capexRemainingMonths < MONTHS_PER_YEAR;
  const monthsFactor = partialYear ? ` × ${row.capexRemainingMonths}/${MONTHS_PER_YEAR}` : '';

  return (
    <CalcSteps defaultOpen>
      <DilutionMethod />
      <div className="calc-steps-section-header">Cash and Capex:</div>
      <div>Starting Unrestricted Cash: {formatValue(row.startingCash)}</div>
      <div>
        Nvidia Warrant Cash: {formatValue(row.warrantCash)}
        {row.warrantShares > 0
          ? ` (${formatShares(row.warrantShares)} × ${formatPrice(row.warrantCash / row.warrantShares)})`
          : ''}
      </div>
      <div>Convertible Principal Repaid: {formatValue(row.principalRepaid)}</div>
      {row.principalRaise > 0 && (
        <div>Convertible Principal Shortfall Raised (shares counted from {formatScenarioName(SCENARIO_YEARS[0])}): {formatValue(row.principalRaise)}</div>
      )}
      <div>
        Available Cash = {formatValue(row.startingCash)} + {formatValue(row.warrantCash)} − {formatValue(row.principalRepaid)}
        {row.principalRaise > 0 ? ` + ${formatValue(row.principalRaise)}` : ''} = {formatValue(row.availableCash)}
      </div>
      {row.year === LAST_MODELED_YEAR ? (
        <div>Capex Need: {formatValue(0)} (no CY{nextYear} sites)</div>
      ) : (
        <>
          <div>Next Year New Capex ({formatScenarioName(nextYear)}):</div>
          {row.capexNeedSites.map((site) => (
            <div key={site.id}>
              {site.name}: DC {formatValue(site.newDcCapex)}, GPU {formatValue(site.newGpuCapex)}
            </div>
          ))}
          <div>New DC Capex = {formatValue(row.capexNewDcCapex)}</div>
          <div>New GPU Capex = {formatValue(row.capexNewGpuCapex)}</div>
          {partialYear && (
            <div>
              {formatScenarioName(row.year)} Months Remaining: {row.capexRemainingMonths} of {MONTHS_PER_YEAR}
            </div>
          )}
          <div>
            DC Capex Need = {formatValue(row.capexNewDcCapex)} × {dcPercent}%{monthsFactor} = {formatValue(row.capexDcNeed)}
          </div>
          <div>
            GPU Capex Need = {formatValue(row.capexNewGpuCapex)} × {gpuPercent}%{monthsFactor} = {formatValue(row.capexGpuNeed)}
          </div>
          <div>
            Capex Need = {formatValue(row.capexDcNeed)} + {formatValue(row.capexGpuNeed)} = {formatValue(row.capexNeed)}
          </div>
        </>
      )}
      <div>Capex Funding Gap = {formatValue(row.capexGap)}</div>
      <div>Pre-dilution Price = {formatPrice(row.preDilutionPrice)}</div>
      {row.actualDilutionPrice > 0 && (
        <div>Actual {formatScenarioName(row.year)} ATM Average Price = {formatPrice(row.actualDilutionPrice)} (used for capex and negative-cash dilution)</div>
      )}
      <div>
        Capex Dilution Shares = {formatValue(row.capexGap)} / {formatPrice(row.capexPrice)} = {formatShares(row.capexShares)}
      </div>
      <div>
        Ending Unrestricted Cash = {formatValue(row.availableCash)} + {formatValue(row.capexPrice > 0 ? row.capexGap : 0)} − {formatValue(row.capexNeed)} + {formatValue(row.netProfit)} = {formatValue(row.endingCash)}
      </div>
      {row.negativeCashPrice > 0 && row.actualDilutionPrice === 0 && (
        <div>
          Negative-cash Dilution Price = (max({formatPrice(row.priorSharePrice)}, {formatPrice(NEGATIVE_CASH_PRICE_FLOOR)}) + max({formatPrice(row.sharePrice)}, {formatPrice(NEGATIVE_CASH_PRICE_FLOOR)})) / 2 = {formatPrice(row.negativeCashPrice)}
        </div>
      )}
      {row.negativeCashSharesIssued > 0 && (
        <div>
          Negative-cash Dilution = {formatValue(-row.endingCash)} / {formatPrice(row.negativeCashPrice)} = {formatShares(row.negativeCashSharesIssued)}, counted from {formatScenarioName(nextYear)}
        </div>
      )}
      {row.uncountedNegativeCashRaise > 0 && (
        <div>
          Negative-cash Dilution of {formatValue(row.uncountedNegativeCashRaise)} would be counted in CY{nextYear} (outside the model) and is not included
        </div>
      )}

      {convertibleSteps}

      <div className="calc-steps-section-header calc-steps-section-header-margin">Fully Diluted Shares:</div>
      <div>
        Fully Diluted Shares = {formatShares(row.baseShares)}
        {row.ceoShares > 0 ? ` + ${formatShares(row.ceoShares)} CEO` : ''}
        {row.forwardShares > 0 ? ` − ${formatShares(row.forwardShares)} Forwards` : ''}
        {` + ${formatShares(row.cumulativeWarrantShares)} Warrants`}
        {` + ${formatShares(row.cumulativeCapexShares)} Capex`}
        {` + ${formatShares(row.negativeCashSharesCounted)} Negative-cash`}
        {` + ${formatShares(row.convertibleShares)} Convertibles`}
        {` = ${formatShares(row.fullyDilutedShares)}`}
      </div>
    </CalcSteps>
  );
};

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
  startingCash,
  onStartingCashChange,
  dcCapexUncoveredPercent,
  onDcCapexUncoveredPercentChange,
  gpuCapexUncoveredPercent,
  onGpuCapexUncoveredPercentChange,
  directShares,
  onDirectSharesChange,
  fullyDilutedShares,
  selectedScenario,
  dilutionRow,
  convertibles,
  principalSettlements,
  pass1ByYear,
}) {
  const isYearScenario = SCENARIO_YEARS.includes(selectedScenario);

  return (
    <Accordion
      title="Model Parameters"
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
      <NumberField
        label="Starting Unrestricted Cash ($M)"
        value={startingCash}
        onChange={onStartingCashChange}
      />

      <div className="input-row">
        <label>Shares Calculation Method</label>
        <div className="radio-group">
          <label>
            <input
              type="radio"
              checked={!useDirectSharesInput}
              onChange={() => onUseDirectSharesInputChange(false)}
            />
            Calculate from Convertibles, Warrants, and Capex
          </label>
          <label>
            <input
              type="radio"
              checked={useDirectSharesInput}
              onChange={() => {
                onUseDirectSharesInputChange(true);
                onDirectSharesChange(fullyDilutedShares);
              }}
            />
            Direct Input
          </label>
        </div>
      </div>

      {useDirectSharesInput ? (
        <NumberField
          label="Fully Diluted Shares (millions)"
          value={directShares}
          onChange={onDirectSharesChange}
        />
      ) : (
        <>
          <div className="input-row">
            <label>Not Covered by Financing/Customer Prepayments</label>
            <div className="inline-number-fields">
              <NumberField
                className="inline-number-field"
                label="DC Capex %"
                value={dcCapexUncoveredPercent}
                onChange={onDcCapexUncoveredPercentChange}
              />
              <NumberField
                className="inline-number-field"
                label="GPU Capex %"
                value={gpuCapexUncoveredPercent}
                onChange={onGpuCapexUncoveredPercentChange}
              />
            </div>
          </div>
          {isYearScenario && <DilutionPrice row={dilutionRow} />}
          {isYearScenario ? (
            <DilutionSteps
              row={dilutionRow}
              convertibles={convertibles}
              principalSettlements={principalSettlements}
              pass1ByYear={pass1ByYear}
            />
          ) : (
            <CalcSteps defaultOpen>
              <div>Fully Diluted Shares = {formatShares(fullyDilutedShares)}</div>
            </CalcSteps>
          )}
        </>
      )}
    </Accordion>
  );
}

export default ShareParams;
