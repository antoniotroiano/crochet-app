/** Platzhalter für den Wunsch der Nutzerin / des Nutzers. */
export const AI_PROMPT_PLACEHOLDER = '{{WUNSCH}}'

/** KI-Prompt zum Kopieren (Importformat Version 2; steht auch in docs/import-format.md und auf der Importseite). */
export const AI_PROMPT_TEMPLATE = `Erstelle eine Häkelanleitung für: {{WUNSCH}}

Gib die Anleitung ausschließlich als JSON aus (kein Text davor oder danach) und halte dich genau an dieses Format:

{
  "format": "crochet-pattern",
  "version": 2,
  "title": "Einfacher Pullunder",
  "description": "Kurze Beschreibung, Markdown erlaubt.",
  "category": "Kleidung",
  "tags": ["pullunder", "kleidung"],
  "difficulty": "mittel",
  "hookSize": "5 mm",
  "yarn": "Merino, Lauflänge 100 m/50 g",
  "yarnAmount": { "weight": { "S": 350, "M": 400 }, "unit": "g", "skeinWeight": 50, "skeinLength": 100 },
  "gauge": { "stitches": 14, "rows": 11, "width": 10, "height": 10, "unit": "cm", "stitch": "hStb", "hookSize": "5 mm" },
  "sizes": ["S", "M"],
  "measurements": [
    { "name": "Brustumfang", "body": { "S": 88, "M": 96 }, "finished": { "S": 96, "M": 104 }, "unit": "cm" }
  ],
  "materials": ["Wollnadel", "Maschenmarkierer"],
  "abbreviations": { "Lm": "Luftmasche", "fM": "feste Masche", "hStb": "halbes Stäbchen", "abn": "Abnahme", "R": "Reihe", "Rd": "Runde" },
  "sections": [
    {
      "title": "Rückenteil",
      "description": "Von unten nach oben gehäkelt.",
      "dimensions": { "length": 55, "width": { "S": 48, "M": 52 }, "unit": "cm" },
      "rows": [
        { "type": "step", "label": "Anschlag", "instruction": { "S": "69 Lm anschlagen", "M": "75 Lm anschlagen" } },
        { "type": "row", "label": "R1", "instruction": "1 hStb in die 3. Lm ab Nadel, dann 1 hStb in jede Lm", "stitchCount": { "S": 67, "M": 73 } },
        { "type": "row", "label": "R2–40", "instruction": "2 Lm, hStb in jede M", "stitchCount": { "S": 67, "M": 73 }, "repeat": 39 },
        {
          "type": "group",
          "label": "R41–50",
          "instruction": "5-mal: 1 R mit Abnahmen, 1 R glatt",
          "repeat": 5,
          "stitchCount": { "S": 57, "M": 63 },
          "rows": [
            { "type": "row", "instruction": "2 Lm, je 1 abn am Anfang und Ende", "stitchChange": -2 },
            { "type": "row", "instruction": "2 Lm, hStb in jede M", "stitchChange": 0 }
          ]
        }
      ]
    },
    {
      "title": "Halsbündchen",
      "rows": [
        { "type": "step", "label": "Nähen", "instruction": "Schulternähte schließen." },
        { "type": "round", "label": "Rd1–3", "instruction": "fM rundherum, mit Km schließen", "repeat": 3 }
      ]
    }
  ],
  "links": [{ "title": "Video: halbe Stäbchen", "url": "https://www.example.com/video" }],
  "notes": "Optional, Markdown erlaubt."
}

Regeln:
- Sprache: Deutsch, deutsche Häkelabkürzungen (fM, Lm, Stb, zun, abn …); erkläre jede verwendete Abkürzung unter "abbreviations".
- Immer "version": 2 verwenden.
- "title" ist Pflicht, "instruction" bei jeder Reihe, Runde und jedem Schritt. Alle anderen Felder sind optional (weglassen, wenn unbekannt).
- "difficulty" ist einer von: "anfaenger", "mittel", "fortgeschritten".
- "stitchCount" ist die Maschenzahl am Ende der Reihe (ganze Zahl).
- Mehrere gleiche Reihen hintereinander als eine Reihe mit "repeat" (ganze Zahl ab 2) und passendem Label wie "R3–5". Der Bereich im Label muss zur Anzahl passen.
- Ein Abschnitt pro Bauteil (z. B. "Rückenteil", "Ärmel"), in der Reihenfolge des Häkelns.
- Wird ein Bauteil mehrfach gehäkelt (z. B. zwei Ärmel), steht das im Abschnitt als "repeat" (ganze Zahl ab 2), die Reihen nur einmal.
- Bei Kleidung immer "gauge", "measurements" und "dimensions" je Teil angeben, wenn bekannt. Einheiten: "cm" oder "in"; Garnmenge in "g".
- Anschlag, Markieren, Nähen, Spannen und Anprobe als "type": "step" (ohne "stitchCount" und "repeat").
- Runden als "type": "round", Reihen als "type": "row".
- Wechselnde Folgen (z. B. „alle 5 R 1 zun“) als "type": "group" mit "repeat" (Anzahl Durchgänge) und "rows" (nur "row" oder "round", keine Gruppen in Gruppen) statt vieler Einzelzeilen. Jede Reihe der Gruppe hat "stitchChange" (Änderung der Maschenzahl gegenüber der vorigen Reihe, ganze Zahl); "stitchCount" der Gruppe ist die Maschenzahl nach dem letzten Durchgang. "stitchChange" nur innerhalb von Gruppen.
- Mehrere Größen nur über "sizes" und Objekte pro Größe, z. B. "stitchCount": { "S": 54, "M": 60 }; jedes solche Objekt nennt alle Größen. Erlaubt bei "stitchCount", "repeat", "stitchChange", "instruction", "label", "measurements[].body/finished", "dimensions.length/width", "yarnAmount.weight/skeins". Ist "repeat" größenabhängig, das Label weglassen oder ebenfalls pro Größe angeben.
- "tags" klein geschrieben. Nur JSON ausgeben. Keine IDs, keine weiteren Felder.`

export function buildAiPrompt(wish: string): string {
  const w = wish.trim() || '[hier den Wunsch eintragen, z. B. Amigurumi-Fuchs, 15 cm]'
  return AI_PROMPT_TEMPLATE.replace(AI_PROMPT_PLACEHOLDER, () => w)
}
