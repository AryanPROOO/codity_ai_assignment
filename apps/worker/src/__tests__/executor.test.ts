import { describe, it, expect } from 'vitest';

function calcNextRetryDelay(
  attempt: number,
  strategy: string,
  baseDelay: number,
  maxBackoff: number
): number {
  if (strategy === 'FIXED') return baseDelay;
  let delay = baseDelay;
  if (strategy === 'LINEAR') delay = baseDelay * attempt;
  if (strategy === 'EXPONENTIAL') delay = baseDelay * Math.pow(2, attempt - 1);
  return Math.min(delay, maxBackoff);
}

describe('calcNextRetryDelay', () => {
  it('returns base delay for FIXED strategy', () => {
    expect(calcNextRetryDelay(1, 'FIXED', 1000, 60000)).toBe(1000);
    expect(calcNextRetryDelay(5, 'FIXED', 1000, 60000)).toBe(1000);
  });

  it('scales linearly with LINEAR strategy', () => {
    expect(calcNextRetryDelay(1, 'LINEAR', 1000, 60000)).toBe(1000);
    expect(calcNextRetryDelay(2, 'LINEAR', 1000, 60000)).toBe(2000);
    expect(calcNextRetryDelay(10, 'LINEAR', 1000, 60000)).toBe(10000);
  });

  it('scales exponentially with EXPONENTIAL strategy', () => {
    expect(calcNextRetryDelay(0, 'EXPONENTIAL', 1000, 60000)).toBe(500);
    expect(calcNextRetryDelay(1, 'EXPONENTIAL', 1000, 60000)).toBe(1000);
    expect(calcNextRetryDelay(3, 'EXPONENTIAL', 1000, 60000)).toBe(4000);
  });

  it('caps delay at maxBackoffMs', () => {
    expect(calcNextRetryDelay(10, 'EXPONENTIAL', 1000, 5000)).toBe(5000);
    expect(calcNextRetryDelay(10, 'LINEAR', 1000, 5000)).toBe(5000);
    expect(calcNextRetryDelay(10, 'FIXED', 5000, 5000)).toBe(5000);
  });
});
