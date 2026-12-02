import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  calls: [] as string[],
  currentUser: null as unknown,
  patternDocs: [] as {
    ref: { path: string }
    images: { id?: string; ref: { path: string } }[]
  }[],
  reads: [] as string[],
  batches: [] as { deletes: string[]; commit: ReturnType<typeof vi.fn> }[],
}))

vi.mock('firebase/auth', () => ({
  EmailAuthProvider: Object.assign(class {}, {
    PROVIDER_ID: 'password',
    credential: (email: string, password: string) => ({ email, password }),
  }),
  GoogleAuthProvider: class {},
  reauthenticateWithCredential: vi.fn(() => {
    m.calls.push('reauth-password')
    return Promise.resolve()
  }),
  reauthenticateWithPopup: vi.fn(() => {
    m.calls.push('reauth-google')
    return Promise.resolve()
  }),
  updatePassword: vi.fn(() => {
    m.calls.push('updatePassword')
    return Promise.resolve()
  }),
  updateProfile: vi.fn(() => {
    m.calls.push('updateProfile')
    return Promise.resolve()
  }),
  deleteUser: vi.fn(() => {
    m.calls.push('deleteUser')
    return Promise.resolve()
  }),
}))
vi.mock('firebase/firestore', () => ({
  collection: (parent: { path?: string } | unknown, ...path: string[]) => ({
    path: [(parent as { path?: string }).path, ...path].filter(Boolean).join('/'),
  }),
  doc: (parent: { path?: string } | unknown, ...path: string[]) => ({
    path: [(parent as { path?: string }).path, ...path].filter(Boolean).join('/'),
  }),
  getDocs: (col: { path: string }) => {
    m.reads.push(col.path)
    if (col.path === 'users/u1/patterns') return Promise.resolve({ docs: m.patternDocs })
    const owner = m.patternDocs.find((p) => `${p.ref.path}/images` === col.path)
    if (owner) return Promise.resolve({ docs: owner.images })
    return Promise.resolve({ docs: [] })
  },
  writeBatch: () => {
    const batch = { deletes: [] as string[], commit: vi.fn(() => Promise.resolve()) }
    m.batches.push(batch)
    return {
      delete: (ref: { path: string }) => void batch.deletes.push(ref.path),
      commit: () => {
        m.calls.push('commit')
        return batch.commit()
      },
    }
  },
}))
vi.mock('./app', () => ({
  getDb: () => ({}),
  clearLocalData: vi.fn(() => {
    m.calls.push('clearLocal')
    return Promise.resolve()
  }),
}))
vi.mock('./auth', () => ({ getAuthInstance: () => ({ currentUser: m.currentUser }) }))
vi.mock('./userProfile', () => ({
  ensureUserProfile: vi.fn(() => {
    m.calls.push('ensureProfile')
    return Promise.resolve()
  }),
}))

import {
  changePassword,
  deleteAccount,
  deleteAllUserData,
  hasPasswordProvider,
  updateDisplayName,
} from './account'

const passwordUser = {
  uid: 'u1',
  email: 'a@b.de',
  providerData: [{ providerId: 'password' }],
}
const googleUser = { uid: 'u1', email: 'a@b.de', providerData: [{ providerId: 'google.com' }] }

beforeEach(() => {
  m.calls.length = 0
  m.batches.length = 0
  m.reads.length = 0
  m.patternDocs = []
  m.currentUser = passwordUser
  vi.stubGlobal('navigator', { onLine: true })
})

describe('hasPasswordProvider', () => {
  it('erkennt E-Mail-Konten', () => {
    expect(hasPasswordProvider(passwordUser as never)).toBe(true)
    expect(hasPasswordProvider(googleUser as never)).toBe(false)
    expect(hasPasswordProvider(null)).toBe(false)
    expect(hasPasswordProvider({} as never)).toBe(false)
  })
})

