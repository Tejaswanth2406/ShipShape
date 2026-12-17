const knownLabels = {
  in_progress: 'In progress',
  ready: 'Ready',
  blocked: 'Blocked',
  deployed: 'Deployed',
  cancelled: 'Cancelled',
  investigating: 'Investigating',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
  closed: 'Closed',
  active: 'Active',
  archived: 'Archived',
  passed: 'Passed',
  pending: 'Pending',
  failed: 'Failed',
  open: 'Open',
  draft: 'Draft',
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

function statusLabel(value) {
  return knownLabels[value] || value?.replaceAll('_', ' ') || 'Unknown'
}

export default function StatusBadge({ value, kind = 'status' }) {
  const normalized = value || 'unknown'
  const tone = kind === 'severity'
    ? `severity-${normalized}`
    : `status-${normalized}`

  return <span className={`status-badge ${tone}`}>{statusLabel(normalized)}</span>
}
