import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from '@/components/Layout'
import RequireAuth from '@/components/RequireAuth'
import Loading from '@/components/ui/Loading'
import LoginPage from '@/pages/LoginPage'
import PatternDetailPage from '@/pages/PatternDetailPage'
import PatternListPage from '@/pages/PatternListPage'
import PlaceholderPage from '@/pages/PlaceholderPage'

// Selten gebrauchte, große Seiten laden erst beim Öffnen (eigene Chunks, nicht im Start).
const PatternEditPage = lazy(() => import('@/pages/PatternEditPage'))
const ImportPage = lazy(() => import('@/pages/ImportPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const TrashPage = lazy(() => import('@/pages/TrashPage'))
const ToolsPage = lazy(() => import('@/pages/ToolsPage'))
const CounterPage = lazy(() => import('@/pages/CounterPage'))
const CrochetModePage = lazy(() => import('@/pages/CrochetModePage'))

const later = (page: ReactNode) => <Suspense fallback={<Loading />}>{page}</Suspense>

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<PatternListPage />} />
          <Route path="/pattern/:id" element={<PatternDetailPage />} />
          <Route path="/pattern/:id/edit" element={later(<PatternEditPage />)} />
          <Route path="/new" element={later(<PatternEditPage />)} />
          <Route path="/tools" element={later(<ToolsPage />)} />
          <Route path="/counter" element={later(<CounterPage />)} />
          <Route path="/import" element={later(<ImportPage />)} />
          <Route path="/settings" element={later(<SettingsPage />)} />
          <Route path="/trash" element={later(<TrashPage />)} />
          <Route path="*" element={<PlaceholderPage title="Nicht gefunden" />} />
        </Route>
      </Route>
      {/* Häkelmodus: Vollbild ohne Kopfzeile, aber geschützt */}
      <Route element={<RequireAuth />}>
        <Route path="/pattern/:id/crochet" element={later(<CrochetModePage />)} />
      </Route>
    </Routes>
  )
}
