import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PatternImage } from '@/domain/image'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthContext } from '@/hooks/useAuth'
import { addImage, deleteImage, setCoverImage } from '@/firebase/imagesRepo'
import { compressImage } from '@/lib/imageCompress'
import ImageGallery from './ImageGallery'

let images: PatternImage[] = []
// Ohne Vorgabe wie in der echten App: alte Fotos tragen ihr Hauptbild selbst.
let mainData: { data: string | null; failed: boolean } | null = null
vi.mock('@/hooks/useImageData', () => ({
  useImageData: (_patternId: string, image?: { data?: string }) =>
    mainData ?? { data: image?.data ?? null, failed: false },
}))
vi.mock('@/hooks/usePatternImages', () => ({
  usePatternImages: () => ({ images, loading: false, error: null }),
}))
vi.mock('@/firebase/imagesRepo', () => ({
  addImage: vi.fn(() => ({ id: 'neu', committed: Promise.resolve() })),
  deleteImage: vi.fn(() => Promise.resolve()),
  setCoverImage: vi.fn(() => Promise.resolve()),
}))
vi.mock('@/lib/imageCompress', () => ({
  compressImage: vi.fn(() =>
    Promise.resolve({
      data: 'data:image/webp;base64,AA',
      thumb: 'data:image/webp;base64,B',
      width: 4,
      height: 3,
    }),
  ),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }
const img = (id: string): PatternImage => ({
  id,
  data: `data:full-${id}`,
  thumb: `data:thumb-${id}`,
  width: 1,
  height: 1,
  createdAt: 1,
})

function renderGallery(props: Partial<React.ComponentProps<typeof ImageGallery>> = {}) {
  render(
    <ToastProvider>
      <AuthContext.Provider value={auth}>
        <ImageGallery patternId="p1" {...props} />
      </AuthContext.Provider>
    </ToastProvider>,
  )
}
const file = (name = 'a.jpg') => new File(['x'], name, { type: 'image/jpeg' })
const pick = (files: File[]) =>
  fireEvent.change(screen.getByLabelText('Fotos auswählen'), { target: { files } })

beforeEach(() => {
  vi.clearAllMocks()
  images = []
  mainData = null
})

describe('ImageGallery', () => {
  it('zeigt in der Ansicht ohne Fotos nichts', () => {
    renderGallery()
    expect(screen.queryByRole('region', { name: 'Fotos' })).not.toBeInTheDocument()
  })

  it('zeigt Vorschaubilder, Titelbild-Marke und öffnet/schließt die Vollbildansicht', () => {
    images = [img('a'), img('b')]
    renderGallery({ coverImageId: 'b' })
    expect(screen.getByText('2 von 10')).toBeInTheDocument()
    expect(screen.getByText('Titelbild')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /löschen/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Foto 1 vergrößern' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('img')).toHaveAttribute('src', 'data:full-a')
    fireEvent.click(screen.getByRole('button', { name: 'Nächstes Foto' }))
    expect(screen.getByRole('dialog').querySelector('img')).toHaveAttribute('src', 'data:full-b')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lädt ein Foto hoch: komprimieren, speichern, Kontext (Anzahl, Titelbild) übergeben', async () => {
    images = [img('a')]
    renderGallery({ editable: true, coverImageId: 'a' })
    pick([file()])
    await waitFor(() => expect(addImage).toHaveBeenCalledOnce())
    expect(compressImage).toHaveBeenCalledOnce()
    expect(addImage).toHaveBeenCalledWith('u1', 'p1', expect.objectContaining({ width: 4 }), {
      imageCount: 1,
      hasCover: true,
    })
  })

  it('meldet Fehler beim Komprimieren', async () => {
    vi.mocked(compressImage).mockRejectedValueOnce(new Error('Das ist keine Bilddatei.'))
    renderGallery({ editable: true })
    pick([file('x.txt')])
    expect(await screen.findByRole('alert')).toHaveTextContent('keine Bilddatei')
    expect(addImage).not.toHaveBeenCalled()
  })

  it('sperrt das Hochladen bei 10 Fotos', () => {
    images = Array.from({ length: 10 }, (_, i) => img(`i${i}`))
    renderGallery({ editable: true })
    expect(screen.getByLabelText('Fotos auswählen')).toBeDisabled()
    expect(screen.getByText(/Mehr als 10 Fotos/)).toBeInTheDocument()
  })

  it('stoppt mitten im Stapel an der Grenze', async () => {
    images = Array.from({ length: 9 }, (_, i) => img(`i${i}`))
    renderGallery({ editable: true, coverImageId: 'i0' })
    pick([file('1.jpg'), file('2.jpg')])
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('höchstens 10'))
    expect(addImage).toHaveBeenCalledOnce()
  })

  it('setzt das Titelbild und löscht nach Bestätigung (Titelbild-Flag wird übergeben)', async () => {
    images = [img('a'), img('b')]
    renderGallery({ editable: true, coverImageId: 'a' })
    fireEvent.click(screen.getByRole('button', { name: 'Foto 2 als Titelbild setzen' }))
    await waitFor(() => expect(setCoverImage).toHaveBeenCalledWith('u1', 'p1', images[1]))

    fireEvent.click(screen.getByRole('button', { name: 'Foto 1 löschen' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deleteImage).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Foto 1 löschen' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Löschen' }))
    await waitFor(() => expect(deleteImage).toHaveBeenCalledWith('u1', 'p1', 'a', true))
  })
})

describe('ImageGallery: Hauptbild der Vollansicht', () => {
  const open = () => {
    images = [img('a')]
    renderGallery()
    fireEvent.click(screen.getByRole('button', { name: 'Foto 1 vergrößern' }))
    return screen.getByRole('dialog')
  }

  it('zeigt in der Galerie nur Vorschaubilder', () => {
    images = [img('a'), img('b')]
    renderGallery()
    const sources = screen.getAllByRole('img').map((e) => e.getAttribute('src'))
    expect(sources).toEqual(['data:thumb-a', 'data:thumb-b'])
  })

  it('zeigt beim Vergrößern erst das Vorschaubild mit „Lade Foto …“', () => {
    images = [{ ...img('a'), data: undefined }]
    renderGallery()
    fireEvent.click(screen.getByRole('button', { name: 'Foto 1 vergrößern' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('img')).toHaveAttribute('src', 'data:thumb-a')
    expect(within(dialog).getByRole('status')).toHaveTextContent('Lade Foto')
  })

  it('wechselt auf das Hauptbild, sobald es da ist', () => {
    mainData = { data: 'data:main-a', failed: false }
    const dialog = open()
    expect(dialog.querySelector('img')).toHaveAttribute('src', 'data:main-a')
    expect(within(dialog).queryByRole('status')).not.toBeInTheDocument()
  })

  it('meldet, wenn das Hauptbild nicht geladen werden kann', () => {
    mainData = { data: null, failed: true }
    const dialog = open()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('nicht geladen werden')
    expect(dialog.querySelector('img')).toHaveAttribute('src', 'data:thumb-a')
  })
})
