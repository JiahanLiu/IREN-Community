import { describe, expect, it } from 'vitest';
import {
  ACTUAL_DILUTION_PRICES,
  CONVERTIBLE_NOTES,
  LAST_MODELED_YEAR,
  NVIDIA_WARRANTS,
} from '../constants/dilution';
import { BASE_2025_SHARES, SCENARIO_YEARS } from '../constants/scenarios';
import {
  calculateDilutionSchedule,
  getAverageDilutionPrice,
  getCapexNeed,
  getActualDilutionRaise,
  getConvertibleShares,
  getDcCapexShares,
  getEligibleDcAssets,
  getNotePremium,
  getPrincipalRepaid,
  getSettlementConvertibles,
  getWarrantForYear,
  solveCapexDilution,
  solveSharePrice,
} from '../model/dilution';

const coveredNote = {
  id: 'covered',
  conversionShares: 10,
  conversionPrice: 100,
  cappedCallShares: 10,
  cap: 150,
  principal: 0,
  maturityYear: 2030,
};

const extraNote = {
  id: 'extra',
  conversionShares: 20,
  conversionPrice: 100,
  cappedCallShares: 10,
  cap: 150,
  principal: 0,
  maturityYear: 2030,
};

const years = SCENARIO_YEARS;

const yearInputsFrom = (map) => {
  const yearInputs = {};
  years.forEach((year) => {
    const value = map[year] || {};
    yearInputs[year] = {
      marketCap: value.marketCap || 0,
      netProfit: value.netProfit || 0,
      siteDcCosts: value.siteDcCosts || [],
      valuation: {
        marketCap: value.marketCap || 0,
        totalNetProfitWithBtc: value.netProfit || 0,
        totalAnnualRevenue: 0,
        totalEarnings: 0,
        totalActiveMW: 0,
        siteResults: [],
      },
    };
  });
  return yearInputs;
};

describe('convertible share formula', () => {
  it('adds no conversion shares below the strike, even with principal outstanding', () => {
    expect(getNotePremium(coveredNote, 90)).toBe(0);
    expect(getConvertibleShares(90, [coveredNote]).total).toBe(0);
    const withPrincipal = { ...coveredNote, principal: 180 };
    expect(getConvertibleShares(90, [withPrincipal]).total).toBe(0);
  });

  it('is zero between strike and cap when capped calls cover the note', () => {
    expect(getNotePremium(coveredNote, 120)).toBe(0);
    expect(getConvertibleShares(120, [coveredNote]).total).toBe(0);
  });

  it('adds (N − M)(P − K) / P between strike and cap when N > M', () => {
    expect(getConvertibleShares(120, [extraNote]).total).toBeCloseTo(10 * 20 / 120, 10);
  });

  it('adds N(P − C) / P above the cap when N = M', () => {
    expect(getConvertibleShares(200, [coveredNote]).total).toBeCloseTo(10 * 50 / 200, 10);
  });

  it('adds (N(P − K) − M(C − K)) / P above the cap when N > M', () => {
    expect(getConvertibleShares(200, [extraNote]).total).toBeCloseTo((20 * 100 - 10 * 50) / 200, 10);
  });

  it('floors 2029 notes at 0 while capped calls cover more shares than the note, below the cap', () => {
    const notes2029 = CONVERTIBLE_NOTES.filter((note) => note.maturityYear === 2029);
    expect(notes2029[0].cappedCallShares).toBeGreaterThan(notes2029[0].conversionShares);
    expect(getConvertibleShares(20, notes2029).total).toBe(0);
  });
});

describe('solveSharePrice', () => {
  it('satisfies P × fully diluted shares = market cap', () => {
    const marketCap = 25000;
    const otherShares = 100;
    const solved = solveSharePrice(marketCap, otherShares, [extraNote]);
    expect(solved.sharePrice * solved.fullyDilutedShares).toBeCloseTo(marketCap, 6);
    expect(solved.convertibleShares).toBeGreaterThan(0);
    expect(solved.sharePrice).toBeLessThan(marketCap / otherShares);
  });

  it('adds no convertible shares when market cap is negative', () => {
    const solved = solveSharePrice(-1000, 100, [extraNote]);
    expect(solved.sharePrice).toBeCloseTo(-10);
    expect(solved.convertibleShares).toBe(0);
    expect(solved.fullyDilutedShares).toBe(100);
  });
});

