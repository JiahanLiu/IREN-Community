import { GPU_DISPLAY_NAMES } from '../constants/gpus';
import { formatPercent } from '../utils/formatters';
import { getEffectiveGpus, getEffectiveRevenue } from './siteData';
import { HOURS_PER_YEAR, MONTHS_PER_YEAR, getItLoadMW, getUsedItLoadMW } from './units';

export const calculateRevenuePerMW = (gpusPerMW, hourlyRate) =>
  ((gpusPerMW || 0) * (hourlyRate || 0) * HOURS_PER_YEAR) / 1e6;

// A site's dc/gpuCapexUncoveredPercent replaces the model % unless it is null, undefined, or ''.
export const hasCapexOverride = (sitePercent) =>
  sitePercent !== null && sitePercent !== undefined && sitePercent !== '';

export const resolveCapexUncoveredPercent = (sitePercent, modelPercent) =>
  hasCapexOverride(sitePercent) ? (Number(sitePercent) || 0) : (modelPercent || 0);

export const calculatePrepayment = (data, revenue, gpuCost, steps) => {
  const mode = data.prepaymentMode || 'revenue';
  if (mode === 'gpu') {
    const percent = data.prepaymentGpuPercent || 0;
    const prepayment = (gpuCost || 0) * percent / 100;
    if (steps) {
      steps.push(`Prepayment (% of GPU Cost): $${(gpuCost || 0).toFixed(2)}M × ${percent}% = $${prepayment.toFixed(2)}M`);
    }
    return prepayment;
  }
  const percent = data.prepaymentRevenuePercent || 0;
  const prepayment = (revenue || 0) * percent / 100;
  if (steps) {
    steps.push(`Prepayment (% of Revenue): $${(revenue || 0).toFixed(2)}M × ${percent}% = $${prepayment.toFixed(2)}M`);
  }
  return prepayment;
};

const gpuLabel = (gpuType) => GPU_DISPLAY_NAMES[gpuType] || gpuType;

const pushUnusedItLoadSteps = (steps, data) => {
  const unusedItLoadMW = Number(data.unusedItLoadMW) || 0;
  if (unusedItLoadMW <= 0) return;
  steps.push(`Unused IT Load: ${unusedItLoadMW.toFixed(2)} MW`);
  steps.push(`Used IT Load: ${getUsedItLoadMW(data).toFixed(2)} MW`);
};

export const calculateColocationProfit = (data) => {
  const steps = [];
  const itLoad = getItLoadMW(data);

  if (data.loadInputMode === 'direct') {
    steps.push(`IT Load: ${itLoad.toFixed(2)} MW`);
  } else {
    const totalLoadMW = itLoad * (data.pue || 1);
    steps.push(`Total Load: ${totalLoadMW.toFixed(2)} MW`);
    steps.push(`IT Load: ${totalLoadMW.toFixed(2)} MW / ${(data.pue || 1)} = ${itLoad.toFixed(2)} MW`);
  }
  pushUnusedItLoadSteps(steps, data);

  const revenue = itLoad * (data.revenuePerMW || 0);
  steps.push(`Revenue: ${itLoad.toFixed(2)} MW × $${(data.revenuePerMW || 0)}M/MW-yr = $${revenue.toFixed(2)}M/yr`);
  const prepayment = calculatePrepayment(data, revenue, 0, steps);

  const dcCost = itLoad * (data.dcCostPerMW || 0);
  steps.push(`DC Cost: ${itLoad.toFixed(2)} MW × $${(data.dcCostPerMW || 0)}M/MW = $${dcCost.toFixed(2)}M`);

  const dcDepreciation = dcCost / (data.dcLifetime || 1);
  steps.push(`DC Depreciation: $${dcCost.toFixed(2)}M / ${(data.dcLifetime || 1)} yrs = $${dcDepreciation.toFixed(2)}M/yr`);

  const netProfit = revenue - dcDepreciation;
  steps.push(`Earnings - Tax, SG&A: $${revenue.toFixed(2)}M - $${dcDepreciation.toFixed(2)}M = $${netProfit.toFixed(2)}M/yr`);

  steps.push('\u00A0');
  steps.push('--- Positive Cashflow ---');
  const revenue20yr = revenue * 20;
  steps.push(`20-Year Revenue: $${revenue.toFixed(2)}M/yr × 20 = $${revenue20yr.toFixed(2)}M`);

  const totalCashflow20yr = revenue20yr - dcCost;
  steps.push(`20-Year Net Cashflow: $${revenue20yr.toFixed(2)}M - $${dcCost.toFixed(2)}M = $${totalCashflow20yr.toFixed(2)}M`);

  const cashflowFraction = revenue20yr > 0 ? totalCashflow20yr / revenue20yr : 0;
  const paybackYears = cashflowFraction * 20;
  steps.push(`Positive Cashflow: ($${totalCashflow20yr.toFixed(2)}M / $${revenue20yr.toFixed(2)}M) × 20 = ${paybackYears.toFixed(1)} out of 20 years`);

  const paybackPeriod = revenue > 0 ? dcCost / revenue : Infinity;
  steps.push(`Payback Period: $${dcCost.toFixed(2)}M / $${revenue.toFixed(2)}M/yr = ${paybackPeriod.toFixed(1)} years`);

  return {
    netProfit,
    revenue,
    steps,
    paybackYears,
    totalCashflow20yr,
    itLoad,
    paybackPeriod,
    dcCost,
    gpuCost: 0,
    gpuPrepaymentFunded: 0,
    gpuDebt: 0,
    dcDebt: 0,
    prepaymentExcess: prepayment,
  };
};

