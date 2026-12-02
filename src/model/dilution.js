import {
  ACTUAL_DILUTION_PRICES,
  ACTUAL_CAPEX_FUNDING,
  CAPEX_PROFIT_PERCENT,
  CONVERTIBLE_NOTES,
  DC_ABF_ADVANCE_PERCENT,
  DC_ABF_SAME_YEAR_OPERATIONAL_PERCENT,
  DC_ABF_START_YEAR,
  DC_CAPEX_ONLINE_YEAR_PERCENT,
  DEFAULT_DC_CAPEX_UNCOVERED_PERCENT,
  DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT,
  DEFAULT_STARTING_CASH,
  DILUTION_START_YEAR,
  LAST_MODELED_YEAR,
  DILUTION_PRICE_FLOOR,
  NVIDIA_WARRANTS,
  PREPAID_FORWARD_SHARES,
  SHARES_OUTSTANDING,
  START_YEAR_REMAINING_MONTHS,
} from '../constants/dilution';
import {
  BASE_2025_SHARES,
  CEO_COMPENSATION_SHARES,
  DEFAULT_SCENARIO_PARAMS,
  DEFAULT_VALUATION_INPUTS,
  SCENARIO_YEARS,
  getBtcRevenue,
  getMirantisRevenue,
} from '../constants/scenarios';
import { DEFAULT_GPU_HOURLY_RATES, DEFAULT_GPU_PRICES } from '../constants/gpus';
import { buildScenarioSites } from './siteData';
import { hasCapexOverride, resolveCapexUncoveredPercent } from './siteProfit';
import { MONTHS_PER_YEAR } from './units';
import { calculateValuation } from './valuation';

const BISECTION_ITERS = 80;

export const getNotePremium = (note, price) => {
  const intrinsic = (note.conversionShares || 0) * Math.max(price - (note.conversionPrice || 0), 0);
  const callOffset = (note.cappedCallShares || 0)
    * Math.max(Math.min(price, note.cap || 0) - (note.conversionPrice || 0), 0);
  return Math.max(0, intrinsic - callOffset);
};

export const getConvertiblePremium = (price, notes = CONVERTIBLE_NOTES) =>
  notes.reduce((sum, note) => sum + getNotePremium(note, price), 0);

export const getConvertibleShares = (price, notes = CONVERTIBLE_NOTES) => {
  const breakdown = notes.map((note) => {
    const premium = price > 0 ? getNotePremium(note, price) : 0;
    const shares = price > 0 ? premium / price : 0;
    return { note, premium, shares };
  });
  const total = breakdown.reduce((sum, entry) => sum + entry.shares, 0);
  return { total, breakdown };
};

export const solveSharePrice = (marketCap, otherShares, notes = CONVERTIBLE_NOTES) => {
  const S = otherShares || 0;
  if (!(marketCap > 0) || S <= 0) {
    const sharePrice = S > 0 ? marketCap / S : 0;
    return { sharePrice, convertibleShares: 0, fullyDilutedShares: S };
  }

  let lo = 0;
  let hi = marketCap / S;
  for (let i = 0; i < BISECTION_ITERS; i++) {
    const mid = (lo + hi) / 2;
    const f = mid * S + getConvertiblePremium(mid, notes) - marketCap;
    if (f >= 0) hi = mid;
    else lo = mid;
  }

  const sharePrice = (lo + hi) / 2;
  const { total: convertibleShares } = getConvertibleShares(sharePrice, notes);
  return {
    sharePrice,
    convertibleShares,
    fullyDilutedShares: S + convertibleShares,
  };
};

export const getWarrantForYear = (year, warrants = NVIDIA_WARRANTS) => {
  if (!(warrants.years || []).includes(year)) return { shares: 0, cash: 0 };
  const shares = (warrants.totalShares || 0) / warrants.years.length;
  return { shares, cash: shares * (warrants.strike || 0) };
};

export const getAverageDilutionPrice = (priorPrice, price) => (
  Math.max(priorPrice, DILUTION_PRICE_FLOOR) + Math.max(price, DILUTION_PRICE_FLOOR)
) / 2;

export const solveCapexDilution = ({ startPrice, capexGap, upperPrice, priceAfter }) => {
  if (!(capexGap > 0) || !(upperPrice > 0)) {
    return { sharePrice: priceAfter(0), capexPrice: 0, capexShares: 0 };
  }

  let lo = 0;
  let hi = upperPrice;
  for (let i = 0; i < BISECTION_ITERS; i++) {
    const mid = (lo + hi) / 2;
    const capexPrice = getAverageDilutionPrice(startPrice, mid);
    const actual = priceAfter(capexGap / capexPrice);
    if (actual - mid >= 0) lo = mid;
    else hi = mid;
  }

  const sharePrice = (lo + hi) / 2;
  const capexPrice = getAverageDilutionPrice(startPrice, sharePrice);
  return { sharePrice, capexPrice, capexShares: capexGap / capexPrice };
};

