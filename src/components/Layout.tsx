import { Link, Outlet, useLocation } from 'react-router-dom'
import { BookOpen, Download, SlidersHorizontal, Wrench, type LucideIcon } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import { useTypingAttribute } from '@/hooks/useTypingAttribute'

const topNavClass = (isActive: boolean) =>
  `inline-flex min-h-11 items-center rounded-2xl px-3 text-sm font-semibold ${
    isActive
      ? 'bg-brand-100 dark:bg-brand-900 text-brand-800 dark:text-brand-200'
      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
  }`

const tabClass = (isActive: boolean) =>
  `relative flex min-h-14 min-w-0 flex-1 flex-col px-1 items-center justify-center gap-0.5 text-xs ${
    isActive
      ? 'font-bold text-brand-700 before:absolute before:inset-x-6 before:top-0 before:h-1 before:rounded-b-full before:bg-brand-600 dark:text-brand-300 dark:before:bg-brand-400'
      : 'font-semibold text-stone-600 dark:text-stone-400'
  }`

const ITEMS: {
  to: string
  label: string
  /** Pfade, bei denen dieser Punkt als aktiv gilt (auch Unterseiten). */
  active: (pathname: string) => boolean
  icon: LucideIcon
}[] = [
  {
    to: '/',
    label: 'Anleitungen',
    active: (p) => p === '/' || p.startsWith('/pattern/') || p === '/new' || p === '/trash',
    icon: BookOpen,
  },
  {
    to: '/tools',
    label: 'Werkzeuge',
    active: (p) => p === '/tools' || p === '/counter',
    icon: Wrench,
  },
  { to: '/import', label: 'Import', active: (p) => p === '/import', icon: Download },
  {
    to: '/settings',
    label: 'Einstellungen',
    active: (p) => p === '/settings',
    icon: SlidersHorizontal,
  },
]

export default function Layout() {
  const { user } = useAuth()
  const online = useOnline()
  useTypingAttribute()
  const { pathname } = useLocation()
  // Editor ist ein Fokus-Modus: keine Tab-Leiste, die Speichern-Leiste sitzt ganz unten.
  const editing = pathname === '/new' || /^\/pattern\/[^/]+\/edit$/.test(pathname)
  const tabBar = user && !editing
  return (
    <div className="min-h-screen bg-paper text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header
        className={`bg-paper pt-[env(safe-area-inset-top)] shadow-soft standalone:pt-[calc(1rem+env(safe-area-inset-top))] dark:border-b dark:border-stone-700 dark:bg-stone-900 dark:shadow-none`}
      >
        <div className="mx-auto flex max-w-3xl lg:max-w-5xl items-center justify-between gap-2 px-4 py-2">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2.5 font-display text-xl font-bold text-brand-700 dark:text-brand-300"
          >
            {/* App-Icon als Bildmarke, damit der Name nicht allein dasteht (Vektor, bleibt scharf). */}
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              width={32}
              height={32}
              className="size-8 shadow-soft rounded-[0.5rem] dark:shadow-none"
            />
            Maschenwerk
          </Link>
          {user && (
            <nav aria-label="Hauptnavigation" className="hidden items-center gap-1 sm:flex">
              {ITEMS.map(({ to, label, active }) => (
                <Link
                  key={to}
                  to={to}
                  aria-current={active(pathname) ? 'page' : undefined}
                  className={topNavClass(active(pathname))}
                >
                  {label}
                </Link>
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
        key={pathname}
        className={`animate-fade-in mx-auto max-w-3xl px-4 py-6 sm:pb-6 lg:max-w-5xl ${
          tabBar ? 'pb-[calc(5rem+env(safe-area-inset-bottom))]' : ''
        }`}
      >
        <Outlet />
      </main>
      {tabBar && (
        <nav
          aria-label="Tab-Leiste"
          className="fixed inset-x-0 bottom-0 z-40 flex typing:hidden bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_-8px_rgb(60_45_25/0.18)] dark:border-t dark:border-stone-700 dark:bg-stone-900 dark:shadow-none sm:hidden"
        >
          {ITEMS.map(({ to, label, active, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              aria-current={active(pathname) ? 'page' : undefined}
              className={tabClass(active(pathname))}
            >
              <Icon size={22} aria-hidden="true" />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}