describe('solveCapexDilution', () => {
  it('satisfies capexPrice = avg(start, sharePrice) and capexPrice × capexShares = capexGap', () => {
    const startPrice = 40;
    const capexGap = 1000;
    const otherShares = 100;
    const marketCap = 10000;
    const solved = solveCapexDilution({
      startPrice,
      capexGap,
      upperPrice: marketCap / otherShares,
      priceAfter: (shares) => marketCap / (otherShares + shares),
    });
    const expectedPrice = 20 + Math.sqrt(400 + 4000);
    expect(solved.sharePrice).toBeCloseTo(expectedPrice);
    expect(solved.capexPrice).toBeCloseTo(getAverageDilutionPrice(startPrice, solved.sharePrice));
    expect(solved.capexPrice * solved.capexShares).toBeCloseTo(capexGap);
    expect(marketCap / (otherShares + solved.capexShares)).toBeCloseTo(solved.sharePrice);
  });

  it('issues no capex shares when the gap is 0 or the pre-dilution price is not positive', () => {
    const priceAfter = (shares) => 50 - shares;
    expect(solveCapexDilution({
      startPrice: 40,
      capexGap: 0,
      upperPrice: 50,
      priceAfter,
    })).toEqual({ sharePrice: 50, capexPrice: 0, capexShares: 0 });
    expect(solveCapexDilution({
      startPrice: 40,
      capexGap: 1000,
      upperPrice: -10,
      priceAfter,
    }).capexShares).toBe(0);
  });
});

describe('warrants and principal', () => {
  it('exercises Nvidia warrants evenly from 2027 to 2030', () => {
    expect(getWarrantForYear('2026')).toEqual({ shares: 0, cash: 0 });
    NVIDIA_WARRANTS.years.forEach((year) => {
      expect(getWarrantForYear(year)).toEqual({ shares: 7.5, cash: 525 });
    });
  });

  it('repays principal in the settlement year, with notes maturing after 2030 settling in CY2030', () => {
    expect(getPrincipalRepaid('2028')).toBe(0);
    expect(getPrincipalRepaid('2029')).toBeCloseTo(233.389);
    expect(getPrincipalRepaid('2030')).toBeCloseTo(212.310 + 1000 + 1150 + 1150 + 3000);
    expect(getPrincipalRepaid('2031')).toBe(0);
  });
});

describe('DC capex shares', () => {
  it('covers the year-before 30% first, then the online-year 70%', () => {
    expect(getDcCapexShares(0)).toEqual({ yearBeforePercent: 30, onlinePercent: 70 });
    expect(getDcCapexShares(12.5)).toEqual({ yearBeforePercent: 17.5, onlinePercent: 70 });
    expect(getDcCapexShares(25)).toEqual({ yearBeforePercent: 5, onlinePercent: 70 });
    expect(getDcCapexShares(100)).toEqual({ yearBeforePercent: 0, onlinePercent: 0 });
    expect(getDcCapexShares(80)).toEqual({ yearBeforePercent: 0, onlinePercent: 20 });
  });
});

describe('eligible DC assets', () => {
  it('counts a 50%+ site in the same year and a site under 50% the next year', () => {
    const sameYear = getEligibleDcAssets(
      [
        { id: 'a', name: 'A', dcCost: 100, operationalPercent: 50 },
        { id: 'b', name: 'B', dcCost: 200, operationalPercent: 49 },
      ],
      [
        { id: 'a', name: 'A', dcCost: 40, operationalPercent: 10 },
        { id: 'b', name: 'B', dcCost: 80, operationalPercent: 10 },
      ],
    );
    expect(sameYear.eligible).toBeCloseTo(180);
    expect(sameYear.sites.map((site) => site.id)).toEqual(['a', 'b']);
    expect(sameYear.sites.find((site) => site.id === 'a').reason).toBe('sameYear');
    expect(sameYear.sites.find((site) => site.id === 'b').reason).toBe('priorYear');
    expect(sameYear.sites.find((site) => site.id === 'a').dcCost).toBe(100);
    expect(sameYear.sites.find((site) => site.id === 'b').dcCost).toBe(80);
  });

  it('counts already-paid DC as unencumbered once eligible', () => {
    const { eligible } = getEligibleDcAssets(
      [{ id: 'a', name: 'A', dcCost: 100, operationalPercent: 80, dcCapexPaidPercent: 100 }],
      [],
    );
    expect(eligible).toBeCloseTo(100);
  });
});