export const getActualDilutionPrice = (year) => ACTUAL_DILUTION_PRICES[String(year)] || 0;

export const getActualDilutionRaise = (year, notes = CONVERTIBLE_NOTES) => {
  const raise = ACTUAL_CAPEX_FUNDING[String(year)];
  if (!raise) return null;
  const convertibles = (raise.convertibleIds || [])
    .map((id) => notes.find((note) => note.id === id))
    .filter(Boolean)
    .map((note) => ({ id: note.id, name: note.name, principal: note.principal || 0 }));
  const convertibleTotal = convertibles.reduce((sum, note) => sum + note.principal, 0);
  const atm = raise.atm || 0;
  return {
    atm,
    convertibles,
    convertibleTotal,
    total: atm + convertibleTotal,
    gpuFinancing: raise.gpuFinancing ?? null,
  };
};

export const getSettlementYear = (note, lastYear = LAST_MODELED_YEAR) => (
  String(note.maturityYear) <= lastYear ? String(note.maturityYear) : lastYear
);

export const getPrincipalRepaid = (year, notes = CONVERTIBLE_NOTES, lastYear = LAST_MODELED_YEAR) =>
  notes
    .filter((note) => getSettlementYear(note, lastYear) === String(year))
    .reduce((sum, note) => sum + (note.principal || 0), 0);

export const getBaseShares = (year) => {
  if (String(year) < DILUTION_START_YEAR) {
    return {
      baseShares: BASE_2025_SHARES,
      ceoShares: 0,
      forwardShares: 0,
    };
  }
  return {
    baseShares: SHARES_OUTSTANDING,
    ceoShares: CEO_COMPENSATION_SHARES,
    forwardShares: PREPAID_FORWARD_SHARES,
  };
};

const sitesById = (yearInputs, year) => Object.fromEntries(
  (yearInputs[year]?.siteDcCosts || []).map((site) => [site.id, site])
);

const siteCostDelta = (site, prior, field) =>
  Math.max(0, (site[field] || 0) - (prior[field] || 0));

export const getDcCapexShares = (paidPercent = 0, onlineYearPercent = DC_CAPEX_ONLINE_YEAR_PERCENT) => {
  const paid = Number(paidPercent) || 0;
  return {
    yearBeforePercent: Math.max(100 - onlineYearPercent - paid, 0),
    onlinePercent: Math.min(onlineYearPercent, Math.max(100 - paid, 0)),
  };
};

export const getEligibleDcAssets = (yearSites = [], priorSites = []) => {
  const priorById = Object.fromEntries((priorSites || []).map((site) => [site.id, site]));
  const seen = new Set();
  const sites = [];
  let eligible = 0;

  const add = (site, dcCost, reason) => {
    if (seen.has(site.id) || !(dcCost > 0)) return;
    seen.add(site.id);
    eligible += dcCost;
    sites.push({
      id: site.id,
      name: site.name,
      dcCost,
      reason,
      operationalPercent: site.operationalPercent,
    });
  };

  (yearSites || []).forEach((site) => {
    const thisOp = site.operationalPercent;
    if (thisOp != null && thisOp >= DC_ABF_SAME_YEAR_OPERATIONAL_PERCENT) {
      add(site, site.dcCost || 0, 'sameYear');
      return;
    }
    const prior = priorById[site.id];
    if (prior && prior.operationalPercent != null) {
      add(site, prior.dcCost || 0, 'priorYear');
    }
  });

  (priorSites || []).forEach((prior) => {
    if (prior.operationalPercent != null) {
      add(prior, prior.dcCost || 0, 'priorYear');
    }
  });

  return { eligible, sites };
};

