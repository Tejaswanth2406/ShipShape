import { describe, expect, it } from 'vitest';
import { evaluateReadiness } from '../src/modules/releases/readiness.engine.js';

describe('release readiness engine', () => {
  it('returns zero score and remains not ready for an empty checklist', () => {
    expect(evaluateReadiness()).toEqual({
      score: 0,
      isReady: false,
      status: 'in_progress',
      summary: {
        totalChecks: 0,
        passedChecks: 0,
        pendingChecks: 0,
        failedChecks: 0,
        openBlockers: 0,
        criticalBlockers: 0,
        requiredChecks: 0,
        incompleteRequiredChecks: 0,
        failedRequiredChecks: 0,
      },
    });
  });

  it('is ready when all required checks are passed', () => {
    const result = evaluateReadiness({
      checklist: [
        { required: true, status: 'passed' },
        { required: true, status: 'passed' },
      ],
    });

    expect(result).toMatchObject({
      score: 100,
      isReady: true,
      status: 'ready',
      summary: {
        requiredChecks: 2,
        incompleteRequiredChecks: 0,
        failedRequiredChecks: 0,
      },
    });
  });

  it('does not become ready while a required check is pending', () => {
    const result = evaluateReadiness({
      checklist: [{ required: true, status: 'pending' }],
    });

    expect(result.isReady).toBe(false);
    expect(result.status).toBe('in_progress');
    expect(result.summary.pendingChecks).toBe(1);
    expect(result.summary.incompleteRequiredChecks).toBe(1);
  });

  it('blocks readiness when a required check has failed', () => {
    const result = evaluateReadiness({
      checklist: [{ required: true, status: 'failed' }],
    });

    expect(result.isReady).toBe(false);
    expect(result.status).toBe('blocked');
    expect(result.summary.failedRequiredChecks).toBe(1);
  });

  it('allows optional pending checks without blocking readiness', () => {
    const result = evaluateReadiness({
      checklist: [
        { required: true, status: 'passed' },
        { required: false, status: 'pending' },
      ],
    });

    expect(result).toMatchObject({
      score: 50,
      isReady: true,
      status: 'ready',
      summary: { pendingChecks: 1 },
    });
  });

  it('allows optional failed checks without blocking readiness', () => {
    const result = evaluateReadiness({
      checklist: [
        { required: true, status: 'passed' },
        { required: false, status: 'failed' },
      ],
    });

    expect(result).toMatchObject({
      score: 50,
      isReady: true,
      status: 'ready',
      summary: { failedChecks: 1, failedRequiredChecks: 0 },
    });
  });

  it('blocks readiness for an unresolved critical blocker', () => {
    const result = evaluateReadiness({
      checklist: [{ required: true, status: 'passed' }],
      blockers: [{ severity: 'critical', status: 'open' }],
    });

    expect(result).toMatchObject({
      score: 100,
      isReady: false,
      status: 'blocked',
      summary: { openBlockers: 1, criticalBlockers: 1 },
    });
  });

  it('does not count a resolved critical blocker as open', () => {
    const result = evaluateReadiness({
      checklist: [{ required: true, status: 'passed' }],
      blockers: [{ severity: 'critical', status: 'resolved' }],
    });

    expect(result).toMatchObject({
      isReady: true,
      status: 'ready',
      summary: { openBlockers: 0, criticalBlockers: 0 },
    });
  });

  it('does not let a non-critical open blocker independently prevent readiness', () => {
    const result = evaluateReadiness({
      checklist: [{ required: true, status: 'passed' }],
      blockers: [{ severity: 'high', status: 'open' }],
    });

    expect(result).toMatchObject({
      isReady: true,
      status: 'ready',
      summary: { openBlockers: 1, criticalBlockers: 0 },
    });
  });

  it('rounds readiness percentage to the nearest integer', () => {
    const result = evaluateReadiness({
      checklist: [
        { required: false, status: 'passed' },
        { required: false, status: 'passed' },
        { required: false, status: 'pending' },
      ],
    });

    expect(result.score).toBe(67);
  });

  it('returns identical output for identical input', () => {
    const input = {
      checklist: [
        { required: true, status: 'passed' },
        { required: false, status: 'failed' },
      ],
      blockers: [{ severity: 'medium', status: 'open' }],
    };

    expect(evaluateReadiness(input)).toEqual(evaluateReadiness(input));
  });
});