describe('capex need', () => {
  const inputs = yearInputsFrom({
    '2026': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0 }] },
    '2027': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100 }] },
    '2028': {
      siteDcCosts: [
        { id: 'a', name: 'A', dcCost: 100 },
        { id: 'b', name: 'B', dcCost: 500 },
      ],
    },
  });

  it('pays 70% of this year’s new DC and 30% of next year’s', () => {
    const result = getCapexNeed('2027', years, inputs);
    expect(result.thisYearDcDisplay).toBeCloseTo(70);
    expect(result.nextYearDcDisplay).toBeCloseTo(150);
    expect(result.newDcCapexDisplay).toBeCloseTo(220);
    expect(result.newGpuCapexDisplay).toBe(0);
    expect(result.uncoveredDc).toBeCloseTo(66);
    expect(result.desiredAbf).toBeCloseTo(154);
    expect(result.dcSites.map((site) => site.id)).toEqual(['a', 'b']);
    expect(result.gpuSites).toEqual([]);
  });

  it('adds this year’s uncovered GPU capex to the need', () => {
    const gpuInputs = yearInputsFrom({
      '2027': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, gpuCost: 0 }] },
      '2028': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, gpuCost: 1000 }] },
      '2029': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, gpuCost: 1000 }] },
    });
    const result = getCapexNeed('2028', years, gpuInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });
    expect(result.nextYearDcDisplay).toBeCloseTo(30);
    expect(result.newGpuCapexDisplay).toBeCloseTo(1000);
    expect(result.dcNeed).toBeCloseTo(6);
    expect(result.gpuNeed).toBeCloseTo(100);
    expect(result.need).toBeCloseTo(106);
  });

  it('uses a site GPU Capex % override instead of the model GPU Capex % for that site', () => {
    const gpuInputs = yearInputsFrom({
      '2027': {
        siteDcCosts: [
          { id: 'a', name: 'A', dcCost: 0, gpuCost: 0 },
          { id: 'b', name: 'B', dcCost: 0, gpuCost: 0, gpuCapexUncoveredPercent: 50 },
          { id: 'c', name: 'C', dcCost: 0, gpuCost: 0, gpuCapexUncoveredPercent: 0 },
        ],
      },
      '2028': {
        siteDcCosts: [
          { id: 'a', name: 'A', dcCost: 0, gpuCost: 1000, gpuCapexUncoveredPercent: null },
          { id: 'b', name: 'B', dcCost: 0, gpuCost: 200, gpuCapexUncoveredPercent: 50 },
          { id: 'c', name: 'C', dcCost: 0, gpuCost: 400, gpuCapexUncoveredPercent: 0 },
        ],
      },
    });
    const result = getCapexNeed('2028', years, gpuInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });
    expect(result.newGpuCapex).toBeCloseTo(1600);
    expect(result.gpuNeed).toBeCloseTo(1000 * 0.1 + 200 * 0.5 + 400 * 0);
    expect(result.gpuSites.map((site) => site.gpuCapexOverridePercent)).toEqual([null, 50, 0]);
  });

  it('uses a site DC Capex % override instead of the model DC Capex % for that site', () => {
    const dcInputs = yearInputsFrom({
      '2027': {
        siteDcCosts: [
          { id: 'a', name: 'A', dcCost: 0 },
          { id: 'b', name: 'B', dcCost: 0, dcCapexUncoveredPercent: 50 },
        ],
      },
      '2028': {
        siteDcCosts: [
          { id: 'a', name: 'A', dcCost: 100, dcCapexUncoveredPercent: null },
          { id: 'b', name: 'B', dcCost: 200, dcCapexUncoveredPercent: 50 },
        ],
      },
    });
    const result = getCapexNeed('2027', years, dcInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 0,
    });
    expect(result.nextYearDcDisplay).toBeCloseTo(90);
    expect(result.dcNeed).toBeCloseTo(30 * 0.2 + 60 * 0.5);
    expect(result.dcSites.map((site) => site.dcCapexOverridePercent)).toEqual([null, 50]);
  });

  it('funds the full year-before share of next year’s DC and 1/12 of this year’s GPU in CY2026', () => {
    const gpuInputs = yearInputsFrom({
      '2025': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, gpuCost: 0 }] },
      '2026': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, gpuCost: 1200 }] },
      '2027': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, gpuCost: 1200 }] },
    });
    const result = getCapexNeed('2026', years, gpuInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });
    expect(result.remainingMonths).toBe(1);
    expect(result.nextYearDcDisplay).toBeCloseTo(30);
    expect(result.nextYearDc).toBeCloseTo(30);
    expect(result.thisYearDc).toBe(0);
    expect(result.dcNeed).toBeCloseTo(30 * 0.2);
    expect(result.newGpuCapexDisplay).toBeCloseTo(1200);
    expect(result.gpuNeed).toBeCloseTo(1200 * 0.1 / 12);
    expect(result.need).toBeCloseTo(30 * 0.2 + 1200 * 0.1 / 12);
  });

  it('takes already-paid DC from the year-before share first', () => {
    const paidInputs = yearInputsFrom({
      '2026': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, dcCapexPaidPercent: 25 }] },
      '2027': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, dcCapexPaidPercent: 25 }] },
      '2028': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, dcCapexPaidPercent: 25 }] },
    });
    const before = getCapexNeed('2026', years, paidInputs);
    expect(before.nextYearDcDisplay).toBeCloseTo(5);
    expect(before.nextYearDcGrossDisplay).toBeCloseTo(30);
    expect(before.alreadyPaidDisplay).toBeCloseTo(25);
    const online = getCapexNeed('2027', years, paidInputs);
    expect(online.thisYearDcDisplay).toBeCloseTo(70);
    expect(online.thisYearDcGrossDisplay).toBeCloseTo(70);
    expect(online.nextYearDcDisplay).toBe(0);

    const fullyPaid = yearInputsFrom({
      '2026': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, dcCapexPaidPercent: 100 }] },
      '2027': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, dcCapexPaidPercent: 100 }] },
    });
    const paid2026 = getCapexNeed('2026', years, fullyPaid);
    expect(paid2026.nextYearDcDisplay).toBe(0);
    expect(paid2026.nextYearDcGrossDisplay).toBeCloseTo(30);
    expect(paid2026.alreadyPaidDisplay).toBeCloseTo(30);
    const paid2027 = getCapexNeed('2027', years, fullyPaid);
    expect(paid2027.thisYearDcDisplay).toBe(0);
    expect(paid2027.thisYearDcGrossDisplay).toBeCloseTo(70);
    expect(paid2027.alreadyPaidDisplay).toBeCloseTo(70);
  });

  it('returns funding categories and total new capex from prepayment, GPU debt, and DC covered share', () => {
    const fundingInputs = yearInputsFrom({
      '2027': {
        siteDcCosts: [{
          id: 'a',
          name: 'A',
          dcCost: 0,
          gpuCost: 0,
          gpuPrepaymentFunded: 0,
          gpuDebt: 0,
        }],
      },
      '2028': {
        siteDcCosts: [{
          id: 'a',
          name: 'A',
          dcCost: 100,
          gpuCost: 200,
          gpuPrepaymentFunded: 60,
          gpuDebt: 80,
          gpuCapexUncoveredPercent: 30,
          dcCapexUncoveredPercent: 40,
        }],
      },
      '2029': {
        siteDcCosts: [{
          id: 'a',
          name: 'A',
          dcCost: 300,
          gpuCost: 200,
          gpuPrepaymentFunded: 60,
          gpuDebt: 80,
          dcCapexUncoveredPercent: 40,
        }],
      },
    });
    const result = getCapexNeed('2028', years, fundingInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });
    expect(result.display.prepayment).toBeCloseTo(60);
    expect(result.display.gpuFinancing).toBeCloseTo(80);
    expect(result.thisYearDcDisplay).toBeCloseTo(70);
    expect(result.nextYearDcDisplay).toBeCloseTo(60);
    expect(result.desiredAbf).toBeCloseTo(70 * 0.6 + 60 * 0.6);
    expect(result.totalNew).toBeCloseTo(330);
    expect(result.need).toBeCloseTo(70 * 0.4 + 60 * 0.4 + 200 * 0.3);
  });

  it('applies the CY2026 1/12 fraction to every funding category and total new capex', () => {
    const gpuInputs = yearInputsFrom({
      '2025': {
        siteDcCosts: [{
          id: 'a',
          name: 'A',
          dcCost: 0,
          gpuCost: 0,
          gpuPrepaymentFunded: 0,
          gpuDebt: 0,
        }],
      },
      '2026': {
        siteDcCosts: [{
          id: 'a',
          name: 'A',
          dcCost: 0,
          gpuCost: 1200,
          gpuPrepaymentFunded: 600,
          gpuDebt: 480,
          gpuCapexUncoveredPercent: 10,
        }],
      },
      '2027': {
        siteDcCosts: [{
          id: 'a',
          name: 'A',
          dcCost: 100,
          gpuCost: 1200,
          gpuPrepaymentFunded: 600,
          gpuDebt: 480,
          dcCapexUncoveredPercent: 20,
        }],
      },
    });
    const result = getCapexNeed('2026', years, gpuInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });
    expect(result.funding.prepayment).toBeCloseTo(600 / 12);
    expect(result.funding.gpuFinancing).toBeCloseTo(480 / 12);
    expect(result.desiredAbf).toBeCloseTo(30 * 0.8);
    expect(result.display.prepayment).toBeCloseTo(600);
    expect(result.totalNew).toBeCloseTo(30 + 1200);
  });

  it('funds this year’s uncovered GPU capex in the last modeled year, with no next-year DC', () => {
    const gpuInputs = yearInputsFrom({
      '2029': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, gpuCost: 0 }] },
      '2030': { siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, gpuCost: 1000 }] },
    });
    const result = getCapexNeed(LAST_MODELED_YEAR, years, gpuInputs, {
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });
    expect(result.nextYearDcDisplay).toBe(0);
    expect(result.thisYearDcDisplay).toBe(0);
    expect(result.dcNeed).toBe(0);
    expect(result.newGpuCapexDisplay).toBeCloseTo(1000);
    expect(result.gpuNeed).toBeCloseTo(100);
    expect(result.need).toBeCloseTo(100);
  });
});

