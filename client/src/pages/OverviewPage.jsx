import { useCallback } from 'react'
import { Activity, AlertTriangle, Boxes, CircleAlert, Layers3, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import MetricCard from '../components/common/MetricCard'
import Card from '../components/common/Card'
import LoadingState from '../components/common/LoadingState'
import ErrorState from '../components/common/ErrorState'
import StatusBadge from '../components/common/StatusBadge'
import { serviceApi } from '../services/serviceApi'
import { releaseApi } from '../services/releaseApi'
import { incidentApi } from '../services/incidentApi'
import { activityApi } from '../services/activityApi'
import useAsyncData from '../hooks/useAsyncData'
import { formatDate } from '../utils/format'
import { getApiErrorMessage } from '../services/apiClient'

async function getCount(fetchPage, params = {}) {
  const result = await fetchPage({ ...params, page: 1, limit: 1 })
  return result.pagination.total
}

function activityVerb(action) {
  return action?.replaceAll('.', ' ').replaceAll('_', ' ') || 'updated'
}

function OverviewContent({ data }) {
  const latestReleases = data.latestReleases.releases
  const criticalBlockers = latestReleases.reduce((count, release) => (
    count + release.blockers.filter((blocker) => (
      blocker.severity === 'critical' && blocker.status === 'open'
    )).length
  ), 0)
  const activeIncidents = data.openIncidents + data.investigatingIncidents + data.monitoringIncidents
  const readinessAverage = latestReleases.length
    ? Math.round(latestReleases.reduce((sum, release) => sum + release.readiness.score, 0) / latestReleases.length)
    : null

  return (
    <>
      <div className="metric-grid">
        <MetricCard
          label="Active services"
          value={data.activeServices}
          detail={`${data.archivedServices} archived`}
          icon={Boxes}
          tone="navy"
          to="/services"
        />
        <MetricCard
          label="Active incidents"
          value={activeIncidents}
          detail="Open, investigating, or monitoring"
          icon={CircleAlert}
          tone="red"
          to="/incidents"
        />
        <MetricCard
          label="Releases in progress"
          value={data.releasesInProgress}
          detail="Current lifecycle status"
          icon={Layers3}
          tone="blue"
          to="/releases?status=in_progress"
        />
        <MetricCard
          label="Critical blockers"
          value={criticalBlockers}
          detail={`Across ${latestReleases.length} most recent releases`}
          icon={AlertTriangle}
          tone="amber"
          to="/releases?status=blocked"
        />
      </div>

      <div className="overview-grid">
        <Card className="overview-readiness">
          <div className="card__heading">
            <div>
              <h2>Release readiness</h2>
              <p>Backend readiness scores for the latest releases</p>
            </div>
            <span className="card-heading-icon"><Sparkles size={17} /></span>
          </div>
          <div className="readiness-summary">
            <div className="readiness-summary__score">
              <strong>{readinessAverage === null ? '—' : `${readinessAverage}%`}</strong>
              <span>Average score</span>
            </div>
            <div className="readiness-summary__meta">
              <span>Based on <strong>{latestReleases.length}</strong> recent releases</span>
              <Link to="/releases">View all releases <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <div className="mini-release-list">
            {latestReleases.length ? latestReleases.slice(0, 4).map((release) => (
              <Link to={`/releases/${release.id}`} className="mini-release" key={release.id}>
                <span className={`mini-release__progress mini-release__progress--${release.readiness.status}`} />
                <span className="mini-release__name">
                  <strong>v{release.version}</strong>
                  <small>{release.service.slice(0, 8)} · {release.readiness.score}% ready</small>
                </span>
                <StatusBadge value={release.status} />
              </Link>
            )) : <p className="muted-copy">No releases have been created yet.</p>}
          </div>
        </Card>

        <Card>
          <div className="card__heading">
            <div>
              <h2>Service portfolio</h2>
              <p>Current service record statuses</p>
            </div>
            <Link className="subtle-link" to="/services">Manage</Link>
          </div>
          <div className="portfolio-stats">
            <div>
              <span className="portfolio-dot portfolio-dot--active" />
              <span>Active</span>
              <strong>{data.activeServices}</strong>
            </div>
            <div>
              <span className="portfolio-dot portfolio-dot--archived" />
              <span>Archived</span>
              <strong>{data.archivedServices}</strong>
            </div>
          </div>
          <div className="portfolio-footnote">
            <Activity size={15} />
            <span>The API exposes service status, not live health checks.</span>
          </div>
        </Card>

        <Card className="overview-activity">
          <div className="card__heading">
            <div>
              <h2>Recent activity</h2>
              <p>Latest recorded changes across your workspace</p>
            </div>
            <Link className="subtle-link" to="/activity">View timeline</Link>
          </div>
          <div className="activity-preview">
            {data.activity.activities.length ? data.activity.activities.slice(0, 5).map((entry) => (
              <div className="activity-preview__item" key={entry.id}>
                <span className={`activity-dot activity-dot--${entry.entityType}`} />
                <div className="activity-preview__copy">
                  <strong>{entry.entityName}</strong>
                  <span>{entry.description || activityVerb(entry.action)}</span>
                </div>
                <time dateTime={entry.createdAt}>{formatDate(entry.createdAt, { timeStyle: undefined })}</time>
              </div>
            )) : <p className="muted-copy">No activity has been recorded yet.</p>}
          </div>
        </Card>

        <Card className="overview-incidents">
          <div className="card__heading">
            <div>
              <h2>Latest incidents</h2>
              <p>Most recently reported issues</p>
            </div>
            <Link className="subtle-link" to="/incidents">View incidents</Link>
          </div>
          <div className="latest-incident-list">
            {data.latestIncidents.incidents.length ? data.latestIncidents.incidents.slice(0, 4).map((incident) => (
              <Link to={`/incidents/${incident.id}`} className="latest-incident" key={incident.id}>
                <span className={`incident-severity-mark incident-severity-mark--${incident.severity}`} />
                <span className="latest-incident__copy">
                  <strong>{incident.title}</strong>
                  <small>{incident.incidentNumber} · {formatDate(incident.createdAt, { timeStyle: undefined })}</small>
                </span>
                <StatusBadge value={incident.severity} kind="severity" />
              </Link>
            )) : <p className="muted-copy">No incidents have been reported.</p>}
          </div>
        </Card>
      </div>
    </>
  )
}

export default function OverviewPage() {
  const loadData = useCallback(async () => {
    const [
      activeServices,
      archivedServices,
      releasesInProgress,
      openIncidents,
      investigatingIncidents,
      monitoringIncidents,
      latestReleases,
      latestIncidents,
      activity,
    ] = await Promise.all([
      getCount(serviceApi.list, { status: 'active' }),
      getCount(serviceApi.list, { status: 'archived' }),
      getCount(releaseApi.list, { status: 'in_progress' }),
      getCount(incidentApi.list, { status: 'open' }),
      getCount(incidentApi.list, { status: 'investigating' }),
      getCount(incidentApi.list, { status: 'monitoring' }),
      releaseApi.list({ page: 1, limit: 5 }),
      incidentApi.list({ page: 1, limit: 4 }),
      activityApi.list({ page: 1, limit: 5 }),
    ])
    return {
      activeServices,
      archivedServices,
      releasesInProgress,
      openIncidents,
      investigatingIncidents,
      monitoringIncidents,
      latestReleases,
      latestIncidents,
      activity,
    }
  }, [])
  const { data, loading, error, refresh } = useAsyncData(loadData)

  return (
    <>
      <PageHeader
        eyebrow="Your operations at a glance"
        title="Overview"
        description="A clear view of release readiness, service ownership, and current incidents."
      />
      {loading && !data && <LoadingState label="Loading your workspace" />}
      {error && <ErrorState message={getApiErrorMessage(error)} onRetry={refresh} />}
      {data && <OverviewContent data={data} />}
    </>
  )
}
