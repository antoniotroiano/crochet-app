import { createHashRouter, RouterProvider } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import PwaUpdateNotice from '@/pwa/PwaUpdateNotice'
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
  return (
    <ToastProvider>
      <PwaUpdateNotice />
      <RouterProvider router={router} />
    </ToastProvider>
  )
}
