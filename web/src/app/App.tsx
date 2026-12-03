import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Route, Routes } from 'react-router-dom'
import { api } from '../lib/api'
import { BillingPage } from '../features/billing/BillingPage'
import { AuthPage } from '../features/auth/AuthPage'
import { LabPage } from '../features/lab/LabPage'
import { SubjectPage } from '../features/subject/SubjectPage'
import { useSession } from '../store/session'

function RequireAuth({ children }: { children: ReactNode }) {
  const token = useSession((state) => state.token)
  const isGuest = useSession((state) => state.isGuest)
  if (!token && !isGuest) return <Navigate to="/login" replace />
  return <>{children}</>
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
        if (active) setHasAccess(status.hasAccess)
      })
      .catch(() => {
        if (active) setHasAccess(false)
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
    <Routes>
      <Route path="/login" element={hasSession ? <Navigate to="/subjects" replace /> : <AuthPage />} />
      <Route
        path="/subscribe"
        element={
          isGuest ? <Navigate to="/subjects" replace /> : token ? <BillingPage /> : <Navigate to="/login" replace />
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
  )
}
