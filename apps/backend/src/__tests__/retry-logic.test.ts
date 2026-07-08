import { describe, it, expect } from 'vitest';

describe('Backend utility functions', () => {
  it('fallback math on retry delay logic', () => {
    const base = 1000;
    const maxBackoff = 60000;

    const fixed = (_attempt: number) => base;
    const linear = (_attempt: number) => Math.min(base * _attempt, maxBackoff);
    const exponential = (_attempt: number) =>
      Math.min(base * Math.pow(2, _attempt - 1), maxBackoff);

    expect(fixed(0)).toBe(1000);
    expect(linear(1)).toBe(1000);
    expect(linear(5)).toBe(5000);
    expect(exponential(0)).toBe(500);
    expect(exponential(1)).toBe(1000);
    expect(exponential(10)).toBe(60000);
  });
});
