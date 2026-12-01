import type { ComponentType, SVGProps } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { BookOpenIcon, DownloadIcon, SlidersIcon } from '@/components/ui/icons'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'

const topNavClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${
    isActive
      ? 'bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200'
      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
  }`

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
    isActive ? 'text-rose-700 dark:text-rose-300' : 'text-stone-500 dark:text-stone-400'
  }`

const ITEMS: {
  to: string
  label: string
  end?: boolean
  icon: ComponentType<SVGProps<SVGSVGElement>>
}[] = [
  { to: '/', label: 'Anleitungen', end: true, icon: BookOpenIcon },
  { to: '/import', label: 'Import', icon: DownloadIcon },
  { to: '/settings', label: 'Einstellungen', icon: SlidersIcon },
]

export default function Layout() {
  const { user } = useAuth()
  const online = useOnline()
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <header className="border-b border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center text-lg font-bold text-rose-700 dark:text-rose-300"
          >
            Maschenwerk
          </Link>
          {user && (
            <nav aria-label="Hauptnavigation" className="hidden items-center gap-1 sm:flex">
              {ITEMS.map(({ to, label, end }) => (
                <NavLink key={to} to={to} end={end} className={topNavClass}>
                  {label}
                </NavLink>
              ))}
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
      {/* Unter sm Platz für die Tab-Leiste, damit nichts darunter verschwindet. */}
      <main
        className={`mx-auto max-w-3xl px-4 py-6 sm:pb-6 ${
          user ? 'pb-[calc(5rem+env(safe-area-inset-bottom))]' : ''
        }`}
      >
        <Outlet />
      </main>
      {user && (
        <nav
          aria-label="Tab-Leiste"
          className="fixed inset-x-0 bottom-0 z-40 flex border-t border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 pb-[env(safe-area-inset-bottom)] sm:hidden"
        >
          {ITEMS.map(({ to, label, end, icon: Icon }) => (
            <NavLink key={to} to={to} end={end} className={tabClass}>
              <Icon width={22} height={22} />
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
