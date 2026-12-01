import { Link, NavLink, Outlet } from 'react-router-dom'
import { signOut } from '@/firebase/auth'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${
    isActive ? 'bg-rose-100 text-rose-800' : 'text-stone-600 hover:bg-stone-100'
  }`

export default function Layout() {
  const { user } = useAuth()
  const online = useOnline()
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link to="/" className="text-lg font-bold text-rose-700">
            Maschenwerk
          </Link>
          {user && (
            <nav aria-label="Hauptnavigation" className="flex flex-wrap items-center gap-1">
              <NavLink to="/" end className={navClass}>
                Anleitungen
              </NavLink>
              <NavLink to="/import" className={navClass}>
                Import
              </NavLink>
              <NavLink to="/settings" className={navClass}>
                Einstellungen
              </NavLink>
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-stone-600 hover:bg-stone-100"
                onClick={() => void signOut()}
              >
                Abmelden
              </button>
            </nav>
          )}
        </div>
      </header>
      {!online && (
        <p role="status" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          Offline – Änderungen werden synchronisiert, sobald wieder Netz da ist.
        </p>
      )}
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
