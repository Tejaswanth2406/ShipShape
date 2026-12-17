import { CircleAlert, RotateCw } from 'lucide-react'

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <CircleAlert size={21} />
      <div>
        <strong>We couldn’t load this data</strong>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="button button--secondary button--small" onClick={onRetry}>
          <RotateCw size={15} /> Retry
        </button>
      )}
    </div>
  )
}
