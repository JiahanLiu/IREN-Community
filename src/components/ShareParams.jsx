import React from 'react';
import {
  ACTUAL_DILUTION_PRICES,
  CAPEX_PROFIT_PERCENT,
  DC_ABF_ADVANCE_PERCENT,
  DC_ABF_SAME_YEAR_OPERATIONAL_PERCENT,
  DC_ABF_START_YEAR,
  DC_CAPEX_ONLINE_YEAR_PERCENT,
  DILUTION_START_YEAR,
  LAST_MODELED_YEAR,
  DILUTION_PRICE_FLOOR,
  NVIDIA_WARRANTS,
  SHARES_OUTSTANDING,
  START_YEAR_REMAINING_MONTHS,
} from '../constants/dilution';
import { SCENARIO_YEARS } from '../constants/scenarios';
import { MONTHS_PER_YEAR } from '../model/units';
import { formatPercent, formatScenarioName, formatShares, formatValue } from '../utils/formatters';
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
    viewBox="0 0 922 168"
    role="img"
    aria-label="Dilution cash and share flow: cash in hand plus extra prepayment funds uncovered capex after DC ABF, a gap issues shares at the average of last year's and this year's price, and negative ending cash issues shares the next year"
  >
    <defs>
      <marker id="dilution-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L6,3 L0,6 Z" fill="#495057" />
      </marker>
    </defs>
    <FlowBox x={8} y={44} width={160} height={80} lines={['Cash in hand', 'start + warrant cash', '− convertible', 'principal (CY2029+)']} />
    <FlowArrow x1={168} y1={84} x2={190} y2={84} />
    <FlowBox x={192} y={44} width={160} height={80} lines={['Capex need', '70/30 DC + GPU']} />
    <FlowArrow x1={352} y1={84} x2={374} y2={84} />
    <FlowBox x={376} y={44} width={160} height={80} lines={['Utilize Prepayments,', 'GPU Financing,', 'DC ABF']} />
    <FlowArrow x1={536} y1={84} x2={558} y2={84} />
    <FlowBox x={560} y={44} width={160} height={80} lines={['Look at remaining', 'balance']} />
    <FlowArrow x1={720} y1={70} x2={742} y2={44} />
    <FlowArrow x1={720} y1={98} x2={742} y2={124} />
    <FlowBox x={744} y={4} width={170} height={72} lines={['Issue shares at avg of', "last year's and", "this year's price"]} />
    <FlowBox x={744} y={92} width={170} height={72} lines={['Leftover cash added', 'cash in hand']} />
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
      conversion value (V = 0), so the note is paid off as debt.
    </p>
    <p>
      Convertibles are back-calculated from settlement in two passes. The first pass solves every year this
      way, with cash and capex shares carried forward. Each note’s settlement price is read from that pass:
      the CY2029 price for the 2029 notes, and the CY2030 price for all later notes (a stand-in for maturities
      after 2030). The conversion shares each note issues at its settlement price, and the shares raised for
      any convertible principal shortfall, are locked and carried back to every year from{' '}
      {formatScenarioName(SCENARIO_YEARS[0])}, so earlier years already include all the dilution expected at
      settlement.
    </p>
    <p>
      The second pass reruns every year with those locked shares, so P is simply market cap divided by
      fully diluted shares, and cash and capex dilution are recalculated. The model does not loop again,
      so the final CY2029 and CY2030 prices can differ slightly from the settlement prices used to lock the
      shares.
    </p>

    <div className="calc-steps-section-header calc-steps-section-header-margin">
      How Nvidia warrants work:
    </div>
    <p>
      Nvidia holds warrants for {formatShares(NVIDIA_WARRANTS.totalShares)} shares at a{' '}
      {formatPrice(NVIDIA_WARRANTS.strike)} strike. They are exercised as GPUs are delivered, spread evenly
      over {formatScenarioName(warrantYears[0])}–
      {formatScenarioName(warrantYears[warrantYears.length - 1])}:{' '}
      {formatShares(warrantSharesPerYear)} shares and {formatShares(warrantSharesPerYear)} ×{' '}
      {formatPrice(NVIDIA_WARRANTS.strike)} = {formatValue(warrantSharesPerYear * NVIDIA_WARRANTS.strike)} of
      cash each year. The cash is added to unrestricted cash in hand that year.
    </p>

    <div className="calc-steps-section-header calc-steps-section-header-margin">
      How dilution for additional unfunded capex is calculated:
    </div>
    <p>
      The CY2026 count starts at {SHARES_OUTSTANDING.toFixed(2)}M shares, minus the Citi prepaid forwards.
      It already includes every convertible note’s dilution, back-calculated from the share price when each
      note comes due.
    </p>
    <p>
      From the{' '}
      <a href="https://t.co/J6BQbrIxK5" target="_blank" rel="noopener noreferrer">10-Q</a>, it’s stated
      that SBC is counted in SG&amp;A, and the CEO compensation, although not vested, has already started
      being amortized and counted in Q1FY27 SG&amp;A.
    </p>
    <p>
      Each year requires funds {DC_CAPEX_ONLINE_YEAR_PERCENT}% of that year’s data-center capex and{' '}
      {100 - DC_CAPEX_ONLINE_YEAR_PERCENT}% of the next year’s, plus that year’s new GPU capex. This ratio
      comes from the fact that IREN's development cycle is such that the major site like SW1 come online in
      Q4 so the expensive components of the DC come in Q3CY (Q1FY) and I model every site in 2028+ to come
      online Q4. Funding is first taken from cash in hand, prepayments, GPU financing, up to 50% of profits
      that year if any, and available DC ABF. From {formatScenarioName(DC_ABF_START_YEAR)} onwards, DC ABF
      covers DC capex up to {DC_ABF_ADVANCE_PERCENT}% of previously accumulated unencumbered DC assets. A
      site’s DC starts counting as collateral in the same year if it is at least{' '}
      {DC_ABF_SAME_YEAR_OPERATIONAL_PERCENT}% operational, otherwise the year after. For CY2029+, cash in hand
      is after any convertible principal paid that year. CY2026 has {START_YEAR_REMAINING_MONTHS} of{' '}
      {MONTHS_PER_YEAR} months left, so the funding gap uses{' '}
      {START_YEAR_REMAINING_MONTHS}/{MONTHS_PER_YEAR} of CY2026’s own DC and GPU, plus the{' '}
      {100 - DC_CAPEX_ONLINE_YEAR_PERCENT}% share of CY2027 DC. Capex shortfall is issued as new shares at
      the average of last year’s price and this year’s final share price, each floored at ${DILUTION_PRICE_FLOOR}.
      Last year’s price is the prior year’s modeled share price, so a negative CY2026 price counts as $1.
      This year’s price is the final price after the new shares. Negative-cash raises use the same price.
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
      <div className="calc-steps-section-header calc-steps-section-header-margin">Convertibles:</div>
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

