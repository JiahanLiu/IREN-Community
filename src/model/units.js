export const HOURS_PER_YEAR = 24 * 365; // 8760
export const MONTHS_PER_YEAR = 12;

export const toMW = (value, unit) => {
  const n = Number(value) || 0;
  return unit === 'GW' ? n * 1000 : n;
};

export const getItLoadMW = (data = {}) => {
  if (data.loadInputMode === 'direct') {
    return toMW(data.itLoad, data.itLoadUnit);
  }

  const sizeMW = toMW(data.sizeValue, data.sizeUnit ?? 'MW');
  return sizeMW / (data.pue || 1);
};

export const getUsedItLoadMW = (data = {}) =>
  Math.max(0, getItLoadMW(data) - (Number(data.unusedItLoadMW) || 0));