const calculateMonthlyPayment = (principal, annualRate, years) => {
  const totalMonths = years * MONTHS_PER_YEAR;
  if (!annualRate) return principal / totalMonths;
  const monthlyRate = annualRate / MONTHS_PER_YEAR;
  return principal * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) /
    (Math.pow(1 + monthlyRate, totalMonths) - 1);
};

const calculateTotalInterest = (principal, annualRate, years, steps) => {
  const monthlyRate = annualRate / MONTHS_PER_YEAR;
  const monthlyPayment = calculateMonthlyPayment(principal, annualRate, years);

  let remainingBalance = principal;
  let totalInterest = 0;

  for (let year = 1; year <= years; year++) {
    let yearInterest = 0;
    let yearPrincipal = 0;
    const startBalance = remainingBalance;

    for (let month = 1; month <= MONTHS_PER_YEAR; month++) {
      const monthInterest = remainingBalance * monthlyRate;
      const monthPrincipal = monthlyPayment - monthInterest;
      yearInterest += monthInterest;
      yearPrincipal += monthPrincipal;
      remainingBalance -= monthPrincipal;
    }

    totalInterest += yearInterest;
    if (steps) {
      steps.push(`Year ${year} - Start Balance: $${startBalance.toFixed(2)}M, Interest: $${yearInterest.toFixed(2)}M, Principal: $${yearPrincipal.toFixed(2)}M`);
    }
  }

  return totalInterest;
};

