import type { ReactNode } from 'react'
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { getAccess } from './lib/access'
import ErrorBoundary from './components/ErrorBoundary'
import ProtectedRoute from './components/ProtectedRoute'
import ApplicationDetail from './pages/ApplicationDetail'
import Applications from './pages/Applications'
import Home from './pages/Home'
import Login from './pages/Login'
import NewApplication from './pages/NewApplication'
import NotFound from './pages/NotFound'
import Profile from './pages/Profile'
import Signup from './pages/Signup'

function PlanBadge() {
  const { user } = useAuth()
  if (!user) return null
  const { subscribed, trialAvailable, testing, subscriptionExpiresAt } = {
    ...getAccess(user),
    subscriptionExpiresAt: user.subscriptionExpiresAt,
  }

  if (testing) {
    return (
      <span className="rounded-full border border-violet-200 bg-violet-50/60 px-2.5 py-0.5 text-xs text-violet-800">
        Testing mode
      </span>
    )
  }
  if (subscribed) {
    return (
      <span
        className="rounded-full border border-emerald-200 bg-emerald-50/60 px-2.5 py-0.5 text-xs text-emerald-800"
        title={`Active until ${new Date(subscriptionExpiresAt!).toLocaleDateString()}`}
      >
        Pro
      </span>
    )
  }
  if (trialAvailable) {
    return (
      <span className="rounded-full border border-amber-200 bg-amber-50/60 px-2.5 py-0.5 text-xs text-amber-900">
        1 free trial
      </span>
    )
  }
  return (
    <span className="rounded-full border border-line-strong bg-panel px-2.5 py-0.5 text-xs text-muted">
      Trial used
    </span>
  )
}

function NavBar() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()

  return (
    <header className="site-header">
      <div className="site-width header-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true"><i /><i /></span>
          <span>AttachMatch</span>
        </Link>
        {user ? (
          <>
            <nav className="main-nav" aria-label="Workspace">
              <NavLink to="/applications">Applications</NavLink>
              <NavLink to="/profile">Base CV</NavLink>
            </nav>
            <div className="header-actions">
              <PlanBadge />
              <button type="button" onClick={() => void logout()} className="button button-secondary">
                Log out
              </button>
            </div>
          </>
        ) : (
          <>
            {pathname === '/' && (
              <nav className="main-nav public-nav" aria-label="Product">
                <a href="#how-it-works">How it works</a>
                <a href="#pricing">Pricing</a>
              </nav>
            )}
            <div className="header-actions">
              <Link to="/login" className="login-link">Log in</Link>
              <Link to="/signup" className="button button-primary">Get started</Link>
            </div>
          </>
        )}
      </div>
    </header>
  )
}

function RedirectIfAuthed({ children, signup = false }: { children: ReactNode; signup?: boolean }) {
  const { user, loading } = useAuth()
  const { state } = useLocation()
  const from = (state as { from?: string } | null)?.from

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      </div>
    )
  }
  if (user) return <Navigate to={signup ? '/profile' : (from ?? '/applications')} replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-lg focus:bg-panel focus:p-3">
        Skip to content
      </a>
      <NavBar />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/login"
            element={
              <RedirectIfAuthed>
                <Login />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/signup"
            element={
              <RedirectIfAuthed signup>
                <Signup />
              </RedirectIfAuthed>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications"
            element={
              <ProtectedRoute>
                <Applications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications/new"
            element={
              <ProtectedRoute>
                <NewApplication />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications/:id"
            element={
              <ProtectedRoute>
                <ApplicationDetail />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
