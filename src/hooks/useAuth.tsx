import { onAuthStateChanged, type User } from 'firebase/auth'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import ConfigErrorScreen from '@/components/ConfigErrorScreen'
import { firebaseConfigError } from '@/firebase/app'
import { authErrorMessage, consumeRedirectResult, getAuthInstance } from '@/firebase/auth'
import { ensureUserProfile } from '@/firebase/userProfile'

export interface AuthState {
  user: User | null
  loading: boolean
  /** Fehler einer Redirect-Anmeldung (deutscher Text). */
  error: string | null
}

export const AuthContext = createContext<AuthState>({ user: null, loading: true, error: null })

export function AuthProvider({ children }: { children: ReactNode }) {
  const configError = firebaseConfigError()
  const [state, setState] = useState<AuthState>({ user: null, loading: true, error: null })
  const profileFor = useRef<string | null>(null)

  useEffect(() => {
    if (configError) return
    const unsubscribe = onAuthStateChanged(getAuthInstance(), (user) => {
      setState((s) => ({ ...s, user, loading: false }))
      if (user && profileFor.current !== user.uid) {
        profileFor.current = user.uid
        void ensureUserProfile(user)
      }
      if (!user) profileFor.current = null
    })
    consumeRedirectResult().catch((e: unknown) =>
      setState((s) => ({ ...s, error: authErrorMessage(e) })),
    )
    return unsubscribe
  }, [configError])

  if (configError) return <ConfigErrorScreen message={configError} />
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  return useContext(AuthContext)
}
