import { useCallback, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FilePenLine,
  History,
  MessageSquareText,
  UserRound,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'
import Modal from '../components/common/Modal'
import StatusBadge from '../components/common/StatusBadge'
import { AssignmentForm, InvestigationNoteForm, ResolutionForm } from '../components/incidents/IncidentActions'
import { IncidentEditForm } from '../components/incidents/IncidentForm'
import useAsyncData from '../hooks/useAsyncData'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { activityApi } from '../services/activityApi'
import { getApiErrorMessage } from '../services/apiClient'
import { incidentApi } from '../services/incidentApi'
import { serviceApi } from '../services/serviceApi'
import { releaseApi } from '../services/releaseApi'
import { formatDate, shortId } from '../utils/format'

const transitions = {
  open: ['investigating'],
  investigating: ['monitoring'],
  monitoring: ['investigating'],
  resolved: ['investigating'],
  closed: [],
}

export default function IncidentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const notify = useToast()
  const [modal, setModal] = useState('')
  const [mutating, setMutating] = useState(false)

  const loadData = useCallback(async () => {
    const incident = await incidentApi.get(id)
    const [activity, service, release] = await Promise.all([
      activityApi.list({ entityType: 'incident', entityId: id, page: 1, limit: 6 }),
      serviceApi.get(incident.service),
      incident.release ? releaseApi.get(incident.release) : Promise.resolve(null),
    ])
    return { incident, activity, service, release }
  }, [id])
  const { data, loading, error, refresh } = useAsyncData(loadData)

  async function perform(action, message) {
    setMutating(true)
    try {
      await action()
      notify(message)
      setModal('')
      refresh()
    } catch (requestError) {
      notify(getApiErrorMessage(requestError), 'error')
      return false
    } finally {
      setMutating(false)
    }
    return true
  }

  if (loading && !data) return <LoadingState fullScreen label="Loading incident" />
  if (error) return <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />
  if (!data) return null

  const { incident, activity, service, release } = data
  const canModify = user?.role === 'admin'
    || incident.reportedBy === user?.id
    || incident.assignedTo === user?.id
  const canAssign = user?.role === 'admin' || incident.reportedBy === user?.id
  const closed = incident.status === 'closed'
  const allowedTargets = transitions[incident.status] || []

  async function addNote(content) {
    const saved = await perform(() => incidentApi.addNote(id, content), 'Investigation note added.')
    if (!saved) throw new Error('The note could not be saved. Please try again.')
  }

  async function transition(status) {
    if (status === 'investigating' && incident.status === 'resolved'
      && !window.confirm('Reopen this incident for a fresh investigation? The previous resolution will be retained in history.')) return
    await perform(() => incidentApi.transition(id, status), `Incident moved to ${status}.`)
  }

  async function resolve(resolution) {
    await perform(() => incidentApi.resolve(id, resolution), 'Incident resolved.')
  }

  async function closeIncident() {
    if (!window.confirm('Close this resolved incident? Closed incidents cannot be changed.')) return
    await perform(() => incidentApi.close(id), 'Incident closed.')
  }

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('/incidents')}>
        <ArrowLeft size={15} /> Incidents
      </button>
      <PageHeader
        eyebrow={incident.incidentNumber}
        title={incident.title}
        description={incident.description}
        actions={(
          <>
            <StatusBadge value={incident.severity} kind="severity" />
            <StatusBadge value={incident.status} />
            {canModify && !closed && <Button icon={<FilePenLine size={15} />} onClick={() => setModal('edit')}>Edit incident</Button>}
          </>
        )}
      />

      <div className="incident-detail-grid">
        <div className="incident-detail-main">
          <Card>
            <div className="card__heading">
              <div><h2>Investigation notes</h2><p>Append-only updates from authorized responders</p></div>
              <MessageSquareText size={17} className="muted-icon" />
            </div>
            {canModify && !closed && <InvestigationNoteForm onSubmit={addNote} />}
            {incident.investigationNotes.length ? (
              <div className="note-list">
                {[...incident.investigationNotes].reverse().map((note) => (
                  <article className="note-item" key={note.id}>
                    <span className="note-item__avatar"><UserRound size={15} /></span>
                    <div className="note-item__content">
                      <div><strong>{shortId(note.author)}</strong><time dateTime={note.createdAt}>{formatDate(note.createdAt)}</time></div>
                      <p>{note.content}</p>
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className="inline-empty"><MessageSquareText size={17} /><span>No investigation notes yet.</span></div>}
          </Card>

          <Card>
            <div className="card__heading"><div><h2>Status history</h2><p>Transitions are recorded by the backend and cannot be removed.</p></div><History size={17} className="muted-icon" /></div>
            <div className="timeline">
              {[...incident.statusHistory].reverse().map((entry) => (
                <div className="timeline-item" key={entry.id}>
                  <span className={`timeline-marker timeline-marker--${entry.toStatus}`} />
                  <div className="timeline-item__body">
                    <div className="timeline-item__top">
                      <strong>{entry.fromStatus ? `${entry.fromStatus.replaceAll('_', ' ')} → ` : ''}{entry.toStatus.replaceAll('_', ' ')}</strong>
                      <time dateTime={entry.changedAt}>{formatDate(entry.changedAt)}</time>
                    </div>
                    {entry.note && <p>{entry.note}</p>}
                    <small>Changed by {shortId(entry.changedBy)}</small>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {incident.resolutionHistory.length > 0 && (
            <Card>
              <div className="card__heading"><div><h2>Previous resolutions</h2><p>Preserved when the incident was reopened</p></div></div>
              <div className="resolution-history">
                {[...incident.resolutionHistory].reverse().map((entry) => (
                  <article key={entry.id}>
                    <p>{entry.resolution}</p>
                    <small>Resolved {formatDate(entry.resolvedAt)} · Reopened {formatDate(entry.reopenedAt)}</small>
                  </article>
                ))}
              </div>
            </Card>
          )}
        </div>

        <aside className="incident-detail-aside">
          <Card>
            <div className="card__heading"><h2>Incident workflow</h2></div>
            <div className="workflow-current"><StatusBadge value={incident.status} /><span>Current status</span></div>
            {!closed && canModify && (
              <div className="workflow-actions">
                {allowedTargets.map((status) => (
                  <Button key={status} onClick={() => transition(status)}>
                    {incident.status === 'resolved' && status === 'investigating' ? 'Reopen incident' : `Move to ${status}`}
                  </Button>
                ))}
                {['investigating', 'monitoring'].includes(incident.status) && (
                  <Button variant="primary" onClick={() => setModal('resolve')}>Resolve incident</Button>
                )}
                {incident.status === 'resolved' && (
                  <Button variant="primary" icon={<CheckCircle2 size={15} />} onClick={closeIncident}>Close incident</Button>
                )}
              </div>
            )}
            {closed && <p className="muted-copy">This incident is closed and immutable.</p>}
          </Card>

          <Card>
            <div className="card__heading"><h2>Ownership</h2><UserRound size={16} className="muted-icon" /></div>
            <dl className="detail-list detail-list--compact">
              <div><dt>Reported by</dt><dd>{shortId(incident.reportedBy)}</dd></div>
              <div><dt>Assigned to</dt><dd>{incident.assignedTo ? shortId(incident.assignedTo) : 'Unassigned'}</dd></div>
            </dl>
            {canAssign && !closed && (
              <Button className="assignment-button" size="small" onClick={() => setModal('assign')}>
                {incident.assignedTo ? 'Change assignee' : 'Assign incident'}
              </Button>
            )}
          </Card>

          <Card>
            <div className="card__heading"><h2>Related records</h2></div>
            <dl className="detail-list detail-list--compact">
              <div><dt>Service</dt><dd><Link className="text-link" to={`/services/${service.id}`}>{service.name}</Link></dd></div>
              {release && <div><dt>Release</dt><dd><Link className="text-link" to={`/releases/${release.id}`}>Version {release.version}</Link></dd></div>}
              <div><dt>Reported</dt><dd>{formatDate(incident.createdAt)}</dd></div>
              {incident.resolvedAt && <div><dt>Resolved</dt><dd>{formatDate(incident.resolvedAt)}</dd></div>}
              {incident.closedAt && <div><dt>Closed</dt><dd>{formatDate(incident.closedAt)}</dd></div>}
            </dl>
          </Card>

          <Card>
            <div className="card__heading"><div><h2>Recent activity</h2><p>Audit events for this incident</p></div><Clock3 size={16} className="muted-icon" /></div>
            <div className="history-list">
              {activity.activities.length ? activity.activities.map((entry) => (
                <div className="history-entry" key={entry.id}>
                  <span className="history-entry__dot" />
                  <div><strong>{entry.description}</strong><small>{formatDate(entry.createdAt)}</small></div>
                </div>
              )) : <p className="muted-copy">No activity for this incident yet.</p>}
            </div>
            <Link className="history-link" to={`/activity?entityType=incident&entityId=${id}`}>
              View full timeline <CircleAlert size={14} />
            </Link>
          </Card>
        </aside>
      </div>

      {modal === 'edit' && (
        <Modal title="Edit incident details" description="Only title, description, and severity can be changed." onClose={() => setModal('')} size="large">
          <IncidentEditForm
            incident={incident}
            onSubmit={(payload) => perform(() => incidentApi.update(id, payload), 'Incident updated.')}
            onCancel={() => setModal('')}
            submitting={mutating}
          />
        </Modal>
      )}
      {modal === 'assign' && (
        <Modal title="Assign incident" description="Only the reporter or an administrator can assign this incident." onClose={() => setModal('')}>
          <AssignmentForm
            currentAssignee={incident.assignedTo}
            onSubmit={(assignedTo) => perform(() => incidentApi.assign(id, assignedTo), assignedTo ? 'Incident assigned.' : 'Incident unassigned.')}
            onCancel={() => setModal('')}
            submitting={mutating}
          />
        </Modal>
      )}
      {modal === 'resolve' && (
        <Modal title="Resolve incident" description="A resolution summary is required. Previous resolutions remain in history when reopened." onClose={() => setModal('')}>
          <ResolutionForm onSubmit={resolve} onCancel={() => setModal('')} submitting={mutating} />
        </Modal>
      )}
    </>
  )
}
