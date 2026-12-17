import { useCallback, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FilePenLine,
  History,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'
import Modal from '../components/common/Modal'
import StatusBadge from '../components/common/StatusBadge'
import ChecklistItemRow from '../components/releases/ChecklistItemRow'
import ChecklistForm from '../components/releases/ChecklistForm'
import BlockerForm from '../components/releases/BlockerForm'
import ReleaseForm from '../components/releases/ReleaseForm'
import useAsyncData from '../hooks/useAsyncData'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { activityApi } from '../services/activityApi'
import { getApiErrorMessage } from '../services/apiClient'
import { releaseApi } from '../services/releaseApi'
import { serviceApi } from '../services/serviceApi'
import { formatDate } from '../utils/format'

const transitions = {
  draft: ['in_progress', 'cancelled'],
  in_progress: ['ready', 'blocked', 'cancelled'],
  blocked: ['in_progress', 'cancelled'],
  ready: ['deployed', 'in_progress', 'cancelled'],
}

function ReadinessPanel({ readiness }) {
  const tone = readiness.status === 'ready'
    ? 'ready'
    : readiness.status === 'blocked'
      ? 'blocked'
      : 'progress'

  return (
    <Card className={`readiness-panel readiness-panel--${tone}`}>
      <div className="card__heading">
        <div>
          <h2>Readiness assessment</h2>
          <p>Calculated and persisted by the ShipShape API</p>
        </div>
        <span className="card-heading-icon"><ShieldCheck size={18} /></span>
      </div>
      <div className="readiness-panel__score">
        <strong>{readiness.score}%</strong>
        <span><StatusBadge value={readiness.status} /></span>
      </div>
      <div className="readiness-bar" role="progressbar" aria-label="Release readiness score" aria-valuenow={readiness.score} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${readiness.score}%` }} />
      </div>
      <p className="readiness-panel__note">
        {readiness.isReady
          ? 'All mandatory checks are clear. A ready transition is available.'
          : 'The score is informational; mandatory checks and critical blockers govern readiness.'}
      </p>
      <div className="readiness-stats">
        <span><strong>{readiness.summary.passedChecks}</strong> passed</span>
        <span><strong>{readiness.summary.pendingChecks}</strong> pending</span>
        <span><strong>{readiness.summary.failedChecks}</strong> failed</span>
        <span><strong>{readiness.summary.criticalBlockers}</strong> critical blockers</span>
      </div>
      <small className="evaluated-at">Evaluated {formatDate(readiness.evaluatedAt)}</small>
    </Card>
  )
}

export default function ReleaseDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const notify = useToast()
  const [modal, setModal] = useState('')
  const [mutating, setMutating] = useState(false)

  const loadData = useCallback(async () => {
    const release = await releaseApi.get(id)
    const [activity, service] = await Promise.all([
      activityApi.list({ entityType: 'release', entityId: id, page: 1, limit: 6 }),
      serviceApi.get(release.service),
    ])
    return { release, activity, service }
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
    } finally {
      setMutating(false)
    }
  }

  if (loading && !data) return <LoadingState fullScreen label="Loading release" />
  if (error) return <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />
  if (!data) return null

  const { release, activity, service } = data
  const canEdit = user?.role === 'admin' || release.createdBy === user?.id
  const terminal = ['deployed', 'cancelled'].includes(release.status)
  const locked = !canEdit || terminal
  const targets = transitions[release.status] || []
  const openBlockers = release.blockers.filter((blocker) => blocker.status === 'open')

  async function submitChecklist(payload) {
    await perform(() => releaseApi.addChecklistItem(id, payload), 'Checklist item added.')
  }

  async function updateChecklistItem(itemId, payload) {
    await perform(() => releaseApi.updateChecklistItem(id, itemId, payload), 'Checklist item updated.')
  }

  async function removeChecklistItem(item) {
    if (!window.confirm(`Remove checklist item “${item.title}”?`)) return
    await perform(() => releaseApi.removeChecklistItem(id, item.id), 'Checklist item removed.')
  }

  async function submitBlocker(payload) {
    await perform(() => releaseApi.addBlocker(id, payload), 'Blocker added.')
  }

  async function resolveBlocker(blocker) {
    if (!window.confirm(`Resolve blocker “${blocker.title}”?`)) return
    await perform(() => releaseApi.resolveBlocker(id, blocker.id), 'Blocker resolved.')
  }

  async function transition(status) {
    if (status === 'ready' && !release.readiness.isReady) return
    if (['deployed', 'cancelled'].includes(status)
      && !window.confirm(`Move this release to ${status.replaceAll('_', ' ')}?`)) return
    await perform(() => releaseApi.transition(id, status), `Release moved to ${status.replaceAll('_', ' ')}.`)
  }

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('/releases')}>
        <ArrowLeft size={15} /> Releases
      </button>
      <PageHeader
        eyebrow={`Release · ${service.name}`}
        title={`Version ${release.version}`}
        description={release.description || 'No release description has been added.'}
        actions={(
          <>
            <StatusBadge value={release.status} />
            {canEdit && !terminal && (
              <Button icon={<FilePenLine size={15} />} onClick={() => setModal('edit')}>Edit release</Button>
            )}
          </>
        )}
      />

      <div className="release-detail-grid">
        <div className="release-detail-main">
          <ReadinessPanel readiness={release.readiness} />
          <Card>
            <div className="card__heading">
              <div><h2>Readiness checklist</h2><p>{release.checklist.length} checks · {release.checklist.filter((item) => item.required).length} required</p></div>
              {canEdit && !terminal && <Button size="small" variant="secondary" icon={<Plus size={14} />} onClick={() => setModal('checklist')}>Add check</Button>}
            </div>
            {release.checklist.length ? (
              <div className="checklist-list">
                {release.checklist.map((item) => (
                  <ChecklistItemRow
                    key={item.id}
                    item={item}
                    locked={locked}
                    onUpdate={updateChecklistItem}
                    onRemove={removeChecklistItem}
                  />
                ))}
              </div>
            ) : (
              <div className="inline-empty">
                <CheckCircle2 size={18} />
                <span>No readiness checks yet. Add the required validations for this release.</span>
              </div>
            )}
          </Card>

          <Card>
            <div className="card__heading">
              <div><h2>Blockers</h2><p>Unresolved risks are visible before transition.</p></div>
              {canEdit && !terminal && <Button size="small" icon={<Plus size={14} />} onClick={() => setModal('blocker')}>Add blocker</Button>}
            </div>
            {release.blockers.length ? (
              <div className="blocker-list">
                {release.blockers.map((blocker) => (
                  <div className={`blocker-row${blocker.status === 'resolved' ? ' blocker-row--resolved' : ''}`} key={blocker.id}>
                    <span className={`blocker-icon blocker-icon--${blocker.severity}`}><CircleAlert size={16} /></span>
                    <div className="blocker-row__main">
                      <div className="blocker-row__title"><strong>{blocker.title}</strong><StatusBadge value={blocker.severity} kind="severity" /></div>
                      {blocker.description && <p>{blocker.description}</p>}
                    </div>
                    {blocker.status === 'open' && canEdit && !terminal
                      ? <Button size="small" onClick={() => resolveBlocker(blocker)}>Resolve</Button>
                      : <StatusBadge value={blocker.status} />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="inline-empty inline-empty--success">
                <CheckCircle2 size={18} />
                <span>No blockers are recorded for this release.</span>
              </div>
            )}
            {openBlockers.length > 0 && <p className="blocker-warning">{openBlockers.length} open blocker{openBlockers.length === 1 ? '' : 's'} remain. Readiness is evaluated by the backend.</p>}
          </Card>
        </div>

        <aside className="release-detail-aside">
          <Card>
            <div className="card__heading"><h2>Lifecycle</h2></div>
            <div className="lifecycle-current"><StatusBadge value={release.status} /><span>Current status</span></div>
            <div className="lifecycle-actions">
              {targets.map((target) => (
                <Button
                  key={target}
                  variant={target === 'deployed' ? 'primary' : target === 'cancelled' ? 'danger-ghost' : 'secondary'}
                  disabled={mutating || (target === 'ready' && !release.readiness.isReady)}
                  onClick={() => transition(target)}
                >
                  {target === 'deployed' ? 'Deploy release' : `Move to ${target.replaceAll('_', ' ')}`}
                </Button>
              ))}
              {targets.includes('ready') && !release.readiness.isReady && (
                <small className="field-hint">Readiness conditions must pass before this release can be marked ready.</small>
              )}
              {terminal && <p className="muted-copy">This release is terminal and can’t be changed.</p>}
            </div>
            {canEdit && !terminal && (
              <Button className="evaluate-button" variant="plain" icon={<RefreshCw size={14} />} disabled={mutating} onClick={() => perform(() => releaseApi.evaluate(id), 'Readiness evaluated.')}>
                Evaluate readiness
              </Button>
            )}
          </Card>

          <Card>
            <div className="card__heading"><h2>Release details</h2></div>
            <dl className="detail-list detail-list--compact">
              <div><dt>Service</dt><dd><Link className="text-link" to={`/services/${service.id}`}>{service.name}</Link>{service.isArchived && <small className="muted-copy">Archived service</small>}</dd></div>
              <div><dt>Created by</dt><dd>{release.createdBy.slice(0, 12)}…</dd></div>
              <div><dt>Created</dt><dd>{formatDate(release.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(release.updatedAt)}</dd></div>
            </dl>
          </Card>

          <Card>
            <div className="card__heading">
              <div><h2>Recent history</h2><p>Recorded release events</p></div>
              <History size={16} className="muted-icon" />
            </div>
            <div className="history-list">
              {activity.activities.length ? activity.activities.map((entry) => (
                <div className="history-entry" key={entry.id}>
                  <span className="history-entry__dot" />
                  <div><strong>{entry.description}</strong><small>{formatDate(entry.createdAt)}</small></div>
                </div>
              )) : <p className="muted-copy">No activity for this release yet.</p>}
            </div>
            <Link className="history-link" to={`/activity?entityType=release&entityId=${id}`}>
              View full activity timeline <Clock3 size={14} />
            </Link>
          </Card>
        </aside>
      </div>

      {modal === 'edit' && (
        <Modal title="Edit release" description="Only release version and description can be changed here." onClose={() => setModal('')}>
          <ReleaseForm
            initialValue={release}
            onSubmit={(payload) => perform(() => releaseApi.update(id, payload), 'Release updated.')}
            onCancel={() => setModal('')}
            submitting={mutating}
          />
        </Modal>
      )}
      {modal === 'checklist' && (
        <Modal title="Add a readiness check" description="Required checks must pass before the release can be marked ready." onClose={() => setModal('')}>
          <ChecklistForm onSubmit={submitChecklist} onCancel={() => setModal('')} submitting={mutating} />
        </Modal>
      )}
      {modal === 'blocker' && (
        <Modal title="Record a blocker" description="Critical open blockers prevent a ready decision." onClose={() => setModal('')}>
          <BlockerForm onSubmit={submitBlocker} onCancel={() => setModal('')} submitting={mutating} />
        </Modal>
      )}
    </>
  )
}
