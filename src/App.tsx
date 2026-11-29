import { BrowserRouter, HashRouter, Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AgentProvider } from './lib/AgentProvider'
import { AuthProvider } from './lib/AuthProvider'
import { LanguageProvider } from './lib/LanguageProvider'
import { ApplicationDetailPage } from './pages/ApplicationDetailPage'
import { AssistantPage } from './pages/AssistantPage'
import { DashboardPage } from './pages/DashboardPage'
import { DiscoveryPage } from './pages/DiscoveryPage'
import { FeatureLabPage } from './pages/FeatureLabPage'
import { FormFillerPage } from './pages/FormFillerPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { MobileSetupPage } from './pages/MobileSetupPage'
import { ProfilePage } from './pages/ProfilePage'
import { RecoveryLabPage } from './pages/RecoveryLabPage'
import { RegisterPage } from './pages/RegisterPage'
import { ScannerPage } from './pages/ScannerPage'

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-muted">That page does not exist. Return home and choose a workspace.</p>
      <Link to="/" className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white">
        Back home
      </Link>
    </div>
  )
}

const Router = import.meta.env.VITE_DEMO_MODE === '1' ? HashRouter : BrowserRouter

export default function App() {
  return (
    <Router>
      <LanguageProvider>
        <AuthProvider>
          <AgentProvider>
            <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/applications" element={<DiscoveryPage />} />
              <Route path="/applications/:id" element={<ApplicationDetailPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/scanner" element={<ScannerPage />} />
              <Route path="/forms" element={<FormFillerPage />} />
              <Route path="/features" element={<FeatureLabPage />} />
              <Route path="/recovery" element={<RecoveryLabPage />} />
              <Route path="/mobile" element={<MobileSetupPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
            </Routes>
          </AgentProvider>
        </AuthProvider>

      </LanguageProvider>
    </Router>
  )
}
