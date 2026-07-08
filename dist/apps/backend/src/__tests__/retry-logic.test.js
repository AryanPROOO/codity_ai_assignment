"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
(0, vitest_1.describe)('Backend utility functions', () => {
    (0, vitest_1.it)('fallback math on retry delay logic', () => {
        const base = 1000;
        const maxBackoff = 60000;
        const fixed = (_attempt) => base;
        const linear = (_attempt) => Math.min(base * _attempt, maxBackoff);
        const exponential = (_attempt) => Math.min(base * Math.pow(2, _attempt - 1), maxBackoff);
        (0, vitest_1.expect)(fixed(0)).toBe(1000);
        (0, vitest_1.expect)(linear(1)).toBe(1000);
        (0, vitest_1.expect)(linear(5)).toBe(5000);
        (0, vitest_1.expect)(exponential(0)).toBe(500);
        (0, vitest_1.expect)(exponential(1)).toBe(1000);
        (0, vitest_1.expect)(exponential(10)).toBe(60000);
    });
});
