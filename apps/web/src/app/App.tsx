import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Route, Routes } from 'react-router-dom'
import { OfflineNotice } from '../components/OfflineNotice'
import { api, ApiError } from '../lib/api'
import { ErrorBoundary } from './ErrorBoundary'
import { BillingPage } from '../features/billing/BillingPage'
import { AuthPage } from '../features/auth/AuthPage'
import { LabPage } from '../features/lab/LabPage'
import { SubjectPage } from '../features/subject/SubjectPage'
import { SchoolAdminPage } from '../features/school-admin/SchoolAdminPage'
import { useSession } from '../store/session'

function RequireAuth({ children }: { children: ReactNode }) {
  const token = useSession((state) => state.token)
  const isGuest = useSession((state) => state.isGuest)
  if (!token && !isGuest) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireSchoolAdmin({ children }: { children: ReactNode }) {
  const user = useSession((state) => state.user)
  const token = useSession((state) => state.token)
  if (!token) return <Navigate to="/login" replace />
  if (user?.role !== 'admin' || !user.schoolName) return <Navigate to="/subjects" replace />
  return <>{children}</>
}

const ACCESS_CACHE_KEY = 'bz.access-cache'
const ACCESS_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000

function readCachedAccess(): boolean | null {
  try {
    const raw = localStorage.getItem(ACCESS_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { hasAccess?: boolean; at?: number }
    if (typeof parsed.hasAccess !== 'boolean' || typeof parsed.at !== 'number') return null
    if (Date.now() - parsed.at > ACCESS_CACHE_TTL_MS) return null
    return parsed.hasAccess
  } catch {
    return null
  }
}

function cacheAccess(hasAccess: boolean): void {
  try {
    localStorage.setItem(ACCESS_CACHE_KEY, JSON.stringify({ hasAccess, at: Date.now() }))
  } catch {
    // Storage can be unavailable (private mode / quota); caching is optional.
  }
}

function RequireAccess({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const token = useSession((state) => state.token)
  const isGuest = useSession((state) => state.isGuest)
  const [hasAccess, setHasAccess] = useState<boolean | null>(isGuest ? true : null)

  useEffect(() => {
    let active = true
    if (isGuest) {
      setHasAccess(true)
      return () => {
        active = false
      }
    }
    if (!token) {
      setHasAccess(false)
      return () => {
        active = false
      }
    }

    setHasAccess(null)
    void api
      .getBillingStatus()
      .then((status) => {
        if (!active) return
        cacheAccess(status.hasAccess)
        setHasAccess(status.hasAccess)
      })
      .catch((error: unknown) => {
        if (!active) return
        // A network failure (status 0) or a server outage must not bounce a
        // signed-in user to the payment screen, which itself needs the network.
        // Fall back to the last known entitlement, and let signed-in users keep
        // working while the server is unreachable.
        if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
          setHasAccess(readCachedAccess() ?? true)
          return
        }
        setHasAccess(false)
      })
    return () => {
      active = false
    }
  }, [token, isGuest])

  if (!token && !isGuest) return <Navigate to="/login" replace />
  if (hasAccess === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5ff] text-sm text-[#6470a3]">
        {t('common.loading')}
      </div>
    )
  }
  if (!hasAccess) return <Navigate to="/subscribe" replace />
  return <>{children}</>
}

export function App() {
  const token = useSession((state) => state.token)
  const isGuest = useSession((state) => state.isGuest)
  const hasSession = Boolean(token || isGuest)

  return (
    <ErrorBoundary>
      <OfflineNotice />
      <Routes>
        <Route path="/login" element={hasSession ? <Navigate to="/subjects" replace /> : <AuthPage />} />
        <Route
          path="/subscribe"
          element={
            isGuest ? <Navigate to="/subjects" replace /> : token ? <BillingPage /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/school-admin"
          element={
            <RequireSchoolAdmin>
              <SchoolAdminPage />
            </RequireSchoolAdmin>
          }
        />
        <Route
          path="/subjects"
          element={
            <RequireAuth>
              <RequireAccess>
                <SubjectPage />
              </RequireAccess>
            </RequireAuth>
          }
        />
        <Route
          path="/lab/:subject"
          element={
            <RequireAuth>
              <RequireAccess>
                <LabPage />
              </RequireAccess>
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to={hasSession ? '/subjects' : '/login'} replace />} />
      </Routes>
    </ErrorBoundary>
  )
}