const calculateFinancing = ({
  gpuCost,
  dcCost,
  prepayment,
  interestRate,
  debtYears,
  siteGpuCapexUncoveredPercent,
  siteDcCapexUncoveredPercent,
}, funding, steps) => {
  const years = debtYears || 1;
  const annualRate = (interestRate || 0) / 100;
  const gpuOverride = hasCapexOverride(siteGpuCapexUncoveredPercent);
  const dcOverride = hasCapexOverride(siteDcCapexUncoveredPercent);
  const gpuCashPercent = resolveCapexUncoveredPercent(siteGpuCapexUncoveredPercent, funding.gpuCapexUncoveredPercent);
  const dcCashPercent = resolveCapexUncoveredPercent(siteDcCapexUncoveredPercent, funding.dcCapexUncoveredPercent);
  const gpuCashFunded = gpuCost * gpuCashPercent / 100;
  const dcCashFunded = dcCost * dcCashPercent / 100;
  const prepaymentApplied = Math.min(prepayment || 0, Math.max(gpuCost - gpuCashFunded, 0));
  const gpuDebt = Math.max(gpuCost - gpuCashFunded - prepayment, 0);
  const dcDebt = dcCost - dcCashFunded;
  const initialDebt = gpuDebt + dcDebt;

  if (steps) {
    if (gpuCashPercent > 0) {
      const source = gpuOverride ? ' (Site Override)' : '';
      steps.push(`GPU Cash/Dilution Funded${source}: $${gpuCost.toFixed(2)}M × ${formatPercent(gpuCashPercent)} = $${gpuCashFunded.toFixed(2)}M`);
      steps.push(`GPU Debt: $${gpuCost.toFixed(2)}M - $${gpuCashFunded.toFixed(2)}M - $${prepayment.toFixed(2)}M = $${gpuDebt.toFixed(2)}M`);
    } else {
      steps.push(`GPU Debt: $${gpuCost.toFixed(2)}M - $${prepayment.toFixed(2)}M = $${gpuDebt.toFixed(2)}M`);
    }
    if (dcCashPercent > 0) {
      const source = dcOverride ? ' (Site Override)' : '';
      steps.push(`DC Cash/Dilution Funded${source}: $${dcCost.toFixed(2)}M × ${formatPercent(dcCashPercent)} = $${dcCashFunded.toFixed(2)}M`);
      steps.push(`DC Debt: $${dcCost.toFixed(2)}M - $${dcCashFunded.toFixed(2)}M = $${dcDebt.toFixed(2)}M`);
    } else {
      steps.push(`DC Debt: $${dcCost.toFixed(2)}M`);
    }
    steps.push(`Initial Debt: $${gpuDebt.toFixed(2)}M + $${dcDebt.toFixed(2)}M = $${initialDebt.toFixed(2)}M`);
  }

  const monthlyPayment = calculateMonthlyPayment(initialDebt, annualRate, years);
  const annualPayment = monthlyPayment * MONTHS_PER_YEAR;
  if (steps) {
    steps.push(`Monthly Payment (Amortized): $${monthlyPayment.toFixed(2)}M/month`);
    steps.push(`Annual Payment: $${annualPayment.toFixed(2)}M/yr`);
  }

  const totalInterest = calculateTotalInterest(initialDebt, annualRate, years, steps);
  const dcInterest = calculateTotalInterest(dcDebt, annualRate, years);
  const gpuInterest = totalInterest - dcInterest;
  const interestPerYear = totalInterest / years;

  if (steps) {
    steps.push(`Total Interest: $${totalInterest.toFixed(2)}M (GPU $${gpuInterest.toFixed(2)}M + DC $${dcInterest.toFixed(2)}M)`);
    steps.push(`Average Interest/yr: $${totalInterest.toFixed(2)}M / ${years} yrs = $${interestPerYear.toFixed(2)}M/yr`);
  }

  const prepaymentExcess = Math.max(0, (prepayment || 0) - prepaymentApplied);
  return { totalInterest, gpuInterest, dcInterest, interestPerYear, prepaymentApplied, prepaymentExcess, gpuDebt, dcDebt };
};

const hardwareCostFromGpus = (gpuMap, gpuPrices, steps) => {
  const types = new Set([...Object.keys(gpuMap || {}), ...Object.keys(gpuPrices || {})]);
  let totalHardwareCost = 0;

  types.forEach((gpuType) => {
    const count = gpuMap[gpuType] || 0;
    const price = gpuPrices[gpuType] || 0;
    const cost = count * price / 1e6;
    totalHardwareCost += cost;
    if (count > 0 && steps) {
      steps.push(`${gpuLabel(gpuType)}: ${count.toLocaleString()} GPUs × $${price.toLocaleString()} = $${cost.toFixed(2)}M`);
    }
  });

  if (steps) {
    steps.push(`Total Hardware Cost: $${totalHardwareCost.toFixed(2)}M`);
  }

  return totalHardwareCost;
};

