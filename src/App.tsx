import { createHashRouter, RouterProvider } from 'react-router-dom'
import { AuthProvider } from '@/hooks/useAuth'
import AppRoutes from '@/routes'

// Daten-Router (statt <HashRouter>), damit der Editor beim Verlassen warnen kann (useBlocker).
const router = createHashRouter([
  {
    path: '*',
    element: (
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    ),
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
