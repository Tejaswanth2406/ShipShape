import { useState } from 'react'
import Button from '../common/Button'
import FormField from '../common/FormField'

export function AssignmentForm({ currentAssignee, onSubmit, onCancel, submitting }) {
  const [assignedTo, setAssignedTo] = useState(currentAssignee || '')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    const value = assignedTo.trim()
    if (value && !/^[a-f\d]{24}$/i.test(value)) {
      setError('Enter a valid 24-character user ID, or leave this blank to unassign.')
      return
    }
    try {
      await onSubmit(value || null)
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <FormField
        label="Assignee user ID"
        htmlFor="assignee-id"
        hint="The API has no user directory endpoint. Paste a member/admin ObjectId, or leave blank to unassign."
      >
        <input id="assignee-id" className="input" value={assignedTo} maxLength={24} placeholder="24-character user ID" onChange={(event) => setAssignedTo(event.target.value)} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Saving…' : 'Save assignment'}</Button>
      </div>
    </form>
  )
}

export function ResolutionForm({ onSubmit, onCancel, submitting }) {
  const [resolution, setResolution] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (!resolution.trim()) {
      setError('Describe how the incident was resolved.')
      return
    }
    setError('')
    try {
      await onSubmit(resolution.trim())
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <FormField label="Resolution" htmlFor="incident-resolution" hint="Up to 4,000 characters. Previous resolutions are preserved when reopening.">
        <textarea id="incident-resolution" className="textarea" value={resolution} maxLength={4000} required onChange={(event) => setResolution(event.target.value)} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Resolving…' : 'Resolve incident'}</Button>
      </div>
    </form>
  )
}

export function InvestigationNoteForm({ onSubmit, disabled }) {
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!content.trim()) {
      setError('Write a note before adding it.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await onSubmit(content.trim())
      setContent('')
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="note-form" onSubmit={handleSubmit}>
      <textarea className="textarea" aria-label="Investigation note" maxLength={4000} value={content} disabled={disabled || saving} placeholder="Add an investigation update…" onChange={(event) => setContent(event.target.value)} />
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="note-form__footer">
        <small>{content.length}/4000 characters · Notes are appended to the record.</small>
        <Button type="submit" variant="primary" size="small" disabled={disabled || saving}>{saving ? 'Adding…' : 'Add note'}</Button>
      </div>
    </form>
  )
}
