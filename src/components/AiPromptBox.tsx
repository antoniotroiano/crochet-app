import { useState } from 'react'
import { useToast } from '@/components/ui/toast-context'
import { buildAiPrompt } from '@/io/aiPrompt'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'

/** „Anleitung mit KI erstellen“: Prompt mit eigenem Wunsch zum Kopieren. */
export default function AiPromptBox() {
  const [wish, setWish] = useState('')
  const toast = useToast()
  const prompt = buildAiPrompt(wish)

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      toast.success('Kopiert. Füge den Text in deinen KI-Chat ein.')
    } catch {
      toast.error('Kopieren nicht möglich – bitte den Text markieren und selbst kopieren.')
    }
  }

  return (
    <Card as="section" className="space-y-3">
      <h2 className="text-lg font-semibold">1. Anleitung mit KI erstellen</h2>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Beschreibe deinen Wunsch und kopiere den fertigen Prompt in einen KI-Chat. Die KI antwortet
        im passenden Format (JSON); diese Antwort fügst du unten ein.
      </p>
      <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
        Dein Wunsch
        <Input
          value={wish}
          onChange={(e) => setWish(e.target.value)}
          placeholder="z. B. Amigurumi-Fuchs, 15 cm"
          className="mt-1"
        />
      </label>
      <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
        Prompt
        <Textarea
          readOnly
          rows={8}
          value={prompt}
          onFocus={(e) => e.currentTarget.select()}
          className="mt-1 font-mono"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void copy()}>
          <Copy size={18} aria-hidden="true" />
          Prompt kopieren
        </Button>
      </div>
    </Card>
  )
}
