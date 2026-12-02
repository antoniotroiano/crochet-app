import { useParams } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/Button'

interface Props {
  title: string
  note?: string
}

export default function PlaceholderPage({ title, note }: Props) {
  const { id } = useParams()
  return (
    <section>
      <h1 className="text-2xl font-bold">{title}</h1>
      {id && <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">ID: {id}</p>}
      <p className="mt-3 text-stone-600 dark:text-stone-400">
        {note ?? 'Platzhalter – folgt in einem späteren Paket.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <ButtonLink to="/new" variant="primary">
          Neue Anleitung
        </ButtonLink>
        <ButtonLink to="/">Zur Liste</ButtonLink>
      </div>
    </section>
  )
}
