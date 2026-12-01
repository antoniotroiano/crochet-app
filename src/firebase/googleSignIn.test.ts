import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
}))

vi.mock('firebase/auth', () => ({
  browserLocalPersistence: {},
  createUserWithEmailAndPassword: vi.fn(),
  getAuth: () => ({}),
  getRedirectResult: vi.fn(),
  GoogleAuthProvider: class {},
  sendPasswordResetEmail: vi.fn(),
  setPersistence: () => Promise.resolve(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: m.signInWithPopup,
  signInWithRedirect: m.signInWithRedirect,
  signOut: vi.fn(),
  updateProfile: vi.fn(),
}))
vi.mock('./app', () => ({ getFirebaseApp: () => ({}) }))
vi.mock('./userProfile', () => ({ ensureUserProfile: vi.fn() }))

import { signInWithGoogle } from './auth'

beforeEach(() => vi.clearAllMocks())

describe('signInWithGoogle', () => {
  it('nutzt das Popup', async () => {
    m.signInWithPopup.mockResolvedValue(undefined)
    await signInWithGoogle()
    expect(m.signInWithPopup).toHaveBeenCalledOnce()
  })

  it.each([
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile Safari'],
    ['Android', 'Mozilla/5.0 (Linux; Android 14) Mobile Chrome'],
  ])(
    'weicht auf %s nie auf den Redirect aus, sondern gibt den Fehler weiter',
    async (_name, ua) => {
      vi.stubGlobal('navigator', { userAgent: ua })
      const blocked = Object.assign(new Error('x'), { code: 'auth/popup-blocked' })
      m.signInWithPopup.mockRejectedValue(blocked)
      await expect(signInWithGoogle()).rejects.toBe(blocked)
      expect(m.signInWithRedirect).not.toHaveBeenCalled()
      vi.unstubAllGlobals()
    },
  )

  it('gibt auch andere Fehler unverändert weiter', async () => {
    const e = Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' })
    m.signInWithPopup.mockRejectedValue(e)
    await expect(signInWithGoogle()).rejects.toBe(e)
  })
})
