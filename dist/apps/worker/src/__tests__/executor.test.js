"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
function calcNextRetryDelay(attempt, strategy, baseDelay, maxBackoff) {
    if (strategy === 'FIXED')
        return baseDelay;
    let delay = baseDelay;
    if (strategy === 'LINEAR')
        delay = baseDelay * attempt;
    if (strategy === 'EXPONENTIAL')
        delay = baseDelay * Math.pow(2, attempt - 1);
    return Math.min(delay, maxBackoff);
}
(0, vitest_1.describe)('calcNextRetryDelay', () => {
    (0, vitest_1.it)('returns base delay for FIXED strategy', () => {
        (0, vitest_1.expect)(calcNextRetryDelay(1, 'FIXED', 1000, 60000)).toBe(1000);
        (0, vitest_1.expect)(calcNextRetryDelay(5, 'FIXED', 1000, 60000)).toBe(1000);
    });
    (0, vitest_1.it)('scales linearly with LINEAR strategy', () => {
        (0, vitest_1.expect)(calcNextRetryDelay(1, 'LINEAR', 1000, 60000)).toBe(1000);
        (0, vitest_1.expect)(calcNextRetryDelay(2, 'LINEAR', 1000, 60000)).toBe(2000);
        (0, vitest_1.expect)(calcNextRetryDelay(10, 'LINEAR', 1000, 60000)).toBe(10000);
    });
    (0, vitest_1.it)('scales exponentially with EXPONENTIAL strategy', () => {
        (0, vitest_1.expect)(calcNextRetryDelay(0, 'EXPONENTIAL', 1000, 60000)).toBe(500);
        (0, vitest_1.expect)(calcNextRetryDelay(1, 'EXPONENTIAL', 1000, 60000)).toBe(1000);
        (0, vitest_1.expect)(calcNextRetryDelay(3, 'EXPONENTIAL', 1000, 60000)).toBe(4000);
    });
    (0, vitest_1.it)('caps delay at maxBackoffMs', () => {
        (0, vitest_1.expect)(calcNextRetryDelay(10, 'EXPONENTIAL', 1000, 5000)).toBe(5000);
        (0, vitest_1.expect)(calcNextRetryDelay(10, 'LINEAR', 1000, 5000)).toBe(5000);
        (0, vitest_1.expect)(calcNextRetryDelay(10, 'FIXED', 5000, 5000)).toBe(5000);
    });
});
