import { useState } from 'react'
import Button from '../common/Button'
import FormField from '../common/FormField'

export default function ServiceForm({ initialValue, onSubmit, onCancel, submitting = false }) {
  const [form, setForm] = useState({
    name: initialValue?.name || '',
    description: initialValue?.description || '',
    repositoryUrl: initialValue?.repositoryUrl || '',
    owner: initialValue?.owner || '',
    status: initialValue?.status || 'active',
  })
  const [error, setError] = useState('')

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (form.name.trim().length < 2) {
      setError('Service name must be at least 2 characters.')
      return
    }
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        owner: form.owner.trim(),
        status: form.status,
      }
      if (form.repositoryUrl.trim()) payload.repositoryUrl = form.repositoryUrl.trim()
      await onSubmit(payload)
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <FormField label="Service name" htmlFor="service-name">
        <input id="service-name" className="input" value={form.name} maxLength={120} required onChange={(event) => update('name', event.target.value)} />
      </FormField>
      <FormField label="Team or owner" htmlFor="service-owner">
        <input id="service-owner" className="input" value={form.owner} maxLength={120} placeholder="Platform team" onChange={(event) => update('owner', event.target.value)} />
      </FormField>
      <FormField label="Repository URL" htmlFor="service-repository" hint={initialValue?.repositoryUrl ? 'The API does not support clearing an existing repository URL.' : 'Optional; leave blank if this service has no repository.'}>
        <input id="service-repository" className="input" type="url" value={form.repositoryUrl} maxLength={2048} placeholder="https://github.com/org/repository" onChange={(event) => update('repositoryUrl', event.target.value)} />
      </FormField>
      <FormField label="Status" htmlFor="service-status">
        <select id="service-status" className="select" value={form.status} onChange={(event) => update('status', event.target.value)}>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </FormField>
      <FormField label="Description" htmlFor="service-description">
        <textarea id="service-description" className="textarea" value={form.description} maxLength={2000} placeholder="What does this service do?" onChange={(event) => update('description', event.target.value)} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'Saving…' : initialValue ? 'Save changes' : 'Create service'}
        </Button>
      </div>
    </form>
  )
}