export const getCapexNeed = (year, years, yearInputs, percents = {}) => {
  const dcCapexUncoveredPercent = percents.dcCapexUncoveredPercent ?? DEFAULT_DC_CAPEX_UNCOVERED_PERCENT;
  const gpuCapexUncoveredPercent = percents.gpuCapexUncoveredPercent ?? DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT;
  const remainingMonths = String(year) === DILUTION_START_YEAR ? START_YEAR_REMAINING_MONTHS : MONTHS_PER_YEAR;
  const gpuFraction = remainingMonths / MONTHS_PER_YEAR;
  const thisYearDcFraction = remainingMonths / MONTHS_PER_YEAR;
  const nextYearDcFraction = 1;

  const idx = years.indexOf(String(year));
  const next = years[idx + 1];
  const prior = years[idx - 1];

  const overridePercent = (sitePercent, modelPercent) => (
    hasCapexOverride(sitePercent) ? resolveCapexUncoveredPercent(sitePercent, modelPercent) : null
  );

  const collectDc = (sites, priorById, role, fundingFraction) => {
    const rows = [];
    let display = 0;
    let grossDisplay = 0;
    let funding = 0;
    let uncoveredDisplay = 0;
    let uncoveredFunding = 0;
    let abfDisplay = 0;
    let abfFunding = 0;
    const grossSharePercent = role === 'online'
      ? DC_CAPEX_ONLINE_YEAR_PERCENT
      : 100 - DC_CAPEX_ONLINE_YEAR_PERCENT;
    (sites || []).forEach((site) => {
      const newDc = siteCostDelta(site, priorById[site.id] || {}, 'dcCost');
      if (!(newDc > 0)) return;
      const paidPercent = site.dcCapexPaidPercent ?? 0;
      const shares = getDcCapexShares(paidPercent);
      const sharePercent = role === 'online' ? shares.onlinePercent : shares.yearBeforePercent;
      const amount = newDc * sharePercent / 100;
      const grossAmount = newDc * grossSharePercent / 100;
      const dcCapexOverridePercent = overridePercent(site.dcCapexUncoveredPercent, dcCapexUncoveredPercent);
      const uncoveredPct = dcCapexOverridePercent ?? dcCapexUncoveredPercent;
      display += amount;
      grossDisplay += grossAmount;
      funding += amount * fundingFraction;
      uncoveredDisplay += amount * uncoveredPct / 100;
      uncoveredFunding += amount * uncoveredPct / 100 * fundingFraction;
      abfDisplay += amount * (1 - uncoveredPct / 100);
      abfFunding += amount * (1 - uncoveredPct / 100) * fundingFraction;
      rows.push({
        id: site.id,
        name: site.name,
        newDcCapex: newDc,
        sharePercent,
        paidPercent,
        role,
        amount,
        grossAmount,
        amountFunding: amount * fundingFraction,
        dcCapexOverridePercent,
      });
    });
    return { rows, display, grossDisplay, funding, uncoveredDisplay, uncoveredFunding, abfDisplay, abfFunding };
  };

  const thisById = sitesById(yearInputs, year);
  const priorById = prior ? sitesById(yearInputs, prior) : {};
  const thisYearDc = collectDc(yearInputs[year]?.siteDcCosts || [], priorById, 'online', thisYearDcFraction);
  const nextYearDc = next
    ? collectDc(yearInputs[next]?.siteDcCosts || [], thisById, 'yearBefore', nextYearDcFraction)
    : { rows: [], display: 0, grossDisplay: 0, funding: 0, uncoveredDisplay: 0, uncoveredFunding: 0, abfDisplay: 0, abfFunding: 0 };

  const gpuSites = [];
  let newGpuCapex = 0;
  let uncoveredGpuCapex = 0;
  let prepayment = 0;
  let gpuFinancing = 0;
  if (prior) {
    (yearInputs[year]?.siteDcCosts || []).forEach((site) => {
      const newGpu = siteCostDelta(site, priorById[site.id] || {}, 'gpuCost');
      if (newGpu > 0) {
        const gpuCapexOverridePercent = overridePercent(site.gpuCapexUncoveredPercent, gpuCapexUncoveredPercent);
        gpuSites.push({ id: site.id, name: site.name, newGpuCapex: newGpu, gpuCapexOverridePercent });
        newGpuCapex += newGpu;
        uncoveredGpuCapex += newGpu * (gpuCapexOverridePercent ?? gpuCapexUncoveredPercent) / 100;
        const gpuCost = site.gpuCost || 0;
        if (gpuCost > 0) {
          prepayment += newGpu * ((site.gpuPrepaymentFunded || 0) / gpuCost);
          gpuFinancing += newGpu * ((site.gpuDebt || 0) / gpuCost);
        }
      }
    });
  }

  let extraPrepaymentDisplay = 0;
  (yearInputs[year]?.siteDcCosts || []).forEach((site) => {
    const priorExcess = priorById[site.id]?.prepaymentExcess || 0;
    extraPrepaymentDisplay += Math.max(0, (site.prepaymentExcess || 0) - priorExcess);
  });

  const thisYearDcDisplay = thisYearDc.display;
  const nextYearDcDisplay = nextYearDc.display;
  const thisYearDcGrossDisplay = thisYearDc.grossDisplay;
  const nextYearDcGrossDisplay = nextYearDc.grossDisplay;
  const alreadyPaidDisplay = Math.max(0, thisYearDcGrossDisplay - thisYearDcDisplay)
    + Math.max(0, nextYearDcGrossDisplay - nextYearDcDisplay);
  const newDcCapexDisplay = thisYearDcGrossDisplay + nextYearDcGrossDisplay;
  const newDcCapex = thisYearDc.funding + nextYearDc.funding;
  const uncoveredDcDisplay = thisYearDc.uncoveredDisplay + nextYearDc.uncoveredDisplay;
  const uncoveredDc = thisYearDc.uncoveredFunding + nextYearDc.uncoveredFunding;
  const desiredAbfDisplay = thisYearDc.abfDisplay + nextYearDc.abfDisplay;
  const desiredAbf = thisYearDc.abfFunding + nextYearDc.abfFunding;
  const dcNeed = uncoveredDc;
  const gpuNeed = uncoveredGpuCapex * gpuFraction;
  const extraPrepayment = extraPrepaymentDisplay * gpuFraction;

  return {
    need: dcNeed + gpuNeed,
    newDcCapex,
    newGpuCapex: newGpuCapex * gpuFraction,
    dcNeed,
    gpuNeed,
    thisYearDc: thisYearDc.funding,
    nextYearDc: nextYearDc.funding,
    thisYearDcDisplay,
    nextYearDcDisplay,
    thisYearDcGrossDisplay,
    nextYearDcGrossDisplay,
    alreadyPaidDisplay,
    newDcCapexDisplay,
    newGpuCapexDisplay: newGpuCapex,
    uncoveredDc,
    uncoveredDcDisplay,
    desiredAbf,
    desiredAbfDisplay,
    extraPrepayment,
    extraPrepaymentDisplay,
    dcSites: [...thisYearDc.rows, ...nextYearDc.rows],
    gpuSites,
    dcCapexUncoveredPercent,
    gpuCapexUncoveredPercent,
    remainingMonths,
    funding: {
      prepayment: prepayment * gpuFraction,
      gpuFinancing: gpuFinancing * gpuFraction,
      dcAbf: desiredAbf,
    },
    display: {
      prepayment,
      gpuFinancing,
      desiredAbf: desiredAbfDisplay,
      uncoveredDc: uncoveredDcDisplay,
      uncoveredGpu: uncoveredGpuCapex,
      extraPrepayment: extraPrepaymentDisplay,
      thisYearDc: thisYearDcGrossDisplay,
      nextYearDc: nextYearDcGrossDisplay,
      alreadyPaid: alreadyPaidDisplay,
      newGpuCapex,
      totalNew: newDcCapexDisplay + newGpuCapex,
    },
    totalNew: newDcCapexDisplay + newGpuCapex,
  };
};

