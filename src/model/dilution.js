import {
  ACTUAL_DILUTION_PRICES,
  CONVERTIBLE_NOTES,
  DEFAULT_DC_CAPEX_UNCOVERED_PERCENT,
  DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT,
  DEFAULT_STARTING_CASH,
  DILUTION_START_YEAR,
  LAST_MODELED_YEAR,
  NEGATIVE_CASH_PRICE_FLOOR,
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

export const getNegativeCashPrice = (priorPrice, price) => (
  Math.max(priorPrice, NEGATIVE_CASH_PRICE_FLOOR) + Math.max(price, NEGATIVE_CASH_PRICE_FLOOR)
) / 2;

export const getActualDilutionPrice = (year) => ACTUAL_DILUTION_PRICES[String(year)] || 0;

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

const emptyCapexNeed = (percents) => ({
  need: 0,
  newDcCapex: 0,
  newGpuCapex: 0,
  dcNeed: 0,
  gpuNeed: 0,
  sites: [],
  dcCapexUncoveredPercent: percents.dcCapexUncoveredPercent,
  gpuCapexUncoveredPercent: percents.gpuCapexUncoveredPercent,
  remainingMonths: percents.remainingMonths,
});

export const getCapexNeed = (year, years, yearInputs, percents = {}) => {
  const dcCapexUncoveredPercent = percents.dcCapexUncoveredPercent ?? DEFAULT_DC_CAPEX_UNCOVERED_PERCENT;
  const gpuCapexUncoveredPercent = percents.gpuCapexUncoveredPercent ?? DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT;
  const remainingMonths = String(year) === DILUTION_START_YEAR ? START_YEAR_REMAINING_MONTHS : MONTHS_PER_YEAR;
  const resolved = { dcCapexUncoveredPercent, gpuCapexUncoveredPercent, remainingMonths };

  const idx = years.indexOf(String(year));
  const next = years[idx + 1];
  if (!next) return emptyCapexNeed(resolved);

  const thisById = Object.fromEntries(
    (yearInputs[year]?.siteDcCosts || []).map((site) => [site.id, {
      dcCost: site.dcCost || 0,
      gpuCost: site.gpuCost || 0,
    }])
  );
  const sites = [];
  let newDcCapex = 0;
  let newGpuCapex = 0;
  (yearInputs[next]?.siteDcCosts || []).forEach((site) => {
    const prior = thisById[site.id] || { dcCost: 0, gpuCost: 0 };
    const newDc = Math.max(0, (site.dcCost || 0) - prior.dcCost);
    const newGpu = Math.max(0, (site.gpuCost || 0) - prior.gpuCost);
    if (newDc > 0 || newGpu > 0) {
      sites.push({ id: site.id, name: site.name, newDcCapex: newDc, newGpuCapex: newGpu });
      newDcCapex += newDc;
      newGpuCapex += newGpu;
    }
  });

  const yearFraction = remainingMonths / MONTHS_PER_YEAR;
  const dcNeed = newDcCapex * dcCapexUncoveredPercent / 100 * yearFraction;
  const gpuNeed = newGpuCapex * gpuCapexUncoveredPercent / 100 * yearFraction;
  return {
    need: dcNeed + gpuNeed,
    newDcCapex,
    newGpuCapex,
    dcNeed,
    gpuNeed,
    sites,
    dcCapexUncoveredPercent,
    gpuCapexUncoveredPercent,
    remainingMonths,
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
  capexDcNeed: 0,
  capexGpuNeed: 0,
  capexRemainingMonths: MONTHS_PER_YEAR,
  capexNeedSites: [],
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
  let priorNetBase = null;
  let cumulativeWarrantShares = 0;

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
    const capexNeed = capex.need;
    const capexNeedSites = capex.sites;
    const capexGap = Math.max(0, capexNeed - Math.max(availableCash, 0));
    const actualDilutionPrice = getActualDilutionPrice(year);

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
      capexPrice = actualDilutionPrice || preDilutionPrice;
      if (capexPrice > 0) capexShares = capexGap / capexPrice;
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
      capexPrice = actualDilutionPrice || preDilutionPrice;
      if (capexPrice > 0) capexShares = capexGap / capexPrice;
      fullyDilutedShares = sharesWithConverts + capexShares;
      sharePrice = fullyDilutedShares > 0 ? input.marketCap / fullyDilutedShares : 0;
    }

    const capexProceeds = capexPrice > 0 ? capexGap : 0;
    const endingCash = availableCash + capexProceeds - capexNeed + (input.netProfit || 0);
    const dilutionPrice = actualDilutionPrice || getNegativeCashPrice(priorSharePrice, sharePrice);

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
      capexNewDcCapex: capex.newDcCapex,
      capexNewGpuCapex: capex.newGpuCapex,
      capexDcNeed: capex.dcNeed,
      capexGpuNeed: capex.gpuNeed,
      capexRemainingMonths: capex.remainingMonths,
      capexNeedSites,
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
