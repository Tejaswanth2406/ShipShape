import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function MetricCard({ label, value, detail, icon: Icon, tone = 'navy', to }) {
  const content = (
    <>
      <div className="metric-card__top">
        <span className={`metric-icon metric-icon--${tone}`}><Icon size={19} strokeWidth={1.8} /></span>
        {to && <ArrowUpRight size={15} className="metric-card__arrow" />}
      </div>
      <div className="metric-card__value">{value ?? '—'}</div>
      <div className="metric-card__label">{label}</div>
      {detail && <div className="metric-card__detail">{detail}</div>}
    </>
  )

  if (to) return <Link className="metric-card metric-card--link" to={to}>{content}</Link>
  return <article className="metric-card">{content}</article>
}
