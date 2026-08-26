import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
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
      <span className="rounded-full border border-violet-800 bg-violet-950/60 px-2.5 py-0.5 text-xs text-violet-300">
        Testing mode
      </span>
    )
  }
  if (subscribed) {
    return (
      <span
        className="rounded-full border border-emerald-800 bg-emerald-950/60 px-2.5 py-0.5 text-xs text-emerald-300"
        title={`Active until ${new Date(subscriptionExpiresAt!).toLocaleDateString()}`}
      >
        Pro
      </span>
    )
  }
  if (trialAvailable) {
    return (
      <span className="rounded-full border border-amber-800 bg-amber-950/60 px-2.5 py-0.5 text-xs text-amber-300">
        1 free trial
      </span>
    )
  }
  return (
    <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-400">
      Trial used
    </span>
  )
}

function NavBar() {
  const { user, logout } = useAuth()

  return (
    <nav className="fixed inset-x-0 top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <Link to="/" className="font-bold text-slate-100">
          Attach<span className="text-emerald-400">Match</span>
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {user ? (
            <>
              <Link to="/applications" className="text-slate-300 hover:text-emerald-400">
                Applications
              </Link>
              <Link to="/profile" className="text-slate-300 hover:text-emerald-400">
                Profile
              </Link>
              <PlanBadge />
              <span className="hidden text-slate-400 sm:inline">{user.email}</span>
              <button
                onClick={() => void logout()}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 transition hover:border-slate-500"
              >
                Log out
              </button>
            </>
          ) : (
            <Link to="/login" className="text-slate-300 hover:text-emerald-400">
              Log in
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}

/** Login/signup make no sense when already authenticated — send the user to their apps. */
function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
      </div>
    )
  }
  if (user) return <Navigate to="/applications" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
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
              <RedirectIfAuthed>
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