export const getSettlementConvertibles = (pass1ByYear, notes = CONVERTIBLE_NOTES, lastYear = LAST_MODELED_YEAR) =>
  notes.map((note) => {
    const settlementYear = getSettlementYear(note, lastYear);
    const settlementPrice = pass1ByYear[settlementYear]?.sharePrice || 0;
    const { total: shares, breakdown } = getConvertibleShares(settlementPrice, [note]);
    return {
      note,
      settlementYear,
      settlementPrice,
      shares,
      premium: breakdown[0]?.premium || 0,
    };
  });

export const getPrincipalSettlements = (pass1ByYear, years = SCENARIO_YEARS) =>
  years
    .filter((year) => (pass1ByYear[year]?.principalRepaid || 0) > 0)
    .map((year) => {
      const row = pass1ByYear[year];
      return {
        year: String(year),
        principalDue: row.principalRepaid,
        cashInHand: row.startingCash + row.warrantCash,
        shortfall: row.principalShortfall,
        raised: row.principalRaise,
        settlementPrice: row.sharePrice,
        shares: row.principalShares,
      };
    });

const attachValuation = (input, fullyDilutedShares, sharePrice) => ({
  ...input.valuation,
  fullyDilutedShares,
  sharePrice,
});

const emptyRowCapex = {
  capexNeed: 0,
  capexNewDcCapex: 0,
  capexNewGpuCapex: 0,
  capexThisYearDc: 0,
  capexNextYearDc: 0,
  capexThisYearDcNet: 0,
  capexNextYearDcNet: 0,
  capexDcNeed: 0,
  capexGpuNeed: 0,
  capexRemainingMonths: MONTHS_PER_YEAR,
  capexDcSites: [],
  capexGpuSites: [],
  capexEligibleDcSites: [],
  capexFundedByPrepayment: 0,
  capexFundedByGpuFinancing: 0,
  capexFundedByDcAbf: 0,
  capexFundedByCash: 0,
  capexFundedByProfit: 0,
  capexFundedByDilution: 0,
  capexProfitAvailable: 0,
  capexProfitUsed: 0,
  capexFundedByAlreadyPaid: 0,
  capexActualRaise: null,
  capexTotalNew: 0,
  capexUnencumberedDc: 0,
  capexAbfAvailable: 0,
  capexAbfDesired: 0,
  capexAbfUsed: 0,
  capexAbfShortfall: 0,
  capexFundingAbfShortfall: 0,
  capexDcEncumbered: 0,
  capexExtraPrepayment: 0,
  capexExtraPrepaymentUsed: 0,
  capexFundingExtraUsed: 0,
};

