import { useState } from 'react'
import { buildAiPrompt } from '@/io/aiPrompt'
import { btnGhost, inputClass } from '@/components/editor/styles'

/** „Anleitung mit KI erstellen“: Prompt mit eigenem Wunsch zum Kopieren. */
export default function AiPromptBox() {
  const [wish, setWish] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const prompt = buildAiPrompt(wish)

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      setStatus('Kopiert. Füge den Text in deinen KI-Chat ein.')
    } catch {
      setStatus('Kopieren nicht möglich – bitte den Text markieren und selbst kopieren.')
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="text-lg font-semibold">Anleitung mit KI erstellen</h2>
      <p className="text-sm text-stone-600">
        Beschreibe deinen Wunsch, kopiere den fertigen Text in einen KI-Chat und importiere die
        Antwort oben.
      </p>
      <label className="block text-sm font-medium text-stone-700">
        Dein Wunsch
        <input
          value={wish}
          onChange={(e) => setWish(e.target.value)}
          placeholder="z. B. Amigurumi-Fuchs, 15 cm"
          className={inputClass}
        />
      </label>
      <label className="block text-sm font-medium text-stone-700">
        Prompt
        <textarea
          readOnly
          rows={8}
          value={prompt}
          onFocus={(e) => e.currentTarget.select()}
          className={`${inputClass} font-mono text-xs`}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void copy()} className={btnGhost}>
          Prompt kopieren
        </button>
        {status && (
          <p role="status" className="text-sm text-stone-600">
            {status}
          </p>
        )}
      </div>
    </section>
  )
}
