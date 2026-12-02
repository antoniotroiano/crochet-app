import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { checkForUpdate, type UpdateCheck } from '@/pwa/updates'

const MESSAGE: Record<UpdateCheck, string> = {
  current: 'Du nutzt die neueste Version.',
  loading: 'Eine neue Version wird geladen. Die App startet gleich neu.',
  offline: 'Ohne Netz kann ich nicht nach Updates suchen.',
  failed: 'Die Suche hat nicht geklappt. Versuch es später noch einmal.',
  unsupported:
    'Hier läuft die App ohne Offline-Modus, du hast beim Neuladen immer die neueste Version.',
}

export default function AppUpdateCard() {
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<UpdateCheck>()

  async function check() {
    setChecking(true)
    setResult(await checkForUpdate())
    setChecking(false)
  }

  return (
    <Card as="section" aria-labelledby="update-title" className="space-y-3">
      <h2 id="update-title" className="text-xl">
        App-Update
      </h2>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Die App sucht selbst nach neuen Versionen. Hier kannst du es sofort anstoßen.
      </p>
      <Button disabled={checking} onClick={() => void check()}>
        <RefreshCw size={18} aria-hidden="true" />
        {checking ? 'Suche …' : 'Nach Updates suchen'}
      </Button>
      {result && (
        <p role="status" className="text-sm font-semibold">
          {MESSAGE[result]}
        </p>
      )}
    </Card>
  )
}
