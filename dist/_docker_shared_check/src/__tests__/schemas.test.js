"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const schemas_1 = require("../schemas");
(0, vitest_1.describe)('Shared schemas', () => {
    (0, vitest_1.it)('exports expected JOB_STATUSES', () => {
        (0, vitest_1.expect)(schemas_1.JOB_STATUSES).toContain('QUEUED');
        (0, vitest_1.expect)(schemas_1.JOB_STATUSES).toContain('COMPLETED');
        (0, vitest_1.expect)(schemas_1.JOB_STATUSES).toContain('FAILED');
        (0, vitest_1.expect)(schemas_1.JOB_STATUSES).toContain('CANCELLED');
    });
    (0, vitest_1.it)('exports expected JOB_TYPES', () => {
        (0, vitest_1.expect)(schemas_1.JOB_TYPES).toContain('IMMEDIATE');
        (0, vitest_1.expect)(schemas_1.JOB_TYPES).toContain('DELAYED');
        (0, vitest_1.expect)(schemas_1.JOB_TYPES).toContain('SCHEDULED');
        (0, vitest_1.expect)(schemas_1.JOB_TYPES).toContain('CRON');
        (0, vitest_1.expect)(schemas_1.JOB_TYPES).toContain('BATCH');
    });
    (0, vitest_1.it)('exports expected RETRY_STRATEGIES', () => {
        (0, vitest_1.expect)(schemas_1.RETRY_STRATEGIES).toContain('FIXED');
        (0, vitest_1.expect)(schemas_1.RETRY_STRATEGIES).toContain('LINEAR');
        (0, vitest_1.expect)(schemas_1.RETRY_STRATEGIES).toContain('EXPONENTIAL');
    });
});
