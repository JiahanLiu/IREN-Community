import { describe, expect, it } from 'vitest';
import { formatShares, formatValue } from '../utils/formatters';

describe('formatValue', () => {
  it('uses billions for positive and negative values of 1000M or more', () => {
    expect(formatValue(6091.22)).toBe('$6.09B');
    expect(formatValue(-6091.22)).toBe('$-6.09B');
  });

  it('keeps millions below 1000M', () => {
    expect(formatValue(999)).toBe('$999M');
    expect(formatValue(-999)).toBe('$-999M');
  });
});

describe('formatShares', () => {
  it('uses billions for positive and negative values of 1000M or more', () => {
    expect(formatShares(1500)).toBe('1.50B');
    expect(formatShares(-1500)).toBe('-1.50B');
  });
});
