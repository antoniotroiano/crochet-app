# Importformat

Anleitungen lassen sich als `.json`- oder `.md`-Datei (oder durch Einfügen von Text) importieren.
Beide Formate enthalten dieselben Angaben; IDs werden beim Einlesen automatisch erzeugt.
Fehlende optionale Felder bekommen Standardwerte. Pflicht ist nur der **Titel**
(und bei JSON je Reihe die `instruction`).

Dateiendung `.json` → JSON, `.md`/`.markdown` → Markdown, `.txt` oder andere → nach Inhalt
(beginnt mit `{` → JSON, sonst Markdown). Ein umschließender Code-Block (` ```json `)
aus einem KI-Chat ist erlaubt.

## 1. JSON-Format

```json
{
  "format": "crochet-pattern",
  "version": 1,
  "title": "Kleiner Wal",
  "description": "Ein Amigurumi-Wal, ca. 12 cm.",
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
```

| Feld                                    | Pflicht | Bedeutung                                                          |
| --------------------------------------- | ------- | ------------------------------------------------------------------ |
| `format` / `version`                    | nein    | wenn angegeben: `"crochet-pattern"` / `1`                          |
| `title`                                 | **ja**  | Titel                                                              |
| `description`, `notes`                  | nein    | Markdown                                                           |
| `category`, `hookSize`, `yarn`, `gauge` | nein    | Text                                                               |
| `tags`                                  | nein    | Liste; wird klein geschrieben, ohne Duplikate                      |
| `difficulty`                            | nein    | `anfaenger`, `mittel` oder `fortgeschritten`                       |
| `materials`                             | nein    | Liste von Texten                                                   |
| `abbreviations`                         | nein    | Objekt `"Kürzel": "Erklärung"`                                     |
| `sections[].title` / `.notes`           | nein    | Abschnittstitel, Markdown-Notizen                                  |
| `sections[].rows[].instruction`         | **ja**  | Anweisung                                                          |
| `sections[].rows[].label`               | nein    | z. B. `R1`; fehlt es, wird `R<n>` (Position im Abschnitt) vergeben |
| `sections[].rows[].stitchCount`         | nein    | Maschenzahl am Reihenende (ganze Zahl ≥ 0)                         |
| `sections[].rows[].repeat`              | nein    | Wiederholungen (ganze Zahl ≥ 1, Standard 1)                        |

## 2. Markdown-Format

```markdown
---
title: Kleiner Wal
category: Amigurumi
tags: [tier, meer]
difficulty: anfaenger
hookSize: 3 mm
yarn: Baumwolle, Lauflänge 125 m/50 g
materials: [Füllwatte, Sicherheitsaugen 8 mm]
abbreviations:
  fM: feste Masche
  zun: Zunahme
---

Ein Amigurumi-Wal, ca. 12 cm.

## Körper

- R1: 6 fM in Fadenring (6)
- R2: 6 zun (12)
- R3–5: 12 fM (12) x3

## Notizen

Optional, Markdown erlaubt.
```

Regeln:

- **Frontmatter** (zwischen `---`) = Metadaten; Felder wie im JSON (`title`, `category`, `tags`, `difficulty`, `hookSize`, `yarn`, `materials`, `gauge`, `abbreviations`).
- Fehlt `title:`, wird eine Überschrift `# Titel` verwendet.
- Text vor der ersten `##`-Überschrift = Beschreibung.
- `## Überschrift` = Abschnitt. Ein Abschnitt namens **Notizen** ist die freie Notiz der ganzen Anleitung.
- Listeneintrag (`-`, `*`, `+` oder `1.`) = Reihe: `- LABEL: Anweisung`. Das Label darf fett sein (`**R1:**`). Ohne `LABEL:` wird `R<n>` vergeben.
  Ein Label ist der kurze Text (bis 24 Zeichen, ohne Komma) vor dem ersten Doppelpunkt; beginnt er mit einer Zahl und enthält Buchstaben (`6 fM: …`), gilt er als Teil der Anweisung.
- `(Zahl)` am Ende der Reihe = `stitchCount`; `xN` am Ende (nach `(Zahl)`) = `repeat`, z. B. `- R3–5: 12 fM (12) x3`.
- Absatztext in einem Abschnitt (kein Listeneintrag) = Abschnittsnotizen.
- Listeneinträge vor der ersten `##`-Überschrift landen in einem Abschnitt „Anleitung“.
- Eingerückte Folgezeilen direkt unter einer Reihe gehören zur Anweisung dieser Reihe.

## 3. KI-Prompt zum Kopieren

`{{WUNSCH}}` durch den eigenen Wunsch ersetzen (z. B. „Amigurumi-Fuchs, 15 cm“), den Text in einen KI-Chat
einfügen und die Antwort in der App importieren. Derselbe Text steht als Konstante in `src/io/aiPrompt.ts`.

```text
Erstelle eine Häkelanleitung für: {{WUNSCH}}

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
- Ein Abschnitt pro Bauteil (z. B. "Kopf", "Arme (2x)"), in der Reihenfolge des Häkelns.
- "tags" klein geschrieben. Keine IDs, keine weiteren Felder.
```
