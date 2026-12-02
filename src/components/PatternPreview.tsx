import type { PatternDraft } from '@/domain/pattern'
import { rowSummary } from '@/domain/pattern'
import Markdown from './Markdown'
import SectionView from './SectionView'
import { PatternFacts, PatternLinks } from './PatternFacts'
import { activeSize } from '@/domain/structure'

/** Schreibgeschützte Vorschau eines Entwurfs (Import), baut auf den Bausteinen der Detailansicht auf. */
export default function PatternPreview({ draft }: { draft: PatternDraft }) {
  const facts = [draft.category, draft.hookSize && `Nadel ${draft.hookSize}`, draft.yarn].filter(
    Boolean,
  )
  return (
    <div className="space-y-3">
      <div>
        <h3 className="break-words text-xl">{draft.title}</h3>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {draft.sections.length} Abschnitt(e), {rowSummary(draft)}
          {facts.length > 0 && ` · ${facts.join(' · ')}`}
        </p>
        {draft.tags.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1" aria-label="Tags">
            {draft.tags.map((t) => (
              <li
                key={t}
                className="rounded-full bg-brand-50 dark:bg-brand-950 px-2 py-0.5 text-xs text-brand-800 dark:text-brand-200"
              >
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
      {draft.description && <Markdown source={draft.description} />}
      {draft.sizes && draft.sizes.length > 0 && (
        <p className="text-sm text-stone-700 dark:text-stone-300">
          Größen: {draft.sizes.join(', ')} (Vorschau zeigt {activeSize(draft)})
        </p>
      )}
      <PatternFacts pattern={draft} size={activeSize(draft)} />
      {draft.sections.map((s) => (
        <SectionView key={s.id} section={s} sizes={draft.sizes} progress={draft.progress} />
      ))}
      {draft.links && draft.links.length > 0 && <PatternLinks links={draft.links} />}
      {draft.notes && (
        <div className="text-sm">
          <h4 className="font-semibold">Notizen</h4>
          <Markdown source={draft.notes} />
        </div>
      )}
    </div>
  )
}