const getLockedConvertibles = (convertibleMode, principalSettlements) => {
  const convertibleBreakdown = convertibleMode.convertibles || [];
  const convertiblePremiumShares = convertibleBreakdown.reduce((sum, entry) => sum + (entry.shares || 0), 0);
  const convertiblePrincipalShares = principalSettlements.reduce((sum, entry) => sum + (entry.shares || 0), 0);
  return { convertibleBreakdown, convertiblePremiumShares, convertiblePrincipalShares };
};

const runSchedule = (years, yearInputs, startingCash, convertibleMode, capexPercents = {}) => {
  const isSolve = convertibleMode.mode === 'solve';
  const notes = convertibleMode.notes || CONVERTIBLE_NOTES;
  const principalSettlements = convertibleMode.principalSettlements || [];
  const byYear = {};
  let carriedCash = startingCash;
  let priorCapexShares = 0;
  let priorPrincipalShares = 0;
  let priorNegShares = 0;
  let priorSharePrice = 0;
  let priorStartPrice = 0;
  let priorNetBase = null;
  let cumulativeWarrantShares = 0;
  let encumberedDc = 0;

  years.forEach((year, index) => {
    const input = yearInputs[year] || { marketCap: 0, netProfit: 0, valuation: {} };
    const { baseShares, ceoShares, forwardShares } = getBaseShares(year);
    const netBase = baseShares + ceoShares - forwardShares;
    const baseShareIncrease = priorNetBase === null ? 0 : netBase - priorNetBase;
    priorNetBase = netBase;

    if (String(year) < DILUTION_START_YEAR) {
      let convertibleBreakdown;
      let convertiblePremiumShares;
      let convertiblePrincipalShares = 0;
      let fullyDilutedShares;
      let sharePrice;
      if (isSolve) {
        const solved = solveSharePrice(input.marketCap, netBase, notes);
        sharePrice = solved.sharePrice;
        convertiblePremiumShares = solved.convertibleShares;
        convertibleBreakdown = getConvertibleShares(sharePrice, notes).breakdown;
        fullyDilutedShares = solved.fullyDilutedShares;
      } else {
        ({ convertibleBreakdown, convertiblePremiumShares, convertiblePrincipalShares } = getLockedConvertibles(
          convertibleMode,
          principalSettlements,
        ));
        fullyDilutedShares = netBase + convertiblePremiumShares + convertiblePrincipalShares;
        sharePrice = fullyDilutedShares > 0 ? input.marketCap / fullyDilutedShares : 0;
      }
      byYear[year] = {
        year,
        startingCash: 0,
        warrantCash: 0,
        warrantShares: 0,
        cumulativeWarrantShares: 0,
        principalRepaid: 0,
        availableCash: 0,
        principalShortfall: 0,
        principalRaise: 0,
        principalShares: 0,
        ...emptyRowCapex,
        dcCapexUncoveredPercent: capexPercents.dcCapexUncoveredPercent ?? DEFAULT_DC_CAPEX_UNCOVERED_PERCENT,
        gpuCapexUncoveredPercent: capexPercents.gpuCapexUncoveredPercent ?? DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT,
        capexGap: 0,
        preDilutionPrice: sharePrice,
        actualDilutionPrice: 0,
        capexPrice: 0,
        capexShares: 0,
        cumulativeCapexShares: 0,
        endingCash: 0,
        priorSharePrice: 0,
        startPrice: 0,
        dilutionPrice: 0,
        negativeCashPrice: 0,
        negativeCashSharesIssued: 0,
        negativeCashSharesCounted: 0,
        convertibleShares: convertiblePremiumShares + convertiblePrincipalShares,
        convertiblePremiumShares,
        convertiblePrincipalShares,
        convertibleBreakdown,
        baseShares,
        ceoShares,
        forwardShares,
        netBase,
        baseShareIncrease,
        fullyDilutedShares,
        sharePrice,
        netProfit: input.netProfit || 0,
        marketCap: input.marketCap || 0,
        uncountedNegativeCashRaise: 0,
        valuation: attachValuation(input, fullyDilutedShares, sharePrice),
      };
      priorSharePrice = sharePrice;
      priorStartPrice = getActualDilutionPrice(year) || sharePrice;
      return;
    }

    const warrant = getWarrantForYear(year);
    cumulativeWarrantShares += warrant.shares;
    const startingBalance = String(year) === DILUTION_START_YEAR ? startingCash : carriedCash;
    const otherShares = netBase + cumulativeWarrantShares + priorCapexShares + priorNegShares
      + (isSolve ? priorPrincipalShares : 0);
    const principalRepaid = getPrincipalRepaid(year, notes);
    const cashBeforePrincipal = startingBalance + warrant.cash;
    const principalShortfall = Math.max(0, principalRepaid - Math.max(cashBeforePrincipal, 0));
    const settlement = principalSettlements.find((entry) => entry.year === String(year));
    const principalRaise = isSolve
      ? (input.marketCap - principalShortfall > 0 ? principalShortfall : 0)
      : (settlement?.shares > 0 ? settlement.raised : 0);
    const availableCash = cashBeforePrincipal - principalRepaid + principalRaise;
    const capex = getCapexNeed(year, years, yearInputs, capexPercents);
    const priorYear = years[index - 1];
    const eligible = getEligibleDcAssets(
      yearInputs[year]?.siteDcCosts || [],
      yearInputs[priorYear]?.siteDcCosts || [],
    );
    const unencumberedDc = eligible.eligible - encumberedDc;
    const abfAllowed = String(year) >= DC_ABF_START_YEAR;
    const abfAvailable = abfAllowed
      ? DC_ABF_ADVANCE_PERCENT / 100 * Math.max(unencumberedDc, 0)
      : 0;
    const abfDesired = capex.desiredAbf;
    const abfUsed = Math.min(abfDesired, abfAvailable);
    const abfShortfall = Math.max(0, abfDesired - abfUsed);
    const dcEncumberedThisYear = DC_ABF_ADVANCE_PERCENT > 0 ? abfUsed / (DC_ABF_ADVANCE_PERCENT / 100) : 0;
    encumberedDc += dcEncumberedThisYear;

    const displayAbfDesired = capex.desiredAbfDisplay;
    const displayAbfUsed = abfAllowed
      ? Math.min(displayAbfDesired, DC_ABF_ADVANCE_PERCENT / 100 * Math.max(unencumberedDc, 0))
      : 0;
    const displayAbfShortfall = Math.max(0, displayAbfDesired - displayAbfUsed);

    const fundingNeedBeforeExtra = capex.uncoveredDc + abfShortfall + capex.gpuNeed;
    const extraUsed = Math.min(capex.extraPrepayment, fundingNeedBeforeExtra);
    const capexNeed = fundingNeedBeforeExtra - extraUsed;
    const cashForCapex = Math.max(availableCash, 0);
    const capexProfitAvailable = CAPEX_PROFIT_PERCENT / 100 * Math.max(input.netProfit || 0, 0);
    const capexProfitUsed = Math.min(capexProfitAvailable, Math.max(0, capexNeed - cashForCapex));
    const capexGap = Math.max(0, capexNeed - cashForCapex - capexProfitUsed);

    const displayNeedBeforeExtra = capex.display.uncoveredDc + displayAbfShortfall + capex.display.uncoveredGpu;
    const displayExtraUsed = Math.min(capex.display.extraPrepayment, displayNeedBeforeExtra);
    const displayNeed = displayNeedBeforeExtra - displayExtraUsed;
    const actualRaise = getActualDilutionRaise(year, notes);
    const displayNeedAfterRaise = actualRaise ? Math.max(0, displayNeed - actualRaise.total) : displayNeed;
    const capexFundedByCash = Math.min(displayNeedAfterRaise, cashForCapex);
    const capexFundedByProfit = Math.min(capexProfitAvailable, displayNeedAfterRaise - capexFundedByCash);
    const capexFundedByDilution = actualRaise
      ? actualRaise.total
      : displayNeed - capexFundedByCash - capexFundedByProfit;
    const actualDilutionPrice = getActualDilutionPrice(year);

    const startPrice = priorStartPrice;
    let convertibleShares = 0;
    let convertiblePremiumShares = 0;
    let convertiblePrincipalShares = 0;
    let convertibleBreakdown = [];
    let preDilutionPrice = 0;
    let capexPrice = 0;
    let capexShares = 0;
    let principalShares = 0;
    let sharePrice = 0;
    let fullyDilutedShares = otherShares;

    if (isSolve) {
      const equityValue = input.marketCap - principalRaise;
      const solvedPre = solveSharePrice(equityValue, otherShares, notes);
      preDilutionPrice = solvedPre.sharePrice;
      if (actualDilutionPrice) {
        capexPrice = actualDilutionPrice;
        if (capexPrice > 0) capexShares = capexGap / capexPrice;
      } else {
        const solved = solveCapexDilution({
          startPrice,
          capexGap,
          upperPrice: preDilutionPrice,
          priceAfter: (shares) => solveSharePrice(equityValue, otherShares + shares, notes).sharePrice,
        });
        capexPrice = solved.capexPrice;
        capexShares = solved.capexShares;
      }
      const solvedFinal = solveSharePrice(equityValue, otherShares + capexShares, notes);
      sharePrice = solvedFinal.sharePrice;
      principalShares = sharePrice > 0 ? principalRaise / sharePrice : 0;
      convertiblePremiumShares = solvedFinal.convertibleShares;
      convertiblePrincipalShares = priorPrincipalShares + principalShares;
      convertibleShares = convertiblePremiumShares;
      convertibleBreakdown = getConvertibleShares(sharePrice, notes).breakdown;
      fullyDilutedShares = otherShares + capexShares + convertibleShares + principalShares;
    } else {
      ({ convertibleBreakdown, convertiblePremiumShares, convertiblePrincipalShares } = getLockedConvertibles(
        convertibleMode,
        principalSettlements,
      ));
      convertibleShares = convertiblePremiumShares + convertiblePrincipalShares;
      principalShares = settlement?.shares || 0;
      const sharesWithConverts = otherShares + convertibleShares;
      preDilutionPrice = sharesWithConverts > 0 ? input.marketCap / sharesWithConverts : 0;
      if (actualDilutionPrice) {
        capexPrice = actualDilutionPrice;
        if (capexPrice > 0) capexShares = capexGap / capexPrice;
      } else {
        const solved = solveCapexDilution({
          startPrice,
          capexGap,
          upperPrice: preDilutionPrice,
          priceAfter: (shares) => {
            const total = sharesWithConverts + shares;
            return total > 0 ? input.marketCap / total : 0;
          },
        });
        capexPrice = solved.capexPrice;
        capexShares = solved.capexShares;
      }
      fullyDilutedShares = sharesWithConverts + capexShares;
      sharePrice = fullyDilutedShares > 0 ? input.marketCap / fullyDilutedShares : 0;
    }

    const capexProceeds = capexPrice > 0 ? capexGap : 0;
    const endingCash = availableCash + capexProceeds - capexNeed + (input.netProfit || 0);
    const dilutionPrice = actualDilutionPrice || getAverageDilutionPrice(startPrice, sharePrice);

    let negativeCashSharesIssued = 0;
    let negativeCashPrice = 0;
    let nextCarriedCash = endingCash;
    let uncountedNegativeCashRaise = 0;
    const isLastYear = index === years.length - 1;

    if (endingCash < 0) {
      negativeCashPrice = dilutionPrice;
      if (isLastYear) {
        uncountedNegativeCashRaise = -endingCash;
      } else {
        negativeCashSharesIssued = (-endingCash) / negativeCashPrice;
        nextCarriedCash = 0;
      }
    }

    byYear[year] = {
      year,
      startingCash: startingBalance,
      warrantCash: warrant.cash,
      warrantShares: warrant.shares,
      cumulativeWarrantShares,
      principalRepaid,
      availableCash,
      principalShortfall,
      principalRaise,
      principalShares,
      capexNeed,
      capexNewDcCapex: capex.newDcCapexDisplay,
      capexNewGpuCapex: capex.display.newGpuCapex,
      capexThisYearDc: capex.thisYearDcGrossDisplay,
      capexNextYearDc: capex.nextYearDcGrossDisplay,
      capexThisYearDcNet: capex.thisYearDcDisplay,
      capexNextYearDcNet: capex.nextYearDcDisplay,
      capexDcNeed: capex.dcNeed,
      capexGpuNeed: capex.gpuNeed,
      capexRemainingMonths: capex.remainingMonths,
      capexDcSites: capex.dcSites,
      capexGpuSites: capex.gpuSites,
      capexEligibleDcSites: eligible.sites,
      capexFundedByPrepayment: capex.display.prepayment + displayExtraUsed,
      capexFundedByGpuFinancing: actualRaise?.gpuFinancing ?? capex.display.gpuFinancing,
      capexFundedByDcAbf: displayAbfUsed,
      capexFundedByCash,
      capexFundedByProfit,
      capexFundedByDilution,
      capexProfitAvailable,
      capexProfitUsed,
      capexFundedByAlreadyPaid: capex.alreadyPaidDisplay,
      capexActualRaise: actualRaise,
      capexTotalNew: capex.display.totalNew,
      capexUnencumberedDc: unencumberedDc,
      capexAbfAvailable: abfAvailable,
      capexAbfDesired: displayAbfDesired,
      capexAbfUsed: displayAbfUsed,
      capexAbfShortfall: displayAbfShortfall,
      capexFundingAbfShortfall: abfShortfall,
      capexDcEncumbered: dcEncumberedThisYear,
      capexExtraPrepayment: capex.display.extraPrepayment,
      capexExtraPrepaymentUsed: displayExtraUsed,
      capexFundingExtraUsed: extraUsed,
      dcCapexUncoveredPercent: capex.dcCapexUncoveredPercent,
      gpuCapexUncoveredPercent: capex.gpuCapexUncoveredPercent,
      capexGap,
      preDilutionPrice,
      actualDilutionPrice,
      capexPrice,
      capexShares,
      cumulativeCapexShares: priorCapexShares + capexShares,
      endingCash,
      priorSharePrice,
      startPrice,
      dilutionPrice,
      negativeCashPrice,
      negativeCashSharesIssued,
      negativeCashSharesCounted: priorNegShares,
      convertibleShares,
      convertiblePremiumShares,
      convertiblePrincipalShares,
      convertibleBreakdown,
      baseShares,
      ceoShares,
      forwardShares,
      netBase,
      baseShareIncrease,
      fullyDilutedShares,
      sharePrice,
      netProfit: input.netProfit || 0,
      marketCap: input.marketCap || 0,
      uncountedNegativeCashRaise,
      valuation: attachValuation(input, fullyDilutedShares, sharePrice),
    };

    carriedCash = nextCarriedCash;
    priorCapexShares += capexShares;
    priorPrincipalShares += principalShares;
    priorNegShares += negativeCashSharesIssued;
    priorSharePrice = sharePrice;
    priorStartPrice = actualDilutionPrice || sharePrice;
  });

  return byYear;
};

