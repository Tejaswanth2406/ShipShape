import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import ErrorState from '../components/common/ErrorState'
import LoadingState from '../components/common/LoadingState'

export default function ProtectedRoute() {
  const { user, loading, restoreError, retryRestore } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingState fullScreen label="Restoring your session" />
  if (restoreError) {
    return (
      <ErrorState
        message="We could not verify your saved session. Check your connection and try again."
        onRetry={retryRestore}
      />
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}
