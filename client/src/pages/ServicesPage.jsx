import { useCallback, useEffect, useState } from 'react'
import { Archive, ArrowUpRight, Boxes, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import DataTable from '../components/common/DataTable'
import EmptyState from '../components/common/EmptyState'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'
import Modal from '../components/common/Modal'
import Pagination from '../components/common/Pagination'
import StatusBadge from '../components/common/StatusBadge'
import ServiceForm from '../components/services/ServiceForm'
import useAsyncData from '../hooks/useAsyncData'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { getApiErrorMessage } from '../services/apiClient'
import { serviceApi } from '../services/serviceApi'
import { formatDate } from '../utils/format'

export default function ServicesPage() {
  const { user } = useAuth()
  const notify = useToast()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [saving, setSaving] = useState(false)
  const [archivingId, setArchivingId] = useState(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const loadData = useCallback(
    () => serviceApi.list({ page, limit: 10, ...(status ? { status } : {}), ...(query ? { search: query } : {}) }),
    [page, status, query],
  )
  const { data, loading, error, refresh } = useAsyncData(loadData)

  async function saveService(payload) {
    setSaving(true)
    try {
      if (modal?.service) {
        await serviceApi.update(modal.service.id, payload)
        notify('Service details updated.')
      } else {
        await serviceApi.create(payload)
        notify('Service created successfully.')
      }
      setModal(null)
      refresh()
    } catch (requestError) {
      throw new Error(getApiErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function archiveService(service) {
    if (!window.confirm(`Archive “${service.name}”? Existing releases and incidents will be preserved, but new records cannot use this service.`)) return
    setArchivingId(service.id)
    try {
      await serviceApi.archive(service.id)
      notify('Service archived. Existing records were preserved.')
      refresh()
    } catch (requestError) {
      notify(getApiErrorMessage(requestError), 'error')
    } finally {
      setArchivingId(null)
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Service',
      render: (service) => (
        <Link className="service-table-name" to={`/services/${service.id}`}>
          <span className="table-icon"><Boxes size={17} /></span>
          <span><strong>{service.name}</strong><small>{service.slug}</small></span>
          <ArrowUpRight size={14} className="row-arrow" />
        </Link>
      ),
    },
    { key: 'owner', label: 'Owner', render: (service) => service.owner || <span className="muted-copy">Unassigned</span> },
    { key: 'status', label: 'Status', render: (service) => <StatusBadge value={service.status} /> },
    { key: 'updatedAt', label: 'Last updated', render: (service) => formatDate(service.updatedAt, { timeStyle: undefined }) },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (service) => (
        <div className="table-actions">
          {!service.isArchived && <Button size="small" onClick={() => setModal({ service })}>Edit</Button>}
          {user?.role === 'admin' && (
            <Button
              size="small"
              variant="danger-ghost"
              icon={<Archive size={14} />}
              disabled={archivingId === service.id || service.isArchived}
              aria-label={`Archive ${service.name}`}
              onClick={() => archiveService(service)}
            >
              {service.isArchived ? 'Archived' : 'Archive'}
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Service catalog"
        title="Services"
        description="Keep ownership, repository details, and operating status in one reliable directory."
        actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setModal({ service: null })}>New service</Button>}
      />

      <div className="filter-bar">
        <div className="filter-search">
          <Search size={16} />
          <input className="input" aria-label="Search services" placeholder="Search services…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <select className="select" aria-label="Filter services by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
        <span className="filter-count">{data?.pagination.total ?? '—'} services</span>
      </div>

      <Card className="table-card">
        {loading && !data && <LoadingState label="Loading services" />}
        {error && <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />}
        {data && !data.services.length && (
          <EmptyState
            title={query || status ? 'No matching services' : 'Your service catalog is ready'}
            description={query || status ? 'Try adjusting the search or status filter.' : 'Add your first service to start tracking releases and incidents.'}
            action={!query && !status && <Button variant="primary" icon={<Plus size={15} />} onClick={() => setModal({ service: null })}>Create service</Button>}
          />
        )}
        {data?.services.length > 0 && (
          <>
            <DataTable columns={columns} rows={data.services} emptyMessage="No services found." />
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {modal && (
        <Modal
          title={modal.service ? 'Edit service' : 'Create a service'}
          description="Service names and URLs are validated by the ShipShape API."
          onClose={() => setModal(null)}
          size="large"
        >
          <ServiceForm
            initialValue={modal.service}
            onSubmit={saveService}
            onCancel={() => setModal(null)}
            submitting={saving}
          />
        </Modal>
      )}
    </>
  )
}