export const calculateDilutionSchedule = ({
  years = SCENARIO_YEARS,
  yearInputs,
  startingCash = DEFAULT_STARTING_CASH,
  notes = CONVERTIBLE_NOTES,
  dcCapexUncoveredPercent = DEFAULT_DC_CAPEX_UNCOVERED_PERCENT,
  gpuCapexUncoveredPercent = DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT,
} = {}) => {
  const capexPercents = { dcCapexUncoveredPercent, gpuCapexUncoveredPercent };
  const pass1ByYear = runSchedule(years, yearInputs, startingCash, { mode: 'solve', notes }, capexPercents);
  const convertibles = getSettlementConvertibles(pass1ByYear, notes);
  const principalSettlements = getPrincipalSettlements(pass1ByYear, years);
  const byYear = runSchedule(
    years,
    yearInputs,
    startingCash,
    { mode: 'fixed', convertibles, principalSettlements, notes },
    capexPercents,
  );
  return { byYear, convertibles, principalSettlements, pass1ByYear };
};

const yearInputFromValuation = (valuation) => ({
  marketCap: valuation.marketCap,
  netProfit: valuation.totalNetProfitWithBtc,
  siteDcCosts: valuation.siteResults.map((result) => ({
    id: result.site.id,
    name: result.site.name,
    dcCost: result.dcCost || 0,
    gpuCost: result.gpuCost || 0,
    dcCapexUncoveredPercent: result.site.data?.dcCapexUncoveredPercent ?? null,
    gpuCapexUncoveredPercent: result.site.data?.gpuCapexUncoveredPercent ?? null,
    gpuPrepaymentFunded: result.gpuPrepaymentFunded || 0,
    gpuDebt: result.gpuDebt || 0,
    prepaymentExcess: result.prepaymentExcess || 0,
    operationalPercent: result.site.enabled ? (result.site.data?.operationalPercent ?? 100) : null,
    dcCapexPaidPercent: result.site.data?.dcCapexPaidPercent ?? 0,
  })),
  valuation,
});

