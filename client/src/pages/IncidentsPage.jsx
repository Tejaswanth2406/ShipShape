import { useCallback, useEffect, useState } from 'react'
import { Plus, Search } from 'lucide-react'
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
import IncidentForm from '../components/incidents/IncidentForm'
import useAsyncData from '../hooks/useAsyncData'
import { useToast } from '../context/useToast'
import { incidentApi } from '../services/incidentApi'
import { serviceApi } from '../services/serviceApi'
import { getApiErrorMessage } from '../services/apiClient'
import { formatDate } from '../utils/format'
import { fetchAllPages } from '../utils/pagination'

const incidentStatuses = ['open', 'investigating', 'monitoring', 'resolved', 'closed']
const severities = ['critical', 'high', 'medium', 'low']

export default function IncidentsPage() {
  const notify = useToast()
  const [searchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [severity, setSeverity] = useState('')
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
    fetchAllPages((params) => serviceApi.list(params))
      .then((result) => {
        if (active) setServices(result)
      })
      .catch((requestError) => {
        if (active) setServicesError(requestError)
      })
    return () => {
      active = false
    }
  }, [])

  const serviceNames = Object.fromEntries(services.map((item) => [item.id, item.name]))
  const loadData = useCallback(
    () => incidentApi.list({
      page,
      limit: 10,
      ...(status ? { status } : {}),
      ...(severity ? { severity } : {}),
      ...(service ? { service } : {}),
      ...(query ? { search: query } : {}),
    }),
    [page, status, severity, service, query],
  )
  const { data, loading, error, refresh } = useAsyncData(loadData)

  async function reportIncident(payload) {
    setSaving(true)
    try {
      await incidentApi.create(payload)
      notify('Incident reported successfully.')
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
      key: 'incidentNumber',
      label: 'Incident',
      render: (incident) => (
        <Link className="incident-table-name" to={`/incidents/${incident.id}`}>
          <span className={`incident-severity-mark incident-severity-mark--${incident.severity}`} />
          <span><strong>{incident.title}</strong><small>{incident.incidentNumber}</small></span>
        </Link>
      ),
    },
    { key: 'service', label: 'Service', render: (incident) => serviceNames[incident.service] || `${incident.service.slice(0, 8)}…` },
    { key: 'severity', label: 'Severity', render: (incident) => <StatusBadge value={incident.severity} kind="severity" /> },
    { key: 'status', label: 'Status', render: (incident) => <StatusBadge value={incident.status} /> },
    { key: 'createdAt', label: 'Reported', render: (incident) => formatDate(incident.createdAt, { timeStyle: undefined }) },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Response center"
        title="Incidents"
        description="Track impact, investigation ownership, and resolution history from first report to closure."
        actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>Report incident</Button>}
      />
      <div className="filter-bar">
        <div className="filter-search">
          <Search size={16} />
          <input className="input" aria-label="Search incidents" placeholder="Search title, description, or incident ID…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <select className="select" aria-label="Filter incidents by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">All statuses</option>
          {incidentStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <select className="select" aria-label="Filter incidents by severity" value={severity} onChange={(event) => { setSeverity(event.target.value); setPage(1) }}>
          <option value="">All severities</option>
          {severities.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <select className="select" aria-label="Filter incidents by service" value={service} onChange={(event) => { setService(event.target.value); setPage(1) }}>
          <option value="">All services</option>
          {services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <span className="filter-count">{data?.pagination.total ?? '—'} incidents</span>
      </div>

      {servicesError && <ErrorState message={`Could not load service filters: ${getApiErrorMessage(servicesError)}`} />}
      <Card className="table-card">
        {loading && !data && <LoadingState label="Loading incidents" />}
        {error && <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />}
        {data && !data.incidents.length && (
          <EmptyState
            title={query || status || severity || service ? 'No matching incidents' : 'No incidents reported'}
            description={query || status || severity || service ? 'Try broadening your filters.' : 'Report an incident to begin a tracked investigation.'}
            action={!query && !status && !severity && !service && <Button variant="primary" icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>Report incident</Button>}
          />
        )}
        {data?.incidents.length > 0 && (
          <>
            <DataTable columns={columns} rows={data.incidents} />
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {modalOpen && (
        <Modal title="Report an incident" description="The reporting user and incident number are assigned by the backend." onClose={() => setModalOpen(false)} size="large">
          <IncidentForm onSubmit={reportIncident} onCancel={() => setModalOpen(false)} submitting={saving} />
        </Modal>
      )}
    </>
  )
}
