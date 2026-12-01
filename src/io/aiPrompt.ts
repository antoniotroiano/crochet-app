/** Platzhalter für den Wunsch der Nutzerin / des Nutzers. */
export const AI_PROMPT_PLACEHOLDER = '{{WUNSCH}}'

/** KI-Prompt zum Kopieren (wird auch in docs/import-format.md und in P10 angezeigt). */
export const AI_PROMPT_TEMPLATE = `Erstelle eine Häkelanleitung für: {{WUNSCH}}

Gib die Anleitung ausschließlich als JSON aus (kein Text davor oder danach) und halte dich genau an dieses Format:

{
  "format": "crochet-pattern",
  "version": 1,
  "title": "Kleiner Wal",
  "description": "Kurze Beschreibung, Markdown erlaubt.",
  "category": "Amigurumi",
  "tags": ["tier", "meer"],
  "difficulty": "anfaenger",
  "hookSize": "3 mm",
  "yarn": "Baumwolle, Lauflänge 125 m/50 g",
  "materials": ["Füllwatte", "Sicherheitsaugen 8 mm"],
  "abbreviations": { "fM": "feste Masche", "zun": "Zunahme" },
  "sections": [
    {
      "title": "Körper",
      "rows": [
        { "label": "R1", "instruction": "6 fM in Fadenring", "stitchCount": 6 },
        { "label": "R2", "instruction": "6 zun", "stitchCount": 12 },
        { "label": "R3–5", "instruction": "12 fM", "stitchCount": 12, "repeat": 3 }
      ]
    }
  ],
  "notes": "Optional, Markdown erlaubt."
}

Regeln:
- Sprache: Deutsch, deutsche Häkelabkürzungen (fM, Lm, Stb, zun, abn …); erkläre jede verwendete Abkürzung unter "abbreviations".
- "title" und "instruction" sind Pflicht, alle anderen Felder optional (weglassen, wenn unbekannt).
- "difficulty" ist einer von: "anfaenger", "mittel", "fortgeschritten".
- "stitchCount" ist die Maschenzahl am Ende der Reihe (ganze Zahl).
- Mehrere gleiche Reihen hintereinander als eine Reihe mit "repeat" (ganze Zahl ab 2) und passendem Label wie "R3–5".
- Ein Abschnitt pro Bauteil (z. B. "Kopf", "Arme"), in der Reihenfolge des Häkelns.
- Wird ein Bauteil mehrfach gehäkelt (z. B. zwei Arme), steht das im Abschnitt als "repeat" (ganze Zahl ab 2), die Reihen nur einmal.
- "tags" klein geschrieben. Keine IDs, keine weiteren Felder.`

export function buildAiPrompt(wish: string): string {
  const w = wish.trim() || '[hier den Wunsch eintragen, z. B. Amigurumi-Fuchs, 15 cm]'
  return AI_PROMPT_TEMPLATE.replace(AI_PROMPT_PLACEHOLDER, () => w)
}
