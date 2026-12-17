import { useCallback, useState } from 'react'
import { Activity, ArrowUpRight, Boxes, CircleAlert, Layers3, UserRound } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'
import Pagination from '../components/common/Pagination'
import useAsyncData from '../hooks/useAsyncData'
import { activityApi } from '../services/activityApi'
import { getApiErrorMessage } from '../services/apiClient'
import { formatDate, shortId } from '../utils/format'

const actions = [
  'auth.registered',
  'auth.logged_in',
  'service.created',
  'service.updated',
  'service.archived',
  'service.deleted',
  'release.created',
  'release.updated',
  'release.checklist_updated',
  'release.evaluated',
  'release.status_changed',
  'release.deployed',
  'incident.created',
  'incident.updated',
  'incident.assigned',
  'incident.status_changed',
  'incident.note_added',
  'incident.resolved',
  'incident.closed',
]

const entityIcons = {
  user: UserRound,
  service: Boxes,
  release: Layers3,
  incident: CircleAlert,
}

function relatedEntityLink(entry) {
  const routes = {
    service: 'services',
    release: 'releases',
    incident: 'incidents',
  }
  const route = routes[entry.entityType]
  return route ? `/${route}/${entry.entityId}` : null
}

function formatMetadataValue(value) {
  if (value === null) return 'None'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.join(', ')
  return String(value)
}

export default function ActivityPage() {
  const [searchParams] = useSearchParams()
  const [draft, setDraft] = useState({
    action: searchParams.get('action') || '',
    entityType: searchParams.get('entityType') || '',
    entityId: searchParams.get('entityId') || '',
    actor: '',
    startDate: '',
    endDate: '',
  })
  const [filters, setFilters] = useState({
    action: searchParams.get('action') || '',
    entityType: searchParams.get('entityType') || '',
    entityId: searchParams.get('entityId') || '',
    actor: '',
    startDate: '',
    endDate: '',
  })
  const [page, setPage] = useState(1)

  const loadData = useCallback(() => {
    const params = { page, limit: 15 }
    if (filters.action) params.action = filters.action
    if (filters.entityType) params.entityType = filters.entityType
    if (filters.entityId) params.entityId = filters.entityId.trim()
    if (filters.actor) params.actor = filters.actor.trim()
    if (filters.startDate) params.startDate = new Date(filters.startDate).toISOString()
    if (filters.endDate) params.endDate = new Date(filters.endDate).toISOString()
    return activityApi.list(params)
  }, [page, filters])
  const { data, loading, error, refresh } = useAsyncData(loadData)

  function applyFilters(event) {
    event.preventDefault()
    setPage(1)
    setFilters({ ...draft })
  }

  function resetFilters() {
    const empty = { action: '', entityType: '', entityId: '', actor: '', startDate: '', endDate: '' }
    setDraft(empty)
    setFilters(empty)
    setPage(1)
  }

  return (
    <>
      <PageHeader
        eyebrow="Audit trail"
        title="Activity"
        description="A chronological record of successful changes across authentication, services, releases, and incidents."
      />

      <Card className="activity-filter-card">
        <form className="activity-filters" onSubmit={applyFilters}>
          <label className="field">
            <span>Event</span>
            <select className="select select--full" value={draft.action} onChange={(event) => setDraft((current) => ({ ...current, action: event.target.value }))}>
              <option value="">All events</option>
              {actions.map((action) => <option value={action} key={action}>{action}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Entity type</span>
            <select className="select select--full" value={draft.entityType} onChange={(event) => setDraft((current) => ({ ...current, entityType: event.target.value }))}>
              <option value="">All entities</option>
              <option value="user">User</option>
              <option value="service">Service</option>
              <option value="release">Release</option>
              <option value="incident">Incident</option>
            </select>
          </label>
          <label className="field">
            <span>Entity ID</span>
            <input className="input" value={draft.entityId} maxLength={24} placeholder="Optional ObjectId" onChange={(event) => setDraft((current) => ({ ...current, entityId: event.target.value }))} />
          </label>
          <label className="field">
            <span>Actor ID</span>
            <input className="input" value={draft.actor} maxLength={24} placeholder="Optional user ObjectId" onChange={(event) => setDraft((current) => ({ ...current, actor: event.target.value }))} />
          </label>
          <label className="field">
            <span>From</span>
            <input className="input" type="datetime-local" value={draft.startDate} onChange={(event) => setDraft((current) => ({ ...current, startDate: event.target.value }))} />
          </label>
          <label className="field">
            <span>To</span>
            <input className="input" type="datetime-local" value={draft.endDate} onChange={(event) => setDraft((current) => ({ ...current, endDate: event.target.value }))} />
          </label>
          <div className="activity-filters__actions">
            <button type="button" className="button button--plain" onClick={resetFilters}>Reset</button>
            <button type="submit" className="button button--primary">Apply filters</button>
          </div>
        </form>
      </Card>

      <Card className="activity-timeline-card">
        <div className="card__heading">
          <div><h2>Timeline</h2><p>{data ? `${data.pagination.total} events` : 'Most recent first'}</p></div>
          <Activity size={17} className="muted-icon" />
        </div>
        {loading && !data && <LoadingState label="Loading activity" />}
        {error && <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />}
        {data && !data.activities.length && (
          <EmptyState title="No activity matches these filters" description="Adjust the event type, entity, actor, or date range." />
        )}
        {data?.activities.length > 0 && (
          <>
            <div className="activity-timeline">
              {data.activities.map((entry) => {
                const Icon = entityIcons[entry.entityType] || Activity
                const entityHref = relatedEntityLink(entry)
                return (
                  <article className="activity-item" key={entry.id}>
                    <div className={`activity-item__icon activity-item__icon--${entry.entityType}`}><Icon size={16} /></div>
                    <span className="activity-item__line" />
                    <div className="activity-item__content">
                      <div className="activity-item__header">
                        <div>
                          <span className="activity-action">{entry.action}</span>
                          <h3>{entry.description}</h3>
                        </div>
                        <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                      </div>
                      <div className="activity-item__meta">
                        {entityHref
                          ? <Link to={entityHref} className="activity-entity">{entry.entityName}<ArrowUpRight size={13} /></Link>
                          : <span className="activity-entity">{entry.entityName}</span>}
                        <span className="activity-meta-separator">·</span>
                        <span>{entry.entityType}</span>
                        <span className="activity-meta-separator">·</span>
                        <span>Actor {entry.actor ? shortId(entry.actor) : 'System'}</span>
                      </div>
                      {Object.keys(entry.metadata || {}).length > 0 && (
                        <div className="metadata-chips">
                          {Object.entries(entry.metadata).map(([key, value]) => (
                            <span key={key}><b>{key.replaceAll(/([A-Z])/g, ' $1').replaceAll('_', ' ')}</b> {formatMetadataValue(value)}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>
    </>
  )
}
