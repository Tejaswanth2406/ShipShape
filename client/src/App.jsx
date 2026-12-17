import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/useAuth'
import AppShell from './layout/AppShell'
import ProtectedRoute from './routes/ProtectedRoute'
import ErrorState from './components/common/ErrorState'
import LoadingState from './components/common/LoadingState'
import LoginPage from './pages/LoginPage'
import OverviewPage from './pages/OverviewPage'
import ServicesPage from './pages/ServicesPage'
import ServiceDetailPage from './pages/ServiceDetailPage'
import ReleasesPage from './pages/ReleasesPage'
import ReleaseDetailPage from './pages/ReleaseDetailPage'
import IncidentsPage from './pages/IncidentsPage'
import IncidentDetailPage from './pages/IncidentDetailPage'
import ActivityPage from './pages/ActivityPage'
import './App.css'

function LoginRoute() {
  const { user, loading, restoreError, retryRestore } = useAuth()
  if (loading) return <LoadingState fullScreen label="Restoring your session" />
  if (restoreError) {
    return (
      <ErrorState
        message="We could not verify your saved session. Check your connection and try again."
        onRetry={retryRestore}
      />
    )
  }
  return user ? <Navigate to="/" replace /> : <LoginPage />
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<OverviewPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="services/:id" element={<ServiceDetailPage />} />
          <Route path="releases" element={<ReleasesPage />} />
          <Route path="releases/:id" element={<ReleaseDetailPage />} />
          <Route path="incidents" element={<IncidentsPage />} />
          <Route path="incidents/:id" element={<IncidentDetailPage />} />
          <Route path="activity" element={<ActivityPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