describe('updateDisplayName', () => {
  it('speichert den getrimmten Namen in Auth und im Profil', async () => {
    await updateDisplayName('  Anna ')
    expect(m.calls).toEqual(['updateProfile', 'ensureProfile'])
  })
  it('wirft ohne Anmeldung', async () => {
    m.currentUser = null
    await expect(updateDisplayName('x')).rejects.toThrow('Nicht angemeldet')
  })
})

describe('changePassword', () => {
  it('bestätigt erst das alte Passwort, dann wird das neue gesetzt', async () => {
    await changePassword('alt123', 'neu1234')
    expect(m.calls).toEqual(['reauth-password', 'updatePassword'])
  })
  it('lehnt Google-Konten ohne Passwort ab', async () => {
    m.currentUser = googleUser
    await expect(changePassword('a', 'b')).rejects.toThrow(/Google/)
    expect(m.calls).toEqual([])
  })
})

describe('deleteAllUserData', () => {
  it('löscht Fotos und Anleitungen (auch Papierkorb) und zuletzt das Profil, in Batches', async () => {
    m.patternDocs = [
      {
        ref: { path: 'users/u1/patterns/p1' },
        images: [{ id: 'i1', ref: { path: 'users/u1/patterns/p1/images/i1' } }],
      },
      { ref: { path: 'users/u1/patterns/p2' }, images: [] },
    ]
    await deleteAllUserData('u1')
    const all = m.batches.flatMap((b) => b.deletes)
    expect(all).toEqual([
      'users/u1/patterns/p1/images/i1',
      'users/u1/patterns/p1/imageData/i1', // auch das Hauptbild
      'users/u1/patterns/p1',
      'users/u1/patterns/p2',
      'users/u1',
    ])
    expect(m.batches.filter((b) => b.deletes.length > 0)).toHaveLength(1)
    // Hauptbilder werden nicht geladen, nur `images` wird aufgelistet.
    expect(m.reads.some((r) => r.endsWith('/imageData'))).toBe(false)
  })

  it('teilt sehr viele Dokumente auf mehrere Batches auf', async () => {
    m.patternDocs = Array.from({ length: 450 }, (_, i) => ({
      ref: { path: `users/u1/patterns/p${i}` },
      images: [],
    }))
    await deleteAllUserData('u1')
    expect(m.batches.filter((b) => b.deletes.length > 0).length).toBeGreaterThan(1)
    expect(m.batches.flatMap((b) => b.deletes)).toHaveLength(451)
    m.batches.forEach((b) => expect(b.deletes.length).toBeLessThanOrEqual(400))
  })

  it('löscht auch ohne Anleitungen das Profil', async () => {
    await deleteAllUserData('u1')
    expect(m.batches.flatMap((b) => b.deletes)).toEqual(['users/u1'])
  })
})

describe('deleteAccount', () => {
  it('bestätigt die Identität, löscht die Daten und zuletzt das Konto', async () => {
    await deleteAccount('geheim')
    expect(m.calls).toEqual(['reauth-password', 'commit', 'deleteUser', 'clearLocal'])
  })
  it('nimmt bei Google-Konten das Google-Popup', async () => {
    m.currentUser = googleUser
    await deleteAccount()
    expect(m.calls).toEqual(['reauth-google', 'commit', 'deleteUser', 'clearLocal'])
  })
  it('verlangt bei E-Mail-Konten ein Passwort und löscht dann nichts', async () => {
    await expect(deleteAccount('')).rejects.toMatchObject({ code: 'auth/missing-password' })
    expect(m.calls).toEqual([])
  })
  it('löscht nichts, wenn die Bestätigung scheitert', async () => {
    const auth = await import('firebase/auth')
    vi.mocked(auth.reauthenticateWithCredential).mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'auth/wrong-password' }),
    )
    await expect(deleteAccount('falsch')).rejects.toMatchObject({ code: 'auth/wrong-password' })
    expect(m.calls).toEqual([])
  })
  it('braucht eine Internetverbindung', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    await expect(deleteAccount('x')).rejects.toThrow(/Internetverbindung/)
    expect(m.calls).toEqual([])
  })
})
