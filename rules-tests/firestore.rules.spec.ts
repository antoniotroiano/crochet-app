// Läuft nur mit Emulator: npm run test:rules
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  collection,
  deleteField,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

let env: RulesTestEnvironment

const pattern = (uid: string, over: Record<string, unknown> = {}) => ({
  ownerId: uid,
  title: 'Wal',
  tags: [],
  materials: [],
  sections: [],
  source: 'manual',
  progress: { repeatDone: 0, doneRowIds: [], freeCounter: 0, status: 'offen' },
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...over,
})

// Neues Format: Metadaten und Vorschaubild in `images`, das Hauptbild in `imageData`.
const image = (over: Record<string, unknown> = {}) => ({
  thumb: 'data:image/webp;base64,BB',
  width: 1280,
  height: 960,
  createdAt: serverTimestamp(),
  ...over,
})
const legacyImage = (over: Record<string, unknown> = {}) =>
  image({ data: 'data:image/webp;base64,AAAA', ...over })
const imageData = (over: Record<string, unknown> = {}) => ({
  data: 'data:image/webp;base64,AAAA',
  ...over,
})

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-crochet',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

// Fotos gibt es nur zu einer vorhandenen Anleitung (users/alice/patterns/p1).
const seedPattern = () =>
  env.withSecurityRulesDisabled((c) =>
    setDoc(
      doc(c.firestore(), 'users/alice/patterns/p1'),
      pattern('alice', { createdAt: new Date(), updatedAt: new Date() }),
    ),
  )

const alice = () => env.authenticatedContext('alice').firestore()
const bob = () => env.authenticatedContext('bob').firestore()
const anon = () => env.unauthenticatedContext().firestore()

