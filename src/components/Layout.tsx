import { Link, NavLink, Outlet } from 'react-router-dom'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${
    isActive ? 'bg-rose-100 text-rose-800' : 'text-stone-600 hover:bg-stone-100'
  }`

export default function Layout() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link to="/" className="text-lg font-bold text-rose-700">
            Maschenwerk
          </Link>
          <nav aria-label="Hauptnavigation" className="flex gap-1">
            <NavLink to="/" end className={navClass}>
              Anleitungen
            </NavLink>
            <NavLink to="/import" className={navClass}>
              Import
            </NavLink>
            <NavLink to="/settings" className={navClass}>
              Einstellungen
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
