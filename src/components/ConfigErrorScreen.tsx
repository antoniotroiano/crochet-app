export default function ConfigErrorScreen({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-bold text-red-700 dark:text-red-300">Konfiguration fehlt</h1>
      <p role="alert" className="mt-3 text-stone-700 dark:text-stone-300">
        {message}
      </p>
    </div>
  )
}