describe('Anleitungen: Felder und Grenzen', () => {
  const ref = () => doc(alice(), 'users/alice/patterns/p1')
  const list = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`)

  it('lehnt Zusatzfelder ab (anlegen und ändern)', async () => {
    await assertFails(setDoc(ref(), pattern('alice', { junk: 'x' })))
    await setDoc(ref(), pattern('alice'))
    await assertFails(updateDoc(ref(), { junk: 'x', updatedAt: serverTimestamp() }))
  })
  it('akzeptiert alle Felder des Anleitungs-Schemas', async () => {
    await assertSucceeds(
      setDoc(
        ref(),
        pattern('alice', {
          description: 'd',
          category: 'Tiere',
          difficulty: 'mittel',
          hookSize: '3 mm',
          yarn: 'Baumwolle',
          gauge: '10x10',
          abbreviations: { fm: 'Feste Masche' },
          notes: 'n',
          coverImageId: 'i1',
          coverThumb: 'x',
          source: 'import',
        }),
      ),
    )
    await assertSucceeds(
      updateDoc(ref(), { deletedAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    )
  })
  it('akzeptiert die Felder von Importformat Version 2 und begrenzt Listen', async () => {
    await assertSucceeds(
      setDoc(
        ref(),
        pattern('alice', {
          gauge: { stitches: 10, rows: 9, unit: 'cm' },
          yarnAmount: { weight: 1100, unit: 'g' },
          measurements: [{ name: 'Brust', body: 100 }],
          links: [{ url: 'https://example.com' }],
          sizes: ['S', 'M'],
        }),
      ),
    )
    const p2 = doc(alice(), 'users/alice/patterns/p2')
    await assertFails(setDoc(p2, pattern('alice', { gauge: 5 })))
    await assertFails(setDoc(p2, pattern('alice', { sizes: list(21) })))
    await assertFails(setDoc(p2, pattern('alice', { links: list(51) })))
    await assertFails(setDoc(p2, pattern('alice', { measurements: list(101) })))
  })
  it('begrenzt tags, materials und sections', async () => {
    await assertSucceeds(setDoc(ref(), pattern('alice', { tags: list(50), materials: list(100) })))
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p2'), pattern('alice', { tags: list(51) })),
    )
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p3'), pattern('alice', { materials: list(101) })),
    )
    await assertSucceeds(
      setDoc(doc(alice(), 'users/alice/patterns/p4'), pattern('alice', { sections: list(200) })),
    )
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p5'), pattern('alice', { sections: list(201) })),
    )
  })
  it('begrenzt description und notes auf unter 100000 Zeichen und verlangt Strings', async () => {
    await assertSucceeds(setDoc(ref(), pattern('alice', { description: 'x'.repeat(99_999) })))
    const p2 = doc(alice(), 'users/alice/patterns/p2')
    await assertFails(setDoc(p2, pattern('alice', { description: 'x'.repeat(100_000) })))
    await assertFails(setDoc(p2, pattern('alice', { notes: 'x'.repeat(100_000) })))
    await assertFails(setDoc(p2, pattern('alice', { description: 5 })))
    await assertFails(setDoc(p2, pattern('alice', { notes: ['x'] })))
    await assertFails(
      updateDoc(ref(), { notes: 'x'.repeat(100_000), updatedAt: serverTimestamp() }),
    )
  })
  it('source ist manual oder import', async () => {
    await assertFails(setDoc(ref(), pattern('alice', { source: 'hack' })))
    const ohneSource: Record<string, unknown> = pattern('alice')
    delete ohneSource.source
    await assertFails(setDoc(ref(), ohneSource))
  })
})

describe('Anleitungen', () => {
  it('Besitzerin darf anlegen, lesen, ändern, löschen', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await assertSucceeds(setDoc(ref, pattern('alice')))
    await assertSucceeds(getDoc(ref))
    await assertSucceeds(getDocs(collection(alice(), 'users/alice/patterns')))
    await assertSucceeds(updateDoc(ref, { title: 'Neu', updatedAt: serverTimestamp() }))
    await assertSucceeds(
      updateDoc(ref, {
        progress: { repeatDone: 1, doneRowIds: [], freeCounter: 0, status: 'in_arbeit' },
        updatedAt: serverTimestamp(),
      }),
    )
    await assertSucceeds(deleteDoc(ref))
  })
  it('andere Nutzer und Anonyme haben keinen Zugriff', async () => {
    await env.withSecurityRulesDisabled((c) =>
      setDoc(
        doc(c.firestore(), 'users/alice/patterns/p1'),
        pattern('alice', { createdAt: new Date(), updatedAt: new Date() }),
      ),
    )
    const ref = (db: ReturnType<typeof bob>) => doc(db, 'users/alice/patterns/p1')
    await assertFails(getDoc(ref(bob())))
    await assertFails(getDoc(ref(anon())))
    await assertFails(getDocs(collection(bob(), 'users/alice/patterns')))
    await assertFails(updateDoc(ref(bob()), { title: 'x', updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(ref(bob())))
    await assertFails(setDoc(doc(bob(), 'users/alice/patterns/p2'), pattern('alice')))
  })
  it('lehnt falsche ownerId, ungültigen Titel und fehlende Pflichtfelder ab', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await assertFails(setDoc(ref, pattern('bob')))
    await assertFails(setDoc(ref, pattern('alice', { title: '' })))
    await assertFails(setDoc(ref, pattern('alice', { title: 'x'.repeat(200) })))
    await assertFails(setDoc(ref, pattern('alice', { title: 5 })))
    await assertFails(setDoc(ref, pattern('alice', { tags: 'tier' })))
    const ohneSections: Record<string, unknown> = pattern('alice')
    delete ohneSections.sections
    await assertFails(setDoc(ref, ohneSections))
  })
  it('lehnt Änderung von ownerId, createdAt und Titel-Leerung ab', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await setDoc(ref, pattern('alice'))
    await assertFails(updateDoc(ref, { ownerId: 'bob', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { title: '', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { createdAt: new Date(0), updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { title: 'ohne updatedAt' }))
  })

  it('Papierkorb: deletedAt setzen und wieder entfernen', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await setDoc(ref, pattern('alice'))
    await assertSucceeds(
      updateDoc(ref, { deletedAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    )
    await assertSucceeds(getDoc(ref)) // bleibt les- und wiederherstellbar
    await assertSucceeds(updateDoc(ref, { deletedAt: deleteField(), updatedAt: serverTimestamp() }))
    await assertSucceeds(deleteDoc(ref)) // endgültiges Löschen
  })
  it('Papierkorb: deletedAt muss ein Zeitstempel sein; Fremde dürfen es nicht setzen', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await setDoc(ref, pattern('alice'))
    await assertFails(updateDoc(ref, { deletedAt: 'gestern', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { deletedAt: true, updatedAt: serverTimestamp() }))
    await assertFails(
      updateDoc(doc(bob(), 'users/alice/patterns/p1'), {
        deletedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p2'), pattern('alice', { deletedAt: 5 })),
    )
  })
  it('Backup: Anlegen mit Zeitpunkten aus der Vergangenheit, aber nie aus der Zukunft', async () => {
    const past = new Date('2026-01-02T10:00:00Z')
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await assertSucceeds(setDoc(ref, pattern('alice', { createdAt: past, updatedAt: past })))
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000)
    const ref2 = doc(alice(), 'users/alice/patterns/p2')
    await assertFails(setDoc(ref2, pattern('alice', { createdAt: future, updatedAt: future })))
    await assertFails(setDoc(ref2, pattern('alice', { createdAt: 'gestern', updatedAt: past })))
    await assertFails(setDoc(ref2, pattern('alice', { createdAt: past, updatedAt: 5 })))
  })
  it('Backup: Änderungen verlangen weiterhin die Serverzeit in updatedAt', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1')
    await setDoc(ref, pattern('alice'))
    await assertFails(updateDoc(ref, { title: 'x', updatedAt: new Date('2026-01-02T10:00:00Z') }))
  })
})

describe('Profil und Bilder', () => {
  beforeEach(seedPattern)
  it('Profil nur für die Besitzerin', async () => {
    await assertSucceeds(
      setDoc(
        doc(alice(), 'users/alice'),
        { displayName: 'A', createdAt: serverTimestamp() },
        { merge: true },
      ),
    )
    await assertFails(getDoc(doc(bob(), 'users/alice')))
    await assertFails(setDoc(doc(bob(), 'users/alice'), { displayName: 'x' }))
  })
  it('Profil: nur displayName und createdAt, Name höchstens 100 Zeichen', async () => {
    const ref = doc(alice(), 'users/alice')
    await assertSucceeds(
      setDoc(ref, { displayName: 'x'.repeat(100), createdAt: serverTimestamp() }),
    )
    await assertSucceeds(setDoc(ref, { displayName: 'Neu' }, { merge: true }))
    await assertFails(setDoc(ref, { displayName: 'x'.repeat(101) }, { merge: true }))
    await assertFails(setDoc(ref, { displayName: 5 }, { merge: true }))
    await assertFails(setDoc(ref, { displayName: 'A', junk: 'x' }, { merge: true }))
    await assertFails(setDoc(ref, { displayName: 'A', createdAt: 'gestern' }, { merge: true }))
    await assertFails(setDoc(doc(alice(), 'users/alice'), { createdAt: serverTimestamp() }))
    await assertSucceeds(deleteDoc(ref))
  })
  it('Bilder nur für die Besitzerin', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/patterns/p1/images/i1'), image()))
    await assertSucceeds(getDoc(doc(alice(), 'users/alice/patterns/p1/images/i1')))
    await assertFails(getDoc(doc(bob(), 'users/alice/patterns/p1/images/i1')))
    await assertFails(setDoc(doc(bob(), 'users/alice/patterns/p1/images/i2'), image()))
    await assertSucceeds(deleteDoc(doc(alice(), 'users/alice/patterns/p1/images/i1')))
  })
  it('Bilder aus einem Backup behalten ihren Zeitpunkt (Reihenfolge), nie aus der Zukunft', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await assertSucceeds(setDoc(ref, image({ createdAt: new Date('2026-01-02T10:00:00Z') })))
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000)
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p1/images/i2'), image({ createdAt: future })),
    )
  })
  it('Bildgrenzen der Metadaten: Vorschau, Pflichtfelder, Untertitel', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await assertSucceeds(setDoc(ref, image({ thumb: 'b'.repeat(29_000) })))
    await assertFails(setDoc(ref, image({ thumb: 'b'.repeat(30_000) })))
    await assertFails(setDoc(ref, image({ thumb: 5 })))
    await assertFails(setDoc(ref, image({ width: 'breit' })))
    await assertFails(setDoc(ref, image({ caption: 'c'.repeat(200) })))
    await assertFails(setDoc(ref, image({ createdAt: 'gestern' })))
    const ohneThumb: Record<string, unknown> = image()
    delete ohneThumb.thumb
    await assertFails(setDoc(ref, ohneThumb))
  })
  it('Hauptbild (imageData): nur Besitzerin, nur `data`, unter 900 KB', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/imageData/i1')
    await assertSucceeds(setDoc(ref, imageData({ data: 'a'.repeat(890_000) })))
    await assertSucceeds(getDoc(ref))
    await assertFails(getDoc(doc(bob(), 'users/alice/patterns/p1/imageData/i1')))
    await assertFails(setDoc(doc(bob(), 'users/alice/patterns/p1/imageData/i2'), imageData()))
    const other = doc(alice(), 'users/alice/patterns/p1/imageData/i2')
    await assertFails(setDoc(other, imageData({ data: 'a'.repeat(900_000) })))
    await assertFails(setDoc(other, imageData({ data: 5 })))
    await assertFails(setDoc(other, imageData({ extra: 'x' })))
    await assertFails(setDoc(other, {}))
    await assertSucceeds(deleteDoc(ref))
  })
  it('Hauptbild ist unveränderlich; dasselbe Bild noch einmal schreiben (zweiter Umzug) geht', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/imageData/i1')
    await setDoc(ref, imageData())
    await assertFails(setDoc(ref, imageData({ data: 'data:image/webp;base64,ZZZZ' })))
    await assertSucceeds(setDoc(ref, imageData()))
  })
  it('Alte Fotos: Hauptbild im selben Dokument ist erlaubt, wird beim Umzug entfernt', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await assertSucceeds(setDoc(ref, legacyImage({ data: 'a'.repeat(600_000) })))
    await assertFails(
      setDoc(
        doc(alice(), 'users/alice/patterns/p1/images/i2'),
        legacyImage({ data: 'a'.repeat(899_990) }),
      ),
    )
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p1/images/i3'), legacyImage({ data: 5 })),
    )
    const db = alice()
    // Umzug: data entfernen (Hauptbild in imageData) – atomar in einem Batch
    const batch = writeBatch(db)
    batch.set(
      doc(db, 'users/alice/patterns/p1/imageData/i1'),
      imageData({ data: 'a'.repeat(600_000) }),
    )
    batch.update(doc(db, 'users/alice/patterns/p1/images/i1'), { data: deleteField() })
    await assertSucceeds(batch.commit())
    const snapshot = await getDoc(doc(db, 'users/alice/patterns/p1/images/i1'))
    expect(snapshot.data()).not.toHaveProperty('data')
  })
  it('Alte Fotos: das Hauptbild lässt sich nicht gegen ein anderes austauschen', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await setDoc(ref, legacyImage())
    await assertFails(updateDoc(ref, { data: 'data:image/webp;base64,ZZZZ' }))
    await assertSucceeds(updateDoc(ref, { caption: 'Fertig!' }))
  })
  it('Bilder aus einem Backup behalten ihren Zeitpunkt (Reihenfolge), nie aus der Zukunft', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await assertSucceeds(setDoc(ref, image({ createdAt: new Date('2026-01-02T10:00:00Z') })))
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000)
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/p1/images/i2'), image({ createdAt: future })),
    )
  })
  it('Bildgrenzen: Hauptbild, Vorschau, Pflichtfelder', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await assertSucceeds(setDoc(ref, image({ data: 'a'.repeat(600_000) })))
    await assertFails(setDoc(ref, image({ data: 'a'.repeat(900_000) })))
    await assertFails(setDoc(ref, image({ data: 'a'.repeat(890_000), thumb: 'b'.repeat(20_000) })))
    await assertFails(setDoc(ref, image({ thumb: 'b'.repeat(30_000) })))
    await assertFails(setDoc(ref, image({ data: 5 })))
    await assertFails(setDoc(ref, image({ width: 'breit' })))
    await assertFails(setDoc(ref, image({ caption: 'c'.repeat(200) })))
    await assertFails(setDoc(ref, image({ createdAt: 'gestern' })))
    const ohneThumb: Record<string, unknown> = image()
    delete ohneThumb.thumb
    await assertFails(setDoc(ref, ohneThumb))
  })
  it('Metadaten: nur der Untertitel darf sich ändern, createdAt nicht', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await setDoc(ref, image())
    await assertSucceeds(updateDoc(ref, { caption: 'Fertig!' }))
    await assertFails(updateDoc(ref, { createdAt: new Date(0) }))
    await assertFails(updateDoc(ref, { thumb: 5 }))
  })
  it('Metadaten: thumb, width und height sind unveränderlich, auch mit gültigem Wert', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p1/images/i1')
    await setDoc(ref, image())
    await assertFails(updateDoc(ref, { thumb: 'data:image/webp;base64,CC' }))
    await assertFails(updateDoc(ref, { width: 10 }))
    await assertFails(updateDoc(ref, { height: 10 }))
    await assertFails(updateDoc(ref, { junk: 'x' }))
    await assertSucceeds(updateDoc(ref, { caption: 'ok' }))
  })
  it('Fotos nur mit vorhandener Anleitung', async () => {
    const img = doc(alice(), 'users/alice/patterns/gibtsnicht/images/i1')
    await assertFails(setDoc(img, image()))
    await assertFails(
      setDoc(doc(alice(), 'users/alice/patterns/gibtsnicht/imageData/i1'), imageData()),
    )
  })
  it('Fotos zusammen mit der Anleitung im selben Batch (Backup) sind erlaubt', async () => {
    const db = alice()
    const batch = writeBatch(db)
    batch.set(doc(db, 'users/alice/patterns/neu'), pattern('alice'))
    batch.set(doc(db, 'users/alice/patterns/neu/images/i1'), image())
    batch.set(doc(db, 'users/alice/patterns/neu/imageData/i1'), imageData())
    await assertSucceeds(batch.commit())
  })
  it('Foto und Anleitung gleichzeitig löschen bleibt möglich', async () => {
    await setDoc(doc(alice(), 'users/alice/patterns/p1/images/i1'), image())
    const db = alice()
    const batch = writeBatch(db)
    batch.delete(doc(db, 'users/alice/patterns/p1/images/i1'))
    batch.delete(doc(db, 'users/alice/patterns/p1'))
    await assertSucceeds(batch.commit())
  })
  it('coverThumb ist auf 30 KB begrenzt', async () => {
    const ref = doc(alice(), 'users/alice/patterns/p9')
    await assertSucceeds(setDoc(ref, pattern('alice', { coverThumb: 'x'.repeat(29_000) })))
    await assertSucceeds(
      updateDoc(ref, { coverThumb: 'y'.repeat(100), updatedAt: serverTimestamp() }),
    )
    await assertFails(
      updateDoc(ref, { coverThumb: 'x'.repeat(30_000), updatedAt: serverTimestamp() }),
    )
    await assertFails(updateDoc(ref, { coverThumb: 5, updatedAt: serverTimestamp() }))
  })
  it('alles andere ist gesperrt', async () => {
    await assertFails(getDoc(doc(alice(), 'irgendwas/x')))
    await assertFails(getDoc(doc(alice(), 'users/alice/sonstiges/x')))
  })
})
