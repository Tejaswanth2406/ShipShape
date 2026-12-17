import { useCallback } from 'react'
import { ArrowLeft, ExternalLink, Layers3, CircleAlert } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'
import StatusBadge from '../components/common/StatusBadge'
import Button from '../components/common/Button'
import useAsyncData from '../hooks/useAsyncData'
import { serviceApi } from '../services/serviceApi'
import { releaseApi } from '../services/releaseApi'
import { incidentApi } from '../services/incidentApi'
import { getApiErrorMessage } from '../services/apiClient'
import { formatDate } from '../utils/format'

export default function ServiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const loadData = useCallback(async () => {
    const [service, releases, incidents] = await Promise.all([
      serviceApi.get(id),
      releaseApi.list({ service: id, page: 1, limit: 5 }),
      incidentApi.list({ service: id, page: 1, limit: 5 }),
    ])
    return { service, releases, incidents }
  }, [id])
  const { data, loading, error, refresh } = useAsyncData(loadData)

  if (loading && !data) return <LoadingState fullScreen label="Loading service details" />
  if (error) return <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />
  if (!data) return null

  const { service, releases, incidents } = data
  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('/services')}>
        <ArrowLeft size={15} /> Services
      </button>
      <PageHeader
        eyebrow="Service profile"
        title={service.name}
        description={service.description || 'No service description has been added.'}
        actions={<StatusBadge value={service.status} />}
      />

      <div className="detail-grid">
        <Card>
          <div className="card__heading"><h2>Service information</h2></div>
          <dl className="detail-list">
            <div><dt>Owner</dt><dd>{service.owner || 'Unassigned'}</dd></div>
            <div><dt>Slug</dt><dd><code className="inline-code">{service.slug}</code></dd></div>
            <div><dt>Repository</dt><dd>{service.repositoryUrl ? <a href={service.repositoryUrl} className="text-link" target="_blank" rel="noreferrer">Open repository <ExternalLink size={13} /></a> : 'Not provided'}</dd></div>
            <div><dt>Lifecycle</dt><dd>{service.isArchived ? 'Archived; existing records are retained' : service.status}</dd></div>
            <div><dt>Created</dt><dd>{formatDate(service.createdAt)}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDate(service.updatedAt)}</dd></div>
          </dl>
        </Card>
        <Card>
          <div className="card__heading">
            <h2>Related records</h2>
            <span className="muted-copy">Latest 5</span>
          </div>
          <div className="related-stats">
            <Link to={`/releases?service=${id}`}><Layers3 size={17} /><strong>{releases.pagination.total}</strong><span>Releases</span></Link>
            <Link to={`/incidents?service=${id}`}><CircleAlert size={17} /><strong>{incidents.pagination.total}</strong><span>Incidents</span></Link>
          </div>
        </Card>

        <Card>
          <div className="card__heading"><h2>Recent releases</h2><Link className="subtle-link" to={`/releases?service=${id}`}>View all</Link></div>
          {releases.releases.length ? (
            <div className="related-list">
              {releases.releases.map((release) => (
                <Link to={`/releases/${release.id}`} className="related-row" key={release.id}>
                  <span><strong>v{release.version}</strong><small>{formatDate(release.createdAt, { timeStyle: undefined })}</small></span>
                  <StatusBadge value={release.status} />
                </Link>
              ))}
            </div>
          ) : <p className="muted-copy">No releases are associated with this service.</p>}
        </Card>
        <Card>
          <div className="card__heading"><h2>Recent incidents</h2><Link className="subtle-link" to={`/incidents?service=${id}`}>View all</Link></div>
          {incidents.incidents.length ? (
            <div className="related-list">
              {incidents.incidents.map((incident) => (
                <Link to={`/incidents/${incident.id}`} className="related-row" key={incident.id}>
                  <span><strong>{incident.title}</strong><small>{incident.incidentNumber} · {formatDate(incident.createdAt, { timeStyle: undefined })}</small></span>
                  <StatusBadge value={incident.severity} kind="severity" />
                </Link>
              ))}
            </div>
          ) : <p className="muted-copy">No incidents are associated with this service.</p>}
        </Card>
      </div>
      <div className="detail-footer">
        <Button icon={<ArrowLeft size={15} />} onClick={() => navigate('/services')}>Back to services</Button>
      </div>
    </>
  )
}
