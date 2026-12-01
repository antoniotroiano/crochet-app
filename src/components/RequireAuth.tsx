import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Loading from '@/components/ui/Loading'
import { useAuth } from '@/hooks/useAuth'

/** Schützt verschachtelte Routen: ohne Anmeldung → /login (merkt sich das Ziel). */
export default function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) {
    const from = location.pathname + location.search
    return <Navigate to="/login" replace state={{ from }} />
  }
  return <Outlet />
}
