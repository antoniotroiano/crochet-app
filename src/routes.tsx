import { Route, Routes } from 'react-router-dom'
import Layout from '@/components/Layout'
import RequireAuth from '@/components/RequireAuth'
import DebugListPage from '@/pages/DebugListPage'
import LoginPage from '@/pages/LoginPage'
import PlaceholderPage from '@/pages/PlaceholderPage'

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<DebugListPage />} />
          <Route path="/pattern/:id" element={<PlaceholderPage title="Anleitung" />} />
          <Route
            path="/pattern/:id/edit"
            element={<PlaceholderPage title="Anleitung bearbeiten" />}
          />
          <Route path="/new" element={<PlaceholderPage title="Neue Anleitung" />} />
          <Route path="/import" element={<PlaceholderPage title="Importieren" />} />
          <Route path="/settings" element={<PlaceholderPage title="Einstellungen" />} />
          <Route path="*" element={<PlaceholderPage title="Nicht gefunden" />} />
        </Route>
      </Route>
    </Routes>
  )
}
