import { useEffect, useState } from 'react'
import Button from '../common/Button'
import FormField from '../common/FormField'
import LoadingState from '../common/LoadingState'
import { getApiErrorMessage } from '../../services/apiClient'
import { releaseApi } from '../../services/releaseApi'
import { serviceApi } from '../../services/serviceApi'
import { fetchAllPages } from '../../utils/pagination'

export default function IncidentForm({ onSubmit, onCancel, submitting = false }) {
  const [services, setServices] = useState([])
  const [releaseResult, setReleaseResult] = useState(null)
  const [loadingServices, setLoadingServices] = useState(true)
  const [form, setForm] = useState({
    title: '',
    description: '',
    service: '',
    release: '',
    severity: 'medium',
  })
  const [error, setError] = useState('')
  const releases = releaseResult?.serviceId === form.service ? releaseResult.releases : []
  const releaseError = releaseResult?.serviceId === form.service ? releaseResult.error : ''
  const loadingReleases = Boolean(form.service && releaseResult?.serviceId !== form.service)

  useEffect(() => {
    let active = true
    fetchAllPages((params) => serviceApi.list(params))
      .then((result) => {
        if (active) setServices(result)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoadingServices(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!form.service) return undefined

    let active = true
    fetchAllPages((params) => releaseApi.list({ ...params, service: form.service }))
      .then((result) => {
        if (active) setReleaseResult({ serviceId: form.service, releases: result, error: '' })
      })
      .catch((requestError) => {
        if (active) setReleaseResult({
          serviceId: form.service,
          releases: [],
          error: getApiErrorMessage(requestError),
        })
      })
    return () => {
      active = false
    }
  }, [form.service])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        service: form.service,
        ...(form.release ? { release: form.release } : {}),
        severity: form.severity,
      })
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  if (loadingServices) return <LoadingState label="Loading services" />

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      <FormField label="Incident title" htmlFor="incident-title">
        <input id="incident-title" className="input" value={form.title} maxLength={200} required onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} />
      </FormField>
      <FormField label="Severity" htmlFor="incident-severity">
        <select id="incident-severity" className="select" value={form.severity} onChange={(event) => setForm((current) => ({ ...current, severity: event.target.value }))}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </FormField>
      <FormField label="Service" htmlFor="incident-service">
        <select id="incident-service" className="select select--full" value={form.service} required onChange={(event) => setForm((current) => ({ ...current, service: event.target.value, release: '' }))}>
          <option value="">Select a service</option>
          {services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}
        </select>
      </FormField>
      <FormField label="Related release" htmlFor="incident-release" hint="Optional. Only releases belonging to this service are shown.">
        <select id="incident-release" className="select select--full" value={form.release} disabled={!form.service || loadingReleases} onChange={(event) => setForm((current) => ({ ...current, release: event.target.value }))}>
          <option value="">{loadingReleases ? 'Loading releases…' : 'No related release'}</option>
          {releases.map((release) => <option value={release.id} key={release.id}>v{release.version} · {release.status}</option>)}
        </select>
      </FormField>
      <FormField label="Description" htmlFor="incident-description">
        <textarea id="incident-description" className="textarea" value={form.description} maxLength={5000} required placeholder="Describe the impact and what is currently known." onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
      </FormField>
      <p className="field-hint field--full">The backend assigns the reporter, incident number, and initial status. You can assign an owner after reporting.</p>
      {services.length === 0 && !error && <div className="form-error field--full" role="alert">Create a service before reporting an incident.</div>}
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      {releaseError && <div className="form-error field--full" role="alert">Could not load releases: {releaseError}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting || services.length === 0}>{submitting ? 'Reporting…' : 'Report incident'}</Button>
      </div>
    </form>
  )
}

export function IncidentEditForm({ incident, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState({
    title: incident.title,
    description: incident.description,
    severity: incident.severity,
  })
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
      <FormField label="Title" htmlFor="edit-incident-title">
        <input id="edit-incident-title" className="input" value={form.title} maxLength={200} required onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} />
      </FormField>
      <FormField label="Severity" htmlFor="edit-incident-severity">
        <select id="edit-incident-severity" className="select" value={form.severity} onChange={(event) => setForm((current) => ({ ...current, severity: event.target.value }))}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
        </select>
      </FormField>
      <FormField label="Description" htmlFor="edit-incident-description">
        <textarea id="edit-incident-description" className="textarea" value={form.description} maxLength={5000} required onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Saving…' : 'Save changes'}</Button>
      </div>
    </form>
  )
}
