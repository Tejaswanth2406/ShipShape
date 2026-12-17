export function evaluateReadiness({ checklist = [], blockers = [] } = {}) {
  const checks = Array.isArray(checklist) ? checklist : [];
  const activeBlockers = Array.isArray(blockers) ? blockers : [];
  const totalChecks = checks.length;
  const passedChecks = checks.filter((check) => check.status === 'passed').length;
  const pendingChecks = checks.filter((check) => check.status === 'pending').length;
  const failedChecks = checks.filter((check) => check.status === 'failed').length;
  const requiredChecks = checks.filter((check) => check.required !== false);
  const incompleteRequiredChecks = requiredChecks
    .filter((check) => check.status !== 'passed').length;
  const failedRequiredChecks = requiredChecks
    .filter((check) => check.status === 'failed').length;
  const openBlockers = activeBlockers.filter((blocker) => blocker.status === 'open');
  const criticalBlockers = openBlockers
    .filter((blocker) => blocker.severity === 'critical').length;
  const score = totalChecks === 0
    ? 0
    : Math.round((passedChecks / totalChecks) * 100);
  const isReady = totalChecks > 0
    && incompleteRequiredChecks === 0
    && failedRequiredChecks === 0
    && criticalBlockers === 0;
  const status = isReady
    ? 'ready'
    : failedRequiredChecks > 0 || criticalBlockers > 0
      ? 'blocked'
      : 'in_progress';

  return {
    score,
    isReady,
    status,
    summary: {
      totalChecks,
      passedChecks,
      pendingChecks,
      failedChecks,
      openBlockers: openBlockers.length,
      criticalBlockers,
      requiredChecks: requiredChecks.length,
      incompleteRequiredChecks,
      failedRequiredChecks,
    },
  };
}