export const calculateHyperscalerProfit = (data, gpuPrices, funding = {}) => {
  const steps = [];
  const gpuMap = data.gpus || {};

  const revenue = data.toplineRevenue || 0;
  steps.push(`Base Contract Revenue: $${revenue.toFixed(2)}M`);

  const ebitda = revenue * ((data.ebitdaMargin || 0) / 100);
  steps.push(`EBITDA: $${revenue.toFixed(2)}M × ${(data.ebitdaMargin || 0)}% = $${ebitda.toFixed(2)}M`);

  const ebitdaPerYear = ebitda / (data.contractYears || 1);
  steps.push(`EBITDA/yr: $${ebitda.toFixed(2)}M / ${(data.contractYears || 1)} yrs = $${ebitdaPerYear.toFixed(2)}M/yr`);

  let totalHardwareCost = 0;
  if (data.hardwareMode === 'total') {
    totalHardwareCost = data.totalHardwareCost || 0;
  } else {
    totalHardwareCost = hardwareCostFromGpus(gpuMap, gpuPrices, steps);
  }

  const gpuDepreciation = totalHardwareCost / (data.contractYears || 1);
  steps.push(`GPU Depreciation: $${totalHardwareCost.toFixed(2)}M / ${(data.contractYears || 1)} yrs = $${gpuDepreciation.toFixed(2)}M/yr`);

  const itLoad = getItLoadMW(data);
  if (data.loadInputMode === 'direct') {
    steps.push(`IT Load: ${itLoad.toFixed(2)} MW`);
  } else {
    const sizeMW = itLoad * (data.pue || 1);
    steps.push(`IT Load: ${sizeMW.toFixed(2)} MW / ${(data.pue || 1)} = ${itLoad.toFixed(2)} MW`);
  }
  pushUnusedItLoadSteps(steps, data);

  const dcCost = itLoad * (data.dcCostPerMW || 0);
  const dcDepreciation = dcCost / (data.dcLifetime || 1);
  steps.push(`DC Depreciation: (${itLoad.toFixed(2)} MW × $${(data.dcCostPerMW || 0)}M/MW) / ${(data.dcLifetime || 1)} yrs = $${dcDepreciation.toFixed(2)}M/yr`);

  const prepayment = calculatePrepayment(data, revenue, totalHardwareCost, steps);

  const {
    totalInterest,
    gpuInterest,
    dcInterest,
    interestPerYear,
    prepaymentApplied,
    prepaymentExcess,
    gpuDebt,
    dcDebt,
  } = calculateFinancing({
    gpuCost: totalHardwareCost,
    dcCost,
    prepayment,
    interestRate: data.interestRate,
    debtYears: data.debtYears,
    siteGpuCapexUncoveredPercent: data.gpuCapexUncoveredPercent,
    siteDcCapexUncoveredPercent: data.dcCapexUncoveredPercent,
  }, funding, steps);

  const residualValue = totalHardwareCost * (data.residualValue / 100);
  steps.push(`GPU Residual Value: $${totalHardwareCost.toFixed(2)}M × ${data.residualValue}% = $${residualValue.toFixed(2)}M`);

  const residualValuePerYear = residualValue / data.contractYears;
  steps.push(`GPU Residual Value/yr: $${residualValue.toFixed(2)}M / ${data.contractYears} yrs = $${residualValuePerYear.toFixed(2)}M/yr`);

  const netProfit = ebitdaPerYear - gpuDepreciation - dcDepreciation - interestPerYear + residualValuePerYear;
  steps.push(`Earnings - Tax, SG&A: $${ebitdaPerYear.toFixed(2)}M - $${gpuDepreciation.toFixed(2)}M - $${dcDepreciation.toFixed(2)}M - $${interestPerYear.toFixed(2)}M + $${residualValuePerYear.toFixed(2)}M = $${netProfit.toFixed(2)}M/yr`);

  const annualRevenue = revenue / (data.contractYears || 1);

  steps.push('\u00A0');
  steps.push('--- Positive Cashflow ---');

  const ebitda20yr = ebitda * 4;
  steps.push(`20-Year EBITDA: $${ebitda.toFixed(2)}M × 4 = $${ebitda20yr.toFixed(2)}M`);

  const gpuCost20yr = totalHardwareCost * 4;
  steps.push(`20-Year GPU Cost: $${totalHardwareCost.toFixed(2)}M × 4 = $${gpuCost20yr.toFixed(2)}M`);

  steps.push(`20-Year DC Cost: $${dcCost.toFixed(2)}M `);

  const interest20yr = gpuInterest * 4 + dcInterest;
  steps.push(`20-Year Interest: $${gpuInterest.toFixed(2)}M × 4 + $${dcInterest.toFixed(2)}M = $${interest20yr.toFixed(2)}M`);

  const residualValue20yr = residualValue * 4;
  steps.push(`20-Year Residual Value: $${residualValue.toFixed(2)}M × 4 = $${residualValue20yr.toFixed(2)}M`);

  const totalCashflow20yr = ebitda20yr - gpuCost20yr - dcCost - interest20yr + residualValue20yr;
  steps.push(`20-Year Net Cashflow: $${ebitda20yr.toFixed(2)}M - $${gpuCost20yr.toFixed(2)}M - $${dcCost.toFixed(2)}M - $${interest20yr.toFixed(2)}M + $${residualValue20yr.toFixed(2)}M = $${totalCashflow20yr.toFixed(2)}M`);

  const cashflowFraction = ebitda20yr > 0 ? totalCashflow20yr / ebitda20yr : 0;
  const paybackYears = cashflowFraction * 20;
  steps.push(`Positive Cashflow: ($${totalCashflow20yr.toFixed(2)}M / $${ebitda20yr.toFixed(2)}M) × 20 = ${paybackYears.toFixed(1)} out of 20 years`);

  const totalCosts = totalHardwareCost + dcCost + totalInterest;
  const paybackPeriod = ebitdaPerYear > 0 ? totalCosts / ebitdaPerYear : Infinity;
  steps.push(`Payback Period: ($${totalHardwareCost.toFixed(2)}M + $${dcCost.toFixed(2)}M + $${totalInterest.toFixed(2)}M) / $${ebitdaPerYear.toFixed(2)}M/yr = ${paybackPeriod.toFixed(1)} years`);

  return {
    netProfit,
    revenue: annualRevenue,
    steps,
    paybackYears,
    totalCashflow20yr,
    itLoad,
    paybackPeriod,
    dcCost,
    gpuCost: totalHardwareCost,
    gpuPrepaymentFunded: prepaymentApplied,
    gpuDebt,
    dcDebt,
    prepaymentExcess,
  };
};

