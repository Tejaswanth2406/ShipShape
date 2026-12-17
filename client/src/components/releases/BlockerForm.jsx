import { useState } from 'react'
import Button from '../common/Button'
import FormField from '../common/FormField'

export default function BlockerForm({ onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState({ title: '', description: '', severity: 'medium' })
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    try {
      await onSubmit({ ...form, title: form.title.trim(), description: form.description.trim() })
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <FormField label="Blocker title" htmlFor="blocker-title">
        <input id="blocker-title" className="input" value={form.title} maxLength={200} required onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} />
      </FormField>
      <FormField label="Severity" htmlFor="blocker-severity">
        <select id="blocker-severity" className="select" value={form.severity} onChange={(event) => setForm((current) => ({ ...current, severity: event.target.value }))}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </FormField>
      <FormField label="Description" htmlFor="blocker-description">
        <textarea id="blocker-description" className="textarea" value={form.description} maxLength={1000} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Adding…' : 'Add blocker'}</Button>
      </div>
    </form>
  )
}
