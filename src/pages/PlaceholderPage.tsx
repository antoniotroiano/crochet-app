import { Link, useParams } from 'react-router-dom'

interface Props {
  title: string
  note?: string
}

export default function PlaceholderPage({ title, note }: Props) {
  const { id } = useParams()
  return (
    <section>
      <h1 className="text-2xl font-bold">{title}</h1>
      {id && <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">ID: {id}</p>}
      <p className="mt-3 text-stone-600 dark:text-stone-400">
        {note ?? 'Platzhalter – folgt in einem späteren Paket.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/new"
          className="inline-flex min-h-11 items-center rounded-lg bg-rose-600 px-4 text-white"
        >
          Neue Anleitung
        </Link>
        <Link
          to="/pattern/demo"
          className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 dark:border-stone-600 px-4"
        >
          Beispiel-Detail
        </Link>
      </div>
    </section>
  )
}
