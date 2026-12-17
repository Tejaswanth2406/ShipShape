import { useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'

export default function ChecklistItemRow({ item, locked, onUpdate, onRemove }) {
  const [status, setStatus] = useState(item.status)
  const [notes, setNotes] = useState(item.notes || '')
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      await onUpdate(item.id, { status, notes })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="checklist-row">
      <span className={`checklist-row__check${item.status === 'passed' ? ' checklist-row__check--passed' : ''}`}>
        {item.status === 'passed' && <Check size={14} />}
      </span>
      <div className="checklist-row__main">
        <div className="checklist-row__title">
          <strong>{item.title}</strong>
          {item.required && <span className="required-label">Required</span>}
        </div>
        {item.description && <p>{item.description}</p>}
        <div className="checklist-row__controls">
          <select aria-label={`Status for ${item.title}`} className="select select--compact" value={status} disabled={locked} onChange={(event) => setStatus(event.target.value)}>
            <option value="pending">Pending</option>
            <option value="passed">Passed</option>
            <option value="failed">Failed</option>
          </select>
          <input aria-label={`Notes for ${item.title}`} className="input input--compact" value={notes} maxLength={1000} disabled={locked} placeholder="Add a note…" onChange={(event) => setNotes(event.target.value)} />
          {!locked && (
            <Button size="small" variant="plain" icon={<Check size={14} />} disabled={saving} aria-label={`Save ${item.title}`} onClick={save}>
              {saving ? 'Saving' : 'Save'}
            </Button>
          )}
          {!locked && (
            <Button size="small" variant="danger-ghost" icon={<Trash2 size={14} />} aria-label={`Remove ${item.title}`} onClick={() => onRemove(item)}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <StatusBadge value={item.status} />
    </div>
  )
}