export const calculateIRENCloudProfit = (data, gpuPrices, funding = {}) => {
  const steps = [];
  const gpuMap = data.gpus || {};

  const revenue = data.toplineRevenue || 0;
  steps.push(`Revenue: $${revenue.toFixed(2)}M`);

  const ebitda = revenue * ((data.ebitdaMargin || 0) / 100);
  steps.push(`EBITDA: $${revenue.toFixed(2)}M × ${(data.ebitdaMargin || 0)}% = $${ebitda.toFixed(2)}M`);

  const calculatedGpuCost = Object.keys(gpuPrices).reduce((sum, gpuType) => (
    sum + ((gpuMap[gpuType] || 0) * (gpuPrices[gpuType] || 0) / 1e6)
  ), 0);

  const gpuPaidOffPercent = data.gpuPaidOffPercent ?? 0;
  const financedGpuCost = calculatedGpuCost * (1 - gpuPaidOffPercent / 100);

  steps.push(`Total GPU Cost: $${calculatedGpuCost.toFixed(2)}M`);
  if (gpuPaidOffPercent > 0) {
    steps.push(`Financed GPU Cost: $${calculatedGpuCost.toFixed(2)}M × (1 - ${gpuPaidOffPercent}% paid off) = $${financedGpuCost.toFixed(2)}M`);
  }

  const gpuDepreciation = calculatedGpuCost / (data.gpuUsefulLife || 1);
  steps.push(`GPU Depreciation: $${calculatedGpuCost.toFixed(2)}M / ${(data.gpuUsefulLife || 1)} yrs = $${gpuDepreciation.toFixed(2)}M/yr`);

  const itLoad = getItLoadMW(data);
  if (data.loadInputMode === 'direct') {
    steps.push(`IT Load: ${itLoad.toFixed(2)} MW`);
  } else {
    const sizeMW = itLoad * (data.pue || 1);
    steps.push(`Total Load: ${sizeMW.toFixed(2)} MW`);
    steps.push(`IT Load: ${sizeMW.toFixed(2)} MW / ${(data.pue || 1)} = ${itLoad.toFixed(2)} MW`);
  }
  pushUnusedItLoadSteps(steps, data);

  let dcDepreciation = 0;
  let dcCost = 0;
  if (data.dcType === 'retrofit') {
    dcCost = itLoad * (data.retrofitCapexPerMW || 0);
    dcDepreciation = dcCost / (data.dcLifetime || 20);
    steps.push(`Retrofit Capex: ${itLoad.toFixed(2)} MW × $${(data.retrofitCapexPerMW || 0)}M/MW = $${dcCost.toFixed(2)}M`);
    steps.push(`DC Depreciation (Retrofit): $${dcCost.toFixed(2)}M / ${(data.dcLifetime || 20)} yrs = $${dcDepreciation.toFixed(2)}M/yr`);
  } else {
    const dcCostPerMW = data.dcCostPerMW || 0;
    dcCost = itLoad * dcCostPerMW;
    dcDepreciation = dcCost / (data.dcLifetime || 1);
    steps.push(`DC Cost: ${itLoad.toFixed(2)} MW × $${dcCostPerMW}M/MW = $${dcCost.toFixed(2)}M`);
    steps.push(`DC Depreciation: $${dcCost.toFixed(2)}M / ${(data.dcLifetime || 1)} yrs = $${dcDepreciation.toFixed(2)}M/yr`);
  }

  const prepayment = calculatePrepayment(data, revenue, calculatedGpuCost, steps);

  const {
    totalInterest,
    gpuInterest,
    dcInterest,
    interestPerYear: averageInterestPerYear,
    prepaymentApplied,
    prepaymentExcess,
    gpuDebt,
    dcDebt,
  } = calculateFinancing({
    gpuCost: financedGpuCost,
    dcCost,
    prepayment,
    interestRate: data.interestRate,
    debtYears: data.debtYears,
    siteGpuCapexUncoveredPercent: data.gpuCapexUncoveredPercent,
    siteDcCapexUncoveredPercent: data.dcCapexUncoveredPercent,
  }, funding, steps);

  const residualValue = calculatedGpuCost * ((data.residualValue || 0) / 100);
  steps.push(`GPU Residual Value: $${calculatedGpuCost.toFixed(2)}M × ${(data.residualValue || 0)}% = $${residualValue.toFixed(2)}M`);

  const residualValuePerYear = residualValue / (data.gpuUsefulLife || 1);
  steps.push(`GPU Residual Value/yr: $${residualValue.toFixed(2)}M / ${(data.gpuUsefulLife || 1)} yrs = $${residualValuePerYear.toFixed(2)}M/yr`);

  const netProfit = ebitda - gpuDepreciation - dcDepreciation - averageInterestPerYear + residualValuePerYear;
  steps.push(`Earnings - Tax, SG&A: $${ebitda.toFixed(2)}M - $${gpuDepreciation.toFixed(2)}M - $${dcDepreciation.toFixed(2)}M - $${averageInterestPerYear.toFixed(2)}M + $${residualValuePerYear.toFixed(2)}M = $${netProfit.toFixed(2)}M/yr`);

  steps.push('\u00A0');
  steps.push('--- Positive Cashflow ---');

  const ebitda20yr = ebitda * 20;
  steps.push(`20-Year EBITDA: $${ebitda.toFixed(2)}M/yr × 20 = $${ebitda20yr.toFixed(2)}M`);

  const gpuCost20yr = calculatedGpuCost * 4;
  if (gpuPaidOffPercent > 0) {
    steps.push(`20-Year GPU Cost: $${calculatedGpuCost.toFixed(2)}M × 4 = $${gpuCost20yr.toFixed(2)}M (includes ${gpuPaidOffPercent}% paid off)`);
  } else {
    steps.push(`20-Year GPU Cost: $${calculatedGpuCost.toFixed(2)}M × 4 = $${gpuCost20yr.toFixed(2)}M`);
  }

  steps.push(`20-Year DC Cost: $${dcCost.toFixed(2)}M `);

  const interest20yr = gpuInterest * 4 + dcInterest;
  steps.push(`20-Year Interest: $${gpuInterest.toFixed(2)}M × 4 + $${dcInterest.toFixed(2)}M = $${interest20yr.toFixed(2)}M`);

  const residualValue20yr = residualValue * 4;
  steps.push(`20-Year Residual Value: $${residualValue.toFixed(2)}M × 4 = $${residualValue20yr.toFixed(2)}M`);

  const totalCashflow20yr = ebitda20yr - gpuCost20yr - dcCost - interest20yr + residualValue20yr;
  steps.push(`20-Year Net Cashflow: $${ebitda20yr.toFixed(2)}M - $${gpuCost20yr.toFixed(2)}M - $${dcCost.toFixed(2)}M - $${interest20yr.toFixed(2)}M + $${residualValue20yr.toFixed(2)}M = $${totalCashflow20yr.toFixed(2)}M`);

  const cashflowFraction = ebitda20yr > 0 ? totalCashflow20yr / ebitda20yr : 0;
  const paybackYears = cashflowFraction * 20;
  steps.push(`Positive Cashflow: ($${totalCashflow20yr.toFixed(2)}M / $${ebitda20yr.toFixed(2)}M) × 20 = ${paybackYears.toFixed(1)} out of 20 years`);

  const totalCosts = calculatedGpuCost + dcCost + totalInterest;
  const paybackPeriod = ebitda > 0 ? totalCosts / ebitda : Infinity;
  steps.push(`Payback Period: ($${calculatedGpuCost.toFixed(2)}M + $${dcCost.toFixed(2)}M + $${totalInterest.toFixed(2)}M) / $${ebitda.toFixed(2)}M/yr = ${paybackPeriod.toFixed(1)} years`);

  return {
    netProfit,
    revenue,
    steps,
    paybackYears,
    totalCashflow20yr,
    itLoad,
    paybackPeriod,
    dcCost,
    gpuCost: calculatedGpuCost,
    gpuPrepaymentFunded: prepaymentApplied,
    gpuDebt,
    dcDebt,
    prepaymentExcess,
  };
};