const CapexFunding = ({ row }) => {
  if (!row || row.year < DILUTION_START_YEAR) return null;
  const nextYear = String(Number(row.year) + 1);
  const partialYear = row.capexRemainingMonths < MONTHS_PER_YEAR;
  const thisDcPart = `${formatScenarioName(row.year)} DC ${formatValue(row.capexThisYearDc)}`;
  const nextDcPart = row.year === LAST_MODELED_YEAR
    ? `no ${formatScenarioName(nextYear)} DC`
    : `${formatScenarioName(nextYear)} DC ${formatValue(row.capexNextYearDc)}`;
  const gpuPart = `${formatScenarioName(row.year)} GPU ${formatValue(row.capexNewGpuCapex)}`;
  const availablePart = partialYear
    ? `${formatValue(row.capexAbfAvailable)} completed by Sept`
    : `${formatValue(row.capexAbfAvailable)} available at ${DC_ABF_ADVANCE_PERCENT}%`;
  const unencumbered = `${formatValue(row.capexUnencumberedDc)} start, ${availablePart}, ${formatValue(row.capexAbfUsed)} used`;
  const raise = row.capexActualRaise;
  const dilutionValue = raise
    ? `${formatValue(row.capexFundedByDilution)} (${formatValue(raise.atm)} ATM + ${formatValue(raise.convertibleTotal)} convertibles)`
    : formatValue(row.capexFundedByDilution);
  const rows = [
    ['Unencumbered DC Assets', unencumbered],
    ['Capex Funded by Prepayment', formatValue(row.capexFundedByPrepayment)],
    ['Capex Funded by GPU Financing', formatValue(row.capexFundedByGpuFinancing)],
    ['Capex Funded by DC ABF', formatValue(row.capexFundedByDcAbf)],
    ['Capex Funded by Unrestricted Cash', formatValue(row.capexFundedByCash)],
    [`Capex Funded by Profit (${CAPEX_PROFIT_PERCENT}%)`, formatValue(row.capexFundedByProfit)],
    ['Capex Funded by Dilution', dilutionValue],
    ['Total New Capex', `${formatValue(row.capexTotalNew)} (${thisDcPart} + ${nextDcPart} + ${gpuPart})`],
  ];
  return (
    <>
      {rows.map(([label, value]) => (
        <div key={label} className="input-row">
          <label>{label}</label>
          <div className="dilution-price">{value}</div>
        </div>
      ))}
      {row.capexAbfShortfall > 0 && (
        <div className="input-row">
          <label>DC ABF cap</label>
          <div className="dilution-price">
            DC ABF capped: {formatValue(row.capexAbfDesired)} desired exceeds {formatValue(row.capexAbfAvailable)} available; {formatValue(row.capexAbfShortfall)} paid with extra prepayment, cash, or dilution
          </div>
        </div>
      )}
    </>
  );
};

