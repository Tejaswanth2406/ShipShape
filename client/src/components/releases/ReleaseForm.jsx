import { useEffect, useState } from 'react'
import Button from '../common/Button'
import FormField from '../common/FormField'
import LoadingState from '../common/LoadingState'
import { serviceApi } from '../../services/serviceApi'
import { getApiErrorMessage } from '../../services/apiClient'
import { fetchAllPages } from '../../utils/pagination'

export default function ReleaseForm({ initialValue, onSubmit, onCancel, submitting = false }) {
  const [services, setServices] = useState([])
  const [loadingServices, setLoadingServices] = useState(!initialValue)
  const [form, setForm] = useState({
    service: initialValue?.service || '',
    version: initialValue?.version || '',
    description: initialValue?.description || '',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    if (initialValue) return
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
  }, [initialValue])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!initialValue && !form.service) {
      setError('Choose a service for this release.')
      return
    }
    if (!form.version.trim()) {
      setError('Release version is required.')
      return
    }

    try {
      await onSubmit({
        ...(!initialValue ? { service: form.service } : {}),
        version: form.version.trim(),
        description: form.description.trim(),
      })
    } catch (submitError) {
      setError(submitError.message)
    }
  }

  if (loadingServices) return <LoadingState label="Loading services" />

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      {!initialValue && (
        <FormField label="Service" htmlFor="release-service">
          <select id="release-service" className="select select--full" value={form.service} required onChange={(event) => setForm((current) => ({ ...current, service: event.target.value }))}>
            <option value="">Select a service</option>
            {services.map((service) => <option value={service.id} key={service.id}>{service.name} · {service.status}</option>)}
          </select>
        </FormField>
      )}
      <FormField label="Version" htmlFor="release-version">
        <input id="release-version" className="input" value={form.version} maxLength={100} placeholder="2.4.0" required onChange={(event) => setForm((current) => ({ ...current, version: event.target.value }))} />
      </FormField>
      <FormField label="Description" htmlFor="release-description">
        <textarea id="release-description" className="textarea" value={form.description} maxLength={2000} placeholder="Release notes or scope" onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
      </FormField>
      {error && <div className="form-error field--full" role="alert">{error}</div>}
      {!initialValue && services.length === 0 && !error && (
        <div className="form-error field--full" role="alert">Create a service before creating a release.</div>
      )}
      <div className="form-actions field--full">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting || (!initialValue && services.length === 0)}>
          {submitting ? 'Saving…' : initialValue ? 'Save changes' : 'Create release'}
        </Button>
      </div>
    </form>
  )
}
