import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { buttonClass } from '@/components/ui/button-styles'
import Card from '@/components/ui/Card'
import { MAX_IMAGES_PER_PATTERN, type PatternImage } from '@/domain/image'
import { addImage, deleteImage, setCoverImage } from '@/firebase/imagesRepo'
import { useAuth } from '@/hooks/useAuth'
import { useImageData } from '@/hooks/useImageData'
import { usePatternImages } from '@/hooks/usePatternImages'
import { compressImage } from '@/lib/imageCompress'
import { awaitIfOnline } from '@/lib/online'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ErrorNotice from '@/components/ui/ErrorNotice'
import Loading from '@/components/ui/Loading'
import { useToast } from '@/components/ui/toast-context'

interface Props {
  patternId: string
  coverImageId?: string
  /** Mit Hochladen, Löschen und „Als Titelbild“; sonst nur ansehen. */
  editable?: boolean
}

export default function ImageGallery({ patternId, coverImageId, editable = false }: Props) {
  const { user } = useAuth()
  const { images, loading, error } = usePatternImages(patternId)
  const [viewing, setViewing] = useState<number | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [pendingRemove, setPendingRemove] = useState<{ image: PatternImage; index: number } | null>(
    null,
  )
  const toast = useToast()

  const full = images.length >= MAX_IMAGES_PER_PATTERN

  async function upload(files: File[]) {
    if (!user) return
    // Fotos von Kamera/Galerie nacheinander verarbeiten (Speicher schonen), Grenze beachten.
    let count = images.length
    let hasCover = Boolean(coverImageId)
    for (const file of files) {
      if (count >= MAX_IMAGES_PER_PATTERN) {
        toast.error(`Es sind höchstens ${MAX_IMAGES_PER_PATTERN} Fotos pro Anleitung möglich.`)
        break
      }
      try {
        setBusy(`Foto „${file.name}“ wird verarbeitet …`)
        const compressed = await compressImage(file)
        const { committed } = addImage(user.uid, patternId, compressed, {
          imageCount: count,
          hasCover,
        })
        await awaitIfOnline(committed)
        count += 1
        hasCover = true
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Das Foto konnte nicht gespeichert werden.')
        break
      }
    }
    setBusy(null)
  }

  async function run(action: () => Promise<void>) {
    try {
      await awaitIfOnline(action())
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
    }
  }

  function remove() {
    if (!user || !pendingRemove) return
    const { image } = pendingRemove
    setPendingRemove(null)
    void run(() => deleteImage(user.uid, patternId, image.id, image.id === coverImageId))
  }

  if (!editable && !loading && images.length === 0 && !error) return null

  return (
    <Card as="section" aria-label="Fotos" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl">Fotos</h2>
        <span className="text-sm text-stone-600 dark:text-stone-400">
          {images.length} von {MAX_IMAGES_PER_PATTERN}
        </span>
      </div>

      {error && <ErrorNotice>{error}</ErrorNotice>}
      {loading && <Loading label="Lade Fotos …" />}

      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, i) => (
            <li key={image.id} className="space-y-1">
              <button
                type="button"
                onClick={() => setViewing(i)}
                aria-label={`Foto ${i + 1} vergrößern`}
                className="relative block w-full overflow-hidden rounded-2xl bg-stone-100 dark:bg-stone-800"
              >
                <img
                  src={image.thumb}
                  alt={image.caption ?? `Foto ${i + 1}`}
                  className="aspect-square w-full object-cover"
                />
                {image.id === coverImageId && (
                  <span className="absolute left-1 top-1 rounded-full bg-brand-600 px-2 py-0.5 text-xs text-white">
                    Titelbild
                  </span>
                )}
              </button>
              {editable && (
                <div className="flex flex-wrap gap-1">
                  {image.id !== coverImageId && (
                    <Button
                      onClick={() =>
                        user && void run(() => setCoverImage(user.uid, patternId, image))
                      }
                      className="px-2 text-xs"
                      aria-label={`Foto ${i + 1} als Titelbild setzen`}
                    >
                      Als Titelbild
                    </Button>
                  )}
                  <Button
                    onClick={() => setPendingRemove({ image, index: i })}
                    className="px-2 text-xs"
                    aria-label={`Foto ${i + 1} löschen`}
                  >
                    Löschen
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <div className="space-y-2">
          <label
            className={buttonClass({
              variant: 'primary',
              className: `cursor-pointer ${full || busy ? 'pointer-events-none opacity-50' : ''}`,
            })}
          >
            Foto hinzufügen
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={full || busy !== null}
              aria-label="Fotos auswählen"
              className="sr-only"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                e.target.value = ''
                if (files.length > 0) void upload(files)
              }}
            />
          </label>
          {full && (
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Mehr als {MAX_IMAGES_PER_PATTERN} Fotos sind nicht möglich. Lösche erst eins.
            </p>
          )}
          {busy && (
            <p role="status" className="text-sm text-stone-600 dark:text-stone-400">
              {busy}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={pendingRemove !== null}
        title={`Foto ${(pendingRemove?.index ?? 0) + 1} löschen?`}
        confirmLabel="Löschen"
        onConfirm={remove}
        onCancel={() => setPendingRemove(null)}
      >
        Das Foto wird endgültig entfernt.
      </ConfirmDialog>

      {viewing !== null && images[viewing] && (
        <Lightbox
          patternId={patternId}
          images={images}
          index={viewing}
          onIndex={setViewing}
          onClose={() => setViewing(null)}
        />
      )}
    </Card>
  )
}

interface LightboxProps {
  patternId: string
  images: PatternImage[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}

/** Vollbildansicht: Schließen mit Esc/Tippen, Pfeiltasten und Buttons zum Blättern. */
function Lightbox({ patternId, images, index, onIndex, onClose }: LightboxProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const image = images[index]
  const { data, failed } = useImageData(patternId, image)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' && index < images.length - 1) onIndex(index + 1)
      else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, images.length, onIndex, onClose])

  const nav =
    'absolute top-1/2 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white disabled:hidden'
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto ${index + 1} von ${images.length}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
      onClick={onClose}
    >
      <img
        src={data ?? image.thumb}
        alt={image.caption ?? `Foto ${index + 1}`}
        className="max-h-full max-w-full object-contain"
      />
      {data === null && (
        <p
          role={failed ? 'alert' : 'status'}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-sm text-white"
        >
          {failed ? 'Das Foto konnte nicht geladen werden.' : 'Lade Foto …'}
        </p>
      )}
      <button
        ref={closeRef}
        type="button"
        aria-label="Schließen"
        onClick={onClose}
        className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] standalone:top-[calc(1rem+env(safe-area-inset-top))] inline-flex size-12 items-center justify-center rounded-full bg-black/50 text-white"
      >
        <X size={24} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Vorheriges Foto"
        disabled={index === 0}
        onClick={(e) => {
          e.stopPropagation()
          onIndex(index - 1)
        }}
        className={`${nav} left-3`}
      >
        <ChevronLeft size={28} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Nächstes Foto"
        disabled={index === images.length - 1}
        onClick={(e) => {
          e.stopPropagation()
          onIndex(index + 1)
        }}
        className={`${nav} right-3`}
      >
        <ChevronRight size={28} aria-hidden="true" />
      </button>
    </div>
  )
}