const CapexOverrides = ({ label, sites }) => (
  <div className="input-row">
    <label>{label}</label>
    <div className="dilution-price">
      {sites.length > 0
        ? sites.map((site) => `${site.name}: ${formatPercent(site.percent)}`).join(', ')
        : 'None'}
    </div>
  </div>
);

const capexNeedTerms = (sites, costKey, overrideKey, modelPercent) => {
  const list = sites || [];
  const isOverride = (site) => site[overrideKey] !== null;
  const modelCapex = list
    .filter((site) => !isOverride(site))
    .reduce((sum, site) => sum + site[costKey], 0);
  const modelTerm = `${formatValue(modelCapex)} × ${modelPercent}%`;
  const overrideTerms = list
    .filter((site) => isOverride(site) && site[costKey] > 0)
    .map((site) => `${formatValue(site[costKey])} × ${formatPercent(site[overrideKey])} (${site.name})`);
  if (overrideTerms.length === 0) return modelTerm;
  const terms = modelCapex > 0 ? [modelTerm, ...overrideTerms] : overrideTerms;
  return terms.length > 1 ? `(${terms.join(' + ')})` : terms[0];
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
  const priorYear = String(Number(row.year) - 1);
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
      <div>This Year DC Capex ({formatScenarioName(row.year)}, {DC_CAPEX_ONLINE_YEAR_PERCENT}% online-year share):</div>
      {row.capexDcSites.filter((site) => site.role === 'online').map((site) => (
        <div key={`online-${site.id}`}>
          {site.name}: {formatValue(site.newDcCapex)} × {formatPercent(site.sharePercent)}
          {site.paidPercent > 0 ? ` (${formatPercent(site.paidPercent)} already paid)` : ''}
          {partialYear ? ` × ${row.capexRemainingMonths}/${MONTHS_PER_YEAR}` : ''}
          {' = '}{formatValue(partialYear ? site.amountFunding : site.amount)}
        </div>
      ))}
      <div>This Year DC = {formatValue(partialYear
        ? row.capexDcSites.filter((site) => site.role === 'online').reduce((sum, site) => sum + site.amountFunding, 0)
        : row.capexThisYearDcNet)}
      </div>
      <div>Next Year DC Capex ({formatScenarioName(nextYear)}, {100 - DC_CAPEX_ONLINE_YEAR_PERCENT}% year-before share):</div>
      {row.year === LAST_MODELED_YEAR ? (
        <div>Next Year DC = {formatValue(0)} (no CY{nextYear} sites)</div>
      ) : (
        <>
          {row.capexDcSites.filter((site) => site.role === 'yearBefore').map((site) => (
            <div key={`before-${site.id}`}>
              {site.name}: {formatValue(site.newDcCapex)} × {formatPercent(site.sharePercent)}
              {site.paidPercent > 0 ? ` (${formatPercent(site.paidPercent)} already paid)` : ''}
              {' = '}{formatValue(site.amount)}
            </div>
          ))}
          <div>Next Year DC = {formatValue(row.capexNextYearDcNet)}</div>
        </>
      )}
      <div>
        Uncovered DC Capex = {formatValue(row.capexDcNeed)}
      </div>
      <div>Unencumbered DC Assets:</div>
      {(row.capexEligibleDcSites || []).map((site) => (
        <div key={`elig-${site.id}`}>
          {site.name}: {formatValue(site.dcCost)}
          {site.reason === 'sameYear'
            ? ` (${formatPercent(site.operationalPercent)} operational)`
            : ` (online ${formatScenarioName(String(Number(row.year) - 1))})`}
        </div>
      ))}
      <div>
        Unencumbered DC = {formatValue(row.capexUnencumberedDc)}; ABF available = {formatValue(row.capexUnencumberedDc)} × {DC_ABF_ADVANCE_PERCENT}%{String(row.year) < DC_ABF_START_YEAR ? ` (no ABF before ${formatScenarioName(DC_ABF_START_YEAR)})` : ''} = {formatValue(row.capexAbfAvailable)}
      </div>
      <div>
        DC ABF desired = {formatValue(row.capexAbfDesired)}; used = {formatValue(row.capexAbfUsed)}; shortfall = {formatValue(row.capexAbfShortfall)}
      </div>
      <div>This Year New GPU Capex ({formatScenarioName(row.year)}):</div>
      {row.capexGpuSites.map((site) => (
        <div key={site.id}>
          {site.name}: GPU {formatValue(site.newGpuCapex)}
        </div>
      ))}
      <div>New GPU Capex = {formatValue(row.capexNewGpuCapex)}</div>
      {partialYear && (
        <div>
          {formatScenarioName(row.year)} Months Remaining: {row.capexRemainingMonths} of {MONTHS_PER_YEAR} (funding gap uses December; breakdown is full year)
        </div>
      )}
      <div>
        GPU Capex Need = {capexNeedTerms(row.capexGpuSites, 'newGpuCapex', 'gpuCapexOverridePercent', row.gpuCapexUncoveredPercent)}{monthsFactor} = {formatValue(row.capexGpuNeed)}
      </div>
      <div>
        Extra Prepayment after GPUs = {formatValue(partialYear ? row.capexFundingExtraUsed : row.capexExtraPrepayment)}; used = {formatValue(row.capexFundingExtraUsed)}
      </div>
      <div>
        Capex Need = {formatValue(row.capexDcNeed)} + {formatValue(row.capexFundingAbfShortfall)} + {formatValue(row.capexGpuNeed)} − {formatValue(row.capexFundingExtraUsed)} = {formatValue(row.capexNeed)}
      </div>
      <div>
        Profit for Capex = max({formatValue(row.netProfit)}, 0) × {CAPEX_PROFIT_PERCENT}% ={' '}
        {formatValue(row.capexProfitAvailable)}; used = {formatValue(row.capexProfitUsed)}
      </div>
      <div>
        Capex Funding Gap = max(0, {formatValue(row.capexNeed)} − {formatValue(Math.max(row.availableCash, 0))} −{' '}
        {formatValue(row.capexProfitUsed)}) = {formatValue(row.capexGap)}
      </div>
      <div>Pre-dilution Price = {formatPrice(row.preDilutionPrice)}</div>
      {row.actualDilutionPrice > 0 && (
        <div>Actual {formatScenarioName(row.year)} ATM Average Price = {formatPrice(row.actualDilutionPrice)} (used for capex and negative-cash dilution)</div>
      )}
      {!(row.actualDilutionPrice > 0) && (
        <div>
          Dilution Price = (max({formatPrice(row.priorSharePrice)} {formatScenarioName(priorYear)}, {formatPrice(DILUTION_PRICE_FLOOR)}) + max({formatPrice(row.sharePrice)} {formatScenarioName(row.year)}, {formatPrice(DILUTION_PRICE_FLOOR)})) / 2 = {formatPrice(row.dilutionPrice)}
        </div>
      )}
      <div>
        Capex Dilution Shares = {formatValue(row.capexGap)} / {formatPrice(row.capexPrice)} = {formatShares(row.capexShares)}
      </div>
      <div>
        Ending Unrestricted Cash = {formatValue(row.availableCash)} + {formatValue(row.capexPrice > 0 ? row.capexGap : 0)} − {formatValue(row.capexNeed)} + {formatValue(row.netProfit)} = {formatValue(row.endingCash)}
      </div>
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
  dcCapexOverrides = [],
  gpuCapexOverrides = [],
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
          <CapexOverrides label="DC Capex Not Covered % - Site Overrides" sites={dcCapexOverrides} />
          <CapexOverrides label="GPU Capex Not Covered % - Site Overrides" sites={gpuCapexOverrides} />
          {isYearScenario && <DilutionPrice row={dilutionRow} />}
          {isYearScenario && <CapexFunding row={dilutionRow} />}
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
