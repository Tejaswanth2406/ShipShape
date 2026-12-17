export default function LoadingState({ label = 'Loading', fullScreen = false }) {
  return (
    <div className={`loading-state${fullScreen ? ' loading-state--screen' : ''}`} role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
