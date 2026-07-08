import { describe, it, expect } from 'vitest';
import { JOB_STATUSES, JOB_TYPES, RETRY_STRATEGIES } from '../schemas';

describe('Shared schemas', () => {
  it('exports expected JOB_STATUSES', () => {
    expect(JOB_STATUSES).toContain('QUEUED');
    expect(JOB_STATUSES).toContain('COMPLETED');
    expect(JOB_STATUSES).toContain('FAILED');
    expect(JOB_STATUSES).toContain('CANCELLED');
  });

  it('exports expected JOB_TYPES', () => {
    expect(JOB_TYPES).toContain('IMMEDIATE');
    expect(JOB_TYPES).toContain('DELAYED');
    expect(JOB_TYPES).toContain('SCHEDULED');
    expect(JOB_TYPES).toContain('CRON');
    expect(JOB_TYPES).toContain('BATCH');
  });

  it('exports expected RETRY_STRATEGIES', () => {
    expect(RETRY_STRATEGIES).toContain('FIXED');
    expect(RETRY_STRATEGIES).toContain('LINEAR');
    expect(RETRY_STRATEGIES).toContain('EXPONENTIAL');
  });
});
