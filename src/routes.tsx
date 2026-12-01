import { Route, Routes } from 'react-router-dom'
import Layout from '@/components/Layout'
import RequireAuth from '@/components/RequireAuth'
import CrochetModePage from '@/pages/CrochetModePage'
import ImportPage from '@/pages/ImportPage'
import LoginPage from '@/pages/LoginPage'
import PatternDetailPage from '@/pages/PatternDetailPage'
import PatternEditPage from '@/pages/PatternEditPage'
import PatternListPage from '@/pages/PatternListPage'
import PlaceholderPage from '@/pages/PlaceholderPage'
import SettingsPage from '@/pages/SettingsPage'
import TrashPage from '@/pages/TrashPage'

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<PatternListPage />} />
          <Route path="/pattern/:id" element={<PatternDetailPage />} />
          <Route path="/pattern/:id/edit" element={<PatternEditPage />} />
          <Route path="/new" element={<PatternEditPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/trash" element={<TrashPage />} />
          <Route path="*" element={<PlaceholderPage title="Nicht gefunden" />} />
        </Route>
      </Route>
      {/* Häkelmodus: Vollbild ohne Kopfzeile, aber geschützt */}
      <Route element={<RequireAuth />}>
        <Route path="/pattern/:id/crochet" element={<CrochetModePage />} />
      </Route>
    </Routes>
  )
}