describe('dilution schedule', () => {
  it('funds capex from cash plus dilution equal to the need, with the five categories summing to total new', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': {
          marketCap: 5000,
          netProfit: 0,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 0,
            gpuCost: 0,
            gpuPrepaymentFunded: 0,
            gpuDebt: 0,
          }],
        },
        '2027': {
          marketCap: 8000,
          netProfit: 0,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 0,
            gpuCost: 100,
            gpuPrepaymentFunded: 20,
            gpuDebt: 50,
            gpuCapexUncoveredPercent: 30,
          }],
        },
        '2028': {
          marketCap: 8000,
          netProfit: 0,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 200,
            gpuCost: 100,
            gpuPrepaymentFunded: 20,
            gpuDebt: 50,
            dcCapexUncoveredPercent: 40,
          }],
        },
      }),
      startingCash: 40,
      notes: [],
      dcCapexUncoveredPercent: 20,
      gpuCapexUncoveredPercent: 10,
    });

    const row = byYear['2027'];
    expect(row.capexFundedByCash + row.capexFundedByDilution).toBeCloseTo(row.capexNeed);
    expect(
      row.capexFundedByPrepayment
      + row.capexFundedByGpuFinancing
      + row.capexFundedByDcAbf
      + row.capexFundedByCash
      + row.capexFundedByDilution
      + row.capexFundedByAlreadyPaid
    ).toBeCloseTo(row.capexTotalNew);
    expect(row.capexFundedByPrepayment).toBeCloseTo(20);
    expect(row.capexFundedByGpuFinancing).toBeCloseTo(50);
    expect(row.capexFundedByDcAbf).toBeCloseTo(0);
    expect(row.capexNeed).toBeCloseTo(90);
    expect(row.capexTotalNew).toBeCloseTo(160);
  });

  it('caps DC ABF at 70% of unencumbered DC and carries encumbrance forward', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': {
          marketCap: 5000,
          siteDcCosts: [{ id: 'a', name: 'A', dcCost: 100, operationalPercent: 80 }],
        },
        '2027': {
          marketCap: 8000,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 100,
            operationalPercent: 100,
          }, {
            id: 'b',
            name: 'B',
            dcCost: 0,
            operationalPercent: null,
          }],
        },
        '2028': {
          marketCap: 8000,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 100,
            operationalPercent: 100,
          }, {
            id: 'b',
            name: 'B',
            dcCost: 1000,
            operationalPercent: 20,
          }],
        },
      }),
      startingCash: 10000,
      notes: [],
      dcCapexUncoveredPercent: 30,
    });

    expect(byYear['2026'].capexFundedByDcAbf).toBe(0);
    expect(byYear['2026'].capexAbfAvailable).toBe(0);
    expect(byYear['2027'].capexUnencumberedDc).toBeCloseTo(100);
    expect(byYear['2027'].capexAbfAvailable).toBeCloseTo(70);
    expect(byYear['2027'].capexNextYearDc).toBeCloseTo(300);
    expect(byYear['2027'].capexAbfDesired).toBeCloseTo(210);
    expect(byYear['2027'].capexAbfUsed).toBeCloseTo(70);
    expect(byYear['2027'].capexAbfShortfall).toBeCloseTo(140);
    expect(byYear['2027'].capexDcEncumbered).toBeCloseTo(100);
    expect(byYear['2028'].capexUnencumberedDc).toBeCloseTo(0);
  });

  it('does not let GPU cost add DC ABF capacity', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': {
          marketCap: 5000,
          siteDcCosts: [{ id: 'a', name: 'A', dcCost: 10, gpuCost: 5000, operationalPercent: 100 }],
        },
        '2027': {
          marketCap: 8000,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 10,
            gpuCost: 5000,
            operationalPercent: 100,
          }, {
            id: 'b',
            name: 'B',
            dcCost: 1000,
            operationalPercent: 20,
          }],
        },
      }),
      startingCash: 10000,
      notes: [],
    });

    expect(byYear['2027'].capexUnencumberedDc).toBeCloseTo(10);
    expect(byYear['2027'].capexAbfAvailable).toBeCloseTo(7);
    expect(byYear['2027'].capexAbfUsed).toBeCloseTo(7);
  });

  it('uses extra prepayment after GPUs before cash', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': {
          marketCap: 5000,
          siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0, gpuCost: 0, prepaymentExcess: 0 }],
        },
        '2027': {
          marketCap: 8000,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 0,
            gpuCost: 100,
            gpuPrepaymentFunded: 100,
            gpuDebt: 0,
            prepaymentExcess: 40,
            gpuCapexUncoveredPercent: 0,
          }],
        },
        '2028': {
          marketCap: 8000,
          siteDcCosts: [{
            id: 'a',
            name: 'A',
            dcCost: 200,
            gpuCost: 100,
            gpuPrepaymentFunded: 100,
            gpuDebt: 0,
            prepaymentExcess: 40,
            dcCapexUncoveredPercent: 100,
          }],
        },
      }),
      startingCash: 5,
      notes: [],
    });

    const row = byYear['2027'];
    expect(row.capexNextYearDc).toBeCloseTo(60);
    expect(row.capexNeed).toBeCloseTo(20);
    expect(row.capexFundingExtraUsed).toBeCloseTo(40);
    expect(row.capexFundedByCash).toBeCloseTo(20);
    expect(row.capexFundedByDilution).toBe(0);
    expect(row.endingCash).toBeCloseTo(5 + 525 - 20);
  });

  it('carries leftover cash plus profit into the next year', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 5000, netProfit: 100 },
        '2027': { marketCap: 8000, netProfit: 50 },
      }),
      startingCash: 1000,
      notes: [],
    });

    expect(byYear['2026'].startingCash).toBe(1000);
    expect(byYear['2026'].endingCash).toBeCloseTo(1100);
    expect(byYear['2027'].startingCash).toBeCloseTo(1100);
    expect(byYear['2027'].endingCash).toBeCloseTo(1100 + 525 + 50);
  });

  const profitCapexInputs = (netProfit) => yearInputsFrom({
    '2025': { marketCap: BASE_2025_SHARES * 20 },
    '2026': { marketCap: 5000, netProfit: 0 },
    '2027': { marketCap: 8000, netProfit, siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0 }] },
    '2028': {
      marketCap: 8000,
      netProfit: 0,
      siteDcCosts: [{ id: 'a', name: 'A', dcCost: 3000, dcCapexUncoveredPercent: 100 }],
    },
  });

  it('pays capex with cash, then half of positive profit, before issuing shares', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: profitCapexInputs(400),
      startingCash: 0,
      notes: [],
    });

    const row = byYear['2027'];
    expect(row.availableCash).toBeCloseTo(525);
    expect(row.capexNeed).toBeCloseTo(900);
    expect(row.capexProfitAvailable).toBeCloseTo(200);
    expect(row.capexProfitUsed).toBeCloseTo(200);
    expect(row.capexGap).toBeCloseTo(900 - 525 - 200);
    expect(row.capexFundedByCash).toBeCloseTo(525);
    expect(row.capexFundedByProfit).toBeCloseTo(200);
    expect(row.capexFundedByDilution).toBeCloseTo(175);
    expect(row.endingCash).toBeCloseTo(200);
  });

  it('does not use a loss to pay capex', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: profitCapexInputs(-100),
      startingCash: 0,
      notes: [],
    });

    const row = byYear['2027'];
    expect(row.capexProfitAvailable).toBe(0);
    expect(row.capexFundedByProfit).toBe(0);
    expect(row.capexGap).toBeCloseTo(900 - 525);
    expect(row.endingCash).toBeCloseTo(-100);
  });

  it('deducts note principal in the maturity year', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 5000, netProfit: 0 },
        '2029': { marketCap: 20000, netProfit: 0 },
      }),
      startingCash: 5000,
      notes: CONVERTIBLE_NOTES,
    });

    expect(byYear['2029'].principalRepaid).toBeCloseTo(233.389);
    expect(byYear['2029'].availableCash).toBeCloseTo(
      byYear['2029'].startingCash + byYear['2029'].warrantCash - 233.389
    );
  });

  describe('principal shortfall below the strike', () => {
    const shortfallNote = {
      id: 'shortfall',
      conversionShares: 10,
      conversionPrice: 100,
      cappedCallShares: 10,
      cap: 150,
      principal: 3000,
      maturityYear: 2029,
    };
    const inputs = yearInputsFrom({
      '2025': { marketCap: BASE_2025_SHARES * 20 },
      '2026': { marketCap: 5000 },
      '2027': { marketCap: 5000 },
      '2028': { marketCap: 5000 },
      '2029': { marketCap: 2000 },
      '2030': { marketCap: 3000 },
    });

    it('uses cash first, then raises the rest with shares at the settlement price, counted from CY2026', () => {
      const { byYear, principalSettlements, pass1ByYear } = calculateDilutionSchedule({
        years,
        yearInputs: inputs,
        startingCash: 0,
        notes: [shortfallNote],
      });

      const cashInHand = 525 * 3;
      const shortfall = 3000 - cashInHand;
      const pass1 = pass1ByYear['2029'];
      expect(pass1.sharePrice).toBeLessThan(shortfallNote.conversionPrice);
      expect(pass1.convertibleShares).toBe(0);
      expect(pass1.principalShares).toBeCloseTo(shortfall / pass1.sharePrice);
      expect(pass1.sharePrice * pass1.fullyDilutedShares).toBeCloseTo(2000, 6);

      expect(principalSettlements).toHaveLength(1);
      const [settlement] = principalSettlements;
      expect(settlement.year).toBe('2029');
      expect(settlement.principalDue).toBe(3000);
      expect(settlement.cashInHand).toBeCloseTo(cashInHand);
      expect(settlement.shortfall).toBeCloseTo(shortfall);
      expect(settlement.raised).toBeCloseTo(shortfall);
      expect(settlement.settlementPrice).toBeCloseTo(pass1.sharePrice);
      expect(settlement.shares).toBeCloseTo(pass1.principalShares);

      years.forEach((year) => {
        expect(byYear[year].convertiblePrincipalShares).toBeCloseTo(settlement.shares);
        expect(byYear[year].convertibleShares).toBeCloseTo(settlement.shares);
      });
      expect(byYear['2025'].fullyDilutedShares).toBeCloseTo(BASE_2025_SHARES + settlement.shares);
      expect(byYear['2026'].fullyDilutedShares).toBeCloseTo(byYear['2026'].netBase + settlement.shares);

      const row = byYear['2029'];
      expect(row.principalRaise).toBeCloseTo(shortfall);
      expect(row.availableCash).toBeCloseTo(0);
      expect(row.endingCash).toBeCloseTo(0);
    });

    it('issues no shares when cash covers the principal', () => {
      const { byYear, principalSettlements } = calculateDilutionSchedule({
        years,
        yearInputs: inputs,
        startingCash: 5000,
        notes: [shortfallNote],
      });

      expect(principalSettlements[0].shortfall).toBe(0);
      expect(principalSettlements[0].shares).toBe(0);
      const row = byYear['2029'];
      expect(row.principalRaise).toBe(0);
      expect(row.convertibleShares).toBe(0);
      expect(row.availableCash).toBeCloseTo(5000 + 525 * 3 - 3000);
    });
  });

  it('leaves a capex gap unfunded when the pre-dilution price is not positive', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: -1000, netProfit: 0 },
        '2027': {
          marketCap: -1000,
          netProfit: 0,
          siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0 }],
        },
        '2028': {
          marketCap: 5000,
          netProfit: 0,
          siteDcCosts: [{ id: 'a', name: 'A', dcCost: 50000 }],
        },
      }),
      startingCash: 0,
      notes: [],
      dcCapexUncoveredPercent: 20,
    });

    expect(byYear['2027'].preDilutionPrice).toBeLessThan(0);
    expect(byYear['2027'].capexNeed).toBeCloseTo(15000);
    expect(byYear['2027'].capexGap).toBeCloseTo(15000 - 525);
    expect(byYear['2027'].capexShares).toBe(0);
    expect(byYear['2027'].endingCash).toBeCloseTo(525 - 15000);
  });

  it('prices a negative-cash raise at the two-year average with each price floored at $1, and counts it from the next year', () => {
    const warrantCash = 525;
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 4000, netProfit: 0 },
        '2027': { marketCap: -4000, netProfit: -(warrantCash + 200) },
        '2028': { marketCap: 10000, netProfit: 0 },
      }),
      startingCash: 0,
      notes: [],
    });

    expect(byYear['2026'].sharePrice).toBeGreaterThan(1);
    expect(byYear['2027'].sharePrice).toBeLessThan(0);
    const avgPrice = getAverageDilutionPrice(ACTUAL_DILUTION_PRICES['2026'], byYear['2027'].sharePrice);
    expect(byYear['2027'].endingCash).toBeCloseTo(-200);
    expect(byYear['2027'].priorSharePrice).toBeCloseTo(byYear['2026'].sharePrice);
    expect(byYear['2027'].startPrice).toBeCloseTo(ACTUAL_DILUTION_PRICES['2026']);
    expect(byYear['2027'].dilutionPrice).toBeCloseTo(avgPrice);
    expect(byYear['2027'].negativeCashPrice).toBeCloseTo(avgPrice);
    expect(byYear['2027'].negativeCashSharesIssued).toBeCloseTo(200 / avgPrice);
    expect(byYear['2028'].negativeCashSharesCounted).toBeCloseTo(byYear['2027'].negativeCashSharesIssued);
    expect(byYear['2028'].startingCash).toBe(0);
  });

  it('uses $1 for both prices in the negative-cash average when they are zero or negative', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: 0 },
        '2026': { marketCap: 0, netProfit: 0 },
        '2027': { marketCap: 0, netProfit: 0 },
        '2028': { marketCap: -1000, netProfit: -1100 },
        '2029': { marketCap: 5000, netProfit: 0 },
      }),
      startingCash: 0,
      notes: [],
    });

    expect(byYear['2028'].endingCash).toBeCloseTo(-50);
    expect(byYear['2028'].startPrice).toBeCloseTo(0);
    expect(byYear['2028'].negativeCashPrice).toBe(1);
    expect(byYear['2028'].negativeCashSharesIssued).toBeCloseTo(50);
    expect(byYear['2029'].startingCash).toBe(0);
    expect(byYear['2029'].negativeCashSharesCounted).toBeCloseTo(50);
  });

  it('uses the actual CY2026 ATM average price for CY2026 capex and negative-cash dilution', () => {
    const actualPrice = ACTUAL_DILUTION_PRICES['2026'];
    expect(actualPrice).toBeCloseTo(47.78, 2);

    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: -4000, netProfit: -200, siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0 }] },
        '2027': { marketCap: 10000, netProfit: 0, siteDcCosts: [{ id: 'a', name: 'A', dcCost: 12000 }] },
      }),
      startingCash: 100,
      notes: [],
      dcCapexUncoveredPercent: 30,
    });

    const row = byYear['2026'];
    expect(row.preDilutionPrice).toBeLessThan(0);
    expect(row.capexNeed).toBeCloseTo(3600);
    expect(row.capexGap).toBeCloseTo(3500);
    expect(row.actualDilutionPrice).toBeCloseTo(actualPrice);
    expect(row.capexPrice).toBeCloseTo(actualPrice);
    expect(row.capexShares).toBeCloseTo(3500 / actualPrice);
    expect(row.endingCash).toBeCloseTo(-200);
    expect(row.dilutionPrice).toBeCloseTo(actualPrice);
    expect(row.negativeCashPrice).toBeCloseTo(actualPrice);
    expect(row.negativeCashSharesIssued).toBeCloseTo(200 / actualPrice);
  });

  it('issues CY2027 capex shares at the average of the CY2026 actual ATM price and this year’s final price', () => {
    const actualPrice = ACTUAL_DILUTION_PRICES['2026'];
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 5000, netProfit: 0, siteDcCosts: [{ id: 'a', name: 'A', dcCost: 0 }] },
        '2027': { marketCap: 20000, netProfit: 0, siteDcCosts: [{ id: 'a', name: 'A', dcCost: 20000 }] },
      }),
      startingCash: 0,
      notes: [],
      dcCapexUncoveredPercent: 30,
    });

    const row = byYear['2027'];
    expect(row.capexGap).toBeGreaterThan(0);
    expect(row.startPrice).toBeCloseTo(actualPrice);
    expect(row.capexPrice).toBeCloseTo(getAverageDilutionPrice(actualPrice, row.sharePrice));
    expect(row.dilutionPrice).toBeCloseTo(row.capexPrice);
    expect(row.capexPrice * row.capexShares).toBeCloseTo(row.capexGap);
  });

  it('shows actual CY2026 ATM and convertible raises as capex dilution without changing the funding gap', () => {
    const raise = getActualDilutionRaise('2026');
    expect(raise.atm).toBe(3700);
    expect(raise.gpuFinancing).toBe(6455);
    expect(raise.convertibleTotal).toBeCloseTo(1000 + 1150 + 1150 + 3000);
    expect(raise.total).toBeCloseTo(10000);
    expect(getActualDilutionRaise('2027')).toBeNull();

    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 5000, netProfit: 0 },
        '2027': { marketCap: 8000, netProfit: 0 },
      }),
      startingCash: 1000,
      notes: CONVERTIBLE_NOTES,
    });
    expect(byYear['2026'].capexFundedByDilution).toBeCloseTo(10000);
    expect(byYear['2026'].capexFundedByGpuFinancing).toBe(6455);
    expect(byYear['2026'].capexFundedByCash).toBe(0);
    expect(byYear['2026'].capexGap).toBe(0);
    expect(byYear['2026'].capexShares).toBe(0);
    expect(byYear['2027'].capexActualRaise).toBeNull();
  });

  it('records the base share increase from CY2025 to CY2026 and none after', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 5000, netProfit: 0 },
      }),
      startingCash: 0,
      notes: [],
    });

    expect(byYear['2025'].baseShareIncrease).toBe(0);
    expect(byYear['2026'].baseShareIncrease).toBeCloseTo(byYear['2026'].netBase - BASE_2025_SHARES);
    expect(byYear['2026'].baseShareIncrease).toBeGreaterThan(0);
    ['2027', '2028', '2029', '2030'].forEach((year) => {
      expect(byYear[year].baseShareIncrease).toBeCloseTo(0);
    });
  });

  it('does not count a CY2030 negative-cash raise', () => {
    const { byYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 5000, netProfit: 0 },
        '2030': { marketCap: 20000, netProfit: -10000 },
      }),
      startingCash: 0,
      notes: [],
    });

    expect(byYear['2030'].endingCash).toBeLessThan(0);
    expect(byYear['2030'].negativeCashSharesIssued).toBe(0);
    expect(byYear['2030'].uncountedNegativeCashRaise).toBeGreaterThan(0);
  });

  it('fixes convertible shares at pass-1 settlement prices and uses that count from 2025 on', () => {
    const notes = [{
      ...coveredNote,
      principal: 0,
      maturityYear: 2030,
    }, {
      id: '2029-test',
      conversionShares: 10,
      conversionPrice: 100,
      cappedCallShares: 10,
      cap: 150,
      principal: 0,
      maturityYear: 2029,
    }];

    const { byYear, convertibles, pass1ByYear } = calculateDilutionSchedule({
      years,
      yearInputs: yearInputsFrom({
        '2025': { marketCap: BASE_2025_SHARES * 20 },
        '2026': { marketCap: 2000, netProfit: 0 },
        '2027': { marketCap: 8000, netProfit: 0 },
        '2028': { marketCap: 20000, netProfit: 0 },
        '2029': { marketCap: 40000, netProfit: 0 },
        '2030': { marketCap: 80000, netProfit: 0 },
      }),
      startingCash: 10000,
      notes,
    });

    const expected = getSettlementConvertibles(pass1ByYear, notes);
    expect(convertibles).toHaveLength(2);
    expect(convertibles[0].settlementYear).toBe('2030');
    expect(convertibles[1].settlementYear).toBe('2029');
    expect(convertibles[0].settlementPrice).toBeCloseTo(pass1ByYear['2030'].sharePrice);
    expect(convertibles[1].settlementPrice).toBeCloseTo(pass1ByYear['2029'].sharePrice);
    expect(convertibles[0].shares).toBeCloseTo(expected[0].shares);
    expect(convertibles[1].shares).toBeCloseTo(expected[1].shares);

    const fixedTotal = convertibles.reduce((sum, entry) => sum + entry.shares, 0);
    years.forEach((year) => {
      expect(byYear[year].convertibleShares).toBeCloseTo(fixedTotal);
    });
    const row2025 = byYear['2025'];
    expect(row2025.fullyDilutedShares).toBeCloseTo(BASE_2025_SHARES + fixedTotal);
    expect(row2025.sharePrice).toBeCloseTo(row2025.marketCap / row2025.fullyDilutedShares);
    expect(row2025.cumulativeWarrantShares).toBe(0);
    expect(row2025.ceoShares).toBe(0);
  });
});
