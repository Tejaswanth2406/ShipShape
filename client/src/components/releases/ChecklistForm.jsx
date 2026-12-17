import { useState } from 'react'
import Button from '../common/Button'
import FormField from '../common/FormField'

export default function ChecklistForm({ onSubmit, onCancel, submitting }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [required, setRequired] = useState(true)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    try {
      await onSubmit({ title: title.trim(), description: description.trim(), required })
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <FormField label="Check title" htmlFor="check-title">
        <input id="check-title" className="input" value={title} maxLength={200} required onChange={(event) => setTitle(event.target.value)} />
      </FormField>
      <label className="checkbox-field">
        <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />
        <span>This is a required check</span>
      </label>
      <FormField label="Description" htmlFor="check-description">
        <textarea id="check-description" className="textarea" value={description} maxLength={1000} onChange={(event) => setDescription(event.target.value)} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Adding…' : 'Add checklist item'}</Button>
      </div>
    </form>
  )
}
