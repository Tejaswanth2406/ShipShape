import { useCallback, useEffect, useState } from 'react'
import { Layers3, Plus, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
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
import ReleaseForm from '../components/releases/ReleaseForm'
import useAsyncData from '../hooks/useAsyncData'
import { useToast } from '../context/useToast'
import { getApiErrorMessage } from '../services/apiClient'
import { releaseApi } from '../services/releaseApi'
import { serviceApi } from '../services/serviceApi'
import { formatDate } from '../utils/format'

const releaseStatuses = ['draft', 'in_progress', 'ready', 'blocked', 'deployed', 'cancelled']

export default function ReleasesPage() {
  const notify = useToast()
  const [searchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [service, setService] = useState(searchParams.get('service') || '')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [services, setServices] = useState([])
  const [servicesError, setServicesError] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    serviceApi.list({ page: 1, limit: 100 })
      .then((result) => {
        if (active) setServices(result.services)
      })
      .catch((requestError) => {
        if (active) setServicesError(requestError)
      })
    return () => {
      active = false
    }
  }, [])

  const loadData = useCallback(
    () => releaseApi.list({
      page,
      limit: 10,
      ...(status ? { status } : {}),
      ...(service ? { service } : {}),
      ...(query ? { search: query } : {}),
    }),
    [page, status, service, query],
  )
  const { data, loading, error, refresh } = useAsyncData(loadData)

  async function createRelease(payload) {
    setSaving(true)
    try {
      await releaseApi.create(payload)
      notify('Release created successfully.')
      setModalOpen(false)
      refresh()
    } catch (requestError) {
      throw new Error(getApiErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    {
      key: 'version',
      label: 'Release',
      render: (release) => (
        <Link className="release-table-name" to={`/releases/${release.id}`}>
          <span className="table-icon"><Layers3 size={16} /></span>
          <span><strong>v{release.version}</strong><small>{release.description || 'No release notes'}</small></span>
        </Link>
      ),
    },
    {
      key: 'readiness',
      label: 'Readiness',
      render: (release) => (
        <div className="readiness-cell">
          <span className="readiness-cell__track"><span style={{ width: `${release.readiness.score}%` }} /></span>
          <strong>{release.readiness.score}%</strong>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (release) => <StatusBadge value={release.status} /> },
    { key: 'createdAt', label: 'Created', render: (release) => formatDate(release.createdAt, { timeStyle: undefined }) },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Delivery pipeline"
        title="Releases"
        description="Review readiness signals, checklist progress, and blockers before a release moves forward."
        actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>New release</Button>}
      />
      <div className="filter-bar">
        <div className="filter-search">
          <Search size={16} />
          <input className="input" aria-label="Search releases" placeholder="Search versions and descriptions…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <select className="select" aria-label="Filter releases by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">All statuses</option>
          {releaseStatuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
        </select>
        <select className="select" aria-label="Filter releases by service" value={service} onChange={(event) => { setService(event.target.value); setPage(1) }}>
          <option value="">All services</option>
          {services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <span className="filter-count">{data?.pagination.total ?? '—'} releases</span>
      </div>

      {servicesError && <ErrorState message={`Could not load service filters: ${getApiErrorMessage(servicesError)}`} />}
      <Card className="table-card">
        {loading && !data && <LoadingState label="Loading releases" />}
        {error && <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />}
        {data && !data.releases.length && (
          <EmptyState
            title={query || status || service ? 'No matching releases' : 'No releases yet'}
            description={query || status || service ? 'Try another filter or search term.' : 'Create a release to track readiness and launch blockers.'}
            action={!query && !status && !service && <Button variant="primary" icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>Create release</Button>}
          />
        )}
        {data?.releases.length > 0 && (
          <>
            <DataTable columns={columns} rows={data.releases} />
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {modalOpen && (
        <Modal title="Create a release" description="Readiness is initialized and evaluated by the backend." onClose={() => setModalOpen(false)}>
          <ReleaseForm onSubmit={createRelease} onCancel={() => setModalOpen(false)} submitting={saving} />
        </Modal>
      )}
    </>
  )
}