export const calculateYearlyValuations = ({
  getSites,
  getParams,
  gpuPrices,
  gpuHourlyRates,
  corporateTaxRate,
  startingCash = DEFAULT_STARTING_CASH,
  dcCapexUncoveredPercent = DEFAULT_DC_CAPEX_UNCOVERED_PERCENT,
  gpuCapexUncoveredPercent = DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT,
} = {}) => {
  const yearInputs = {};
  SCENARIO_YEARS.forEach((year) => {
    const params = getParams?.(year) || DEFAULT_SCENARIO_PARAMS[year];
    const valuation = calculateValuation({
      sites: getSites?.(year) || buildScenarioSites(year),
      gpuPrices,
      gpuHourlyRates,
      btcRevenue: getBtcRevenue(year),
      mirantisRevenue: getMirantisRevenue(year),
      sgaExpense: params.sgaExpense,
      corporateTaxRate,
      taxLossShieldPercent: params.taxLossShieldPercent,
      peRatio: params.peRatio,
      shares: 0,
      dcCapexUncoveredPercent,
      gpuCapexUncoveredPercent,
    });
    yearInputs[year] = yearInputFromValuation(valuation);
  });

  return calculateDilutionSchedule({
    years: SCENARIO_YEARS,
    yearInputs,
    startingCash,
    dcCapexUncoveredPercent,
    gpuCapexUncoveredPercent,
  });
};

export const calculateDefaultYearlyValuations = (overrides = {}) =>
  calculateYearlyValuations({
    getSites: (year) => buildScenarioSites(year),
    getParams: (year) => DEFAULT_SCENARIO_PARAMS[year],
    gpuPrices: DEFAULT_GPU_PRICES,
    gpuHourlyRates: DEFAULT_GPU_HOURLY_RATES,
    corporateTaxRate: DEFAULT_VALUATION_INPUTS.corporateTaxRate,
    startingCash: DEFAULT_STARTING_CASH,
    ...overrides,
  });
