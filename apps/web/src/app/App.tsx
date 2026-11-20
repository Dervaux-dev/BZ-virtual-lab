import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthPage } from '../features/auth/AuthPage'
import { LabPage } from '../features/lab/LabPage'
import { SubjectPage } from '../features/subject/SubjectPage'
import { useSession } from '../store/session'

function RequireAuth({ children }: { children: ReactNode }) {
  const token = useSession((state) => state.token)
  if (!token) return <Navigate to="/login" replace />
  return <>{children}</>
}

export function App() {
  const token = useSession((state) => state.token)

  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/subjects" replace /> : <AuthPage />} />
      <Route
        path="/subjects"
        element={
          <RequireAuth>
            <SubjectPage />
          </RequireAuth>
        }
      />
      <Route
        path="/lab/:subject"
        element={
          <RequireAuth>
            <LabPage />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to={token ? '/subjects' : '/login'} replace />} />
    </Routes>
  )
}