export const applyOperationalPercent = (result, data) => {
  const operationalPercent = data?.operationalPercent ?? 100;
  const fraction = operationalPercent / 100;
  const fullRevenue = result.revenue || 0;
  const fullNetProfit = result.netProfit || 0;
  const scaledRevenue = fullRevenue * fraction;
  const scaledNetProfit = fullNetProfit * fraction;

  if (operationalPercent === 100) {
    return {
      ...result,
      arr: fullRevenue,
      revenue: scaledRevenue,
      netProfit: scaledNetProfit,
    };
  }

  const operationalSteps = [
    `Percentage of Year Operational: ${operationalPercent}%`,
    `Annual Revenue: $${fullRevenue.toFixed(2)}M × ${operationalPercent}% = $${scaledRevenue.toFixed(2)}M`,
    `Earnings - Tax, SG&A: $${fullNetProfit.toFixed(2)}M × ${operationalPercent}% = $${scaledNetProfit.toFixed(2)}M/yr`,
  ];
  const steps = [...(result.steps || [])];
  const dividerIndex = steps.indexOf('--- Positive Cashflow ---');
  if (dividerIndex === -1) {
    steps.push(...operationalSteps);
  } else {
    steps.splice(dividerIndex, 0, ...operationalSteps);
  }

  return {
    ...result,
    arr: fullRevenue,
    revenue: scaledRevenue,
    netProfit: scaledNetProfit,
    steps,
  };
};

const EMPTY_PROFIT = {
  netProfit: 0,
  revenue: 0,
  arr: 0,
  steps: [],
  paybackYears: 0,
  totalCashflow20yr: 0,
  itLoad: 0,
  paybackPeriod: 0,
  dcCost: 0,
  gpuCost: 0,
  gpuPrepaymentFunded: 0,
  gpuDebt: 0,
  dcDebt: 0,
  prepaymentExcess: 0,
};

export const calculateSiteNetProfit = (site, gpuPrices, gpuHourlyRates, funding = {}) => {
  if (!site.enabled) return { ...EMPTY_PROFIT };

  const data = {
    ...site.data,
    gpus: getEffectiveGpus(site.data),
    toplineRevenue: getEffectiveRevenue(site, gpuHourlyRates),
  };

  let result;
  if (site.type === 'Colocation') {
    result = calculateColocationProfit(data);
  } else if (site.type === 'Hyperscaler IaaS') {
    result = calculateHyperscalerProfit(data, gpuPrices, funding);
  } else if (site.type === 'IREN Cloud') {
    result = calculateIRENCloudProfit(data, gpuPrices, funding);
  } else {
    return { ...EMPTY_PROFIT };
  }

  return applyOperationalPercent(result, data);
};
