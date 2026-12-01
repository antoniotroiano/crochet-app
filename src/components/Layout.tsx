import { Link, NavLink, Outlet } from 'react-router-dom'
import { signOut } from '@/firebase/auth'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${
    isActive
      ? 'bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200'
      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
  }`

export default function Layout() {
  const { user } = useAuth()
  const online = useOnline()
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <header className="border-b border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center text-lg font-bold text-rose-700 dark:text-rose-300"
          >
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
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                onClick={() => void signOut()}
              >
                Abmelden
              </button>
            </nav>
          )}
        </div>
      </header>
      {!online && (
        <p
          role="status"
          className="bg-amber-100 dark:bg-amber-900 px-4 py-2 text-center text-sm text-amber-900 dark:text-amber-100"
        >
          Offline – Änderungen werden synchronisiert, sobald wieder Netz da ist.
        </p>
      )}
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
