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

| Feld                                    | Pflicht | Bedeutung                                                                |
| --------------------------------------- | ------- | ------------------------------------------------------------------------ |
| `format` / `version`                    | nein    | wenn angegeben: `"crochet-pattern"` / `1` (Version 2 siehe unten)        |
| `title`                                 | **ja**  | Titel                                                                    |
| `description`, `notes`                  | nein    | Markdown                                                                 |
| `category`, `hookSize`, `yarn`, `gauge` | nein    | Text                                                                     |
| `tags`                                  | nein    | Liste; wird klein geschrieben, ohne Duplikate                            |
| `difficulty`                            | nein    | `anfaenger`, `mittel` oder `fortgeschritten`                             |
| `materials`                             | nein    | Liste von Texten                                                         |
| `abbreviations`                         | nein    | Objekt `"Kürzel": "Erklärung"`                                           |
| `sections[].title` / `.notes`           | nein    | Abschnittstitel, Markdown-Notizen                                        |
| `sections[].repeat`                     | nein    | Durchgänge des ganzen Abschnitts („Arme 2×“; ganze Zahl ≥ 1, Standard 1) |
| `sections[].rows[].instruction`         | **ja**  | Anweisung                                                                |
| `sections[].rows[].label`               | nein    | z. B. `R1`; fehlt es, wird `R<n>` (Position im Abschnitt) vergeben       |
| `sections[].rows[].stitchCount`         | nein    | Maschenzahl am Reihenende (ganze Zahl ≥ 0)                               |
| `sections[].rows[].repeat`              | nein    | Wiederholungen (ganze Zahl ≥ 1, Standard 1)                              |

### Version 2 (Kleidung, Größen, Gruppen)

Mit `"version": 2` sind zusätzlich die folgenden Felder erlaubt (alle optional). Version 2 ist
**streng**: unbekannte Felder werden mit Pfad abgelehnt (z. B. `sections[0].rows[1].farbe: Unbekanntes Feld.`).
Version-1-Dateien werden weiter unverändert eingelesen. Der Export schreibt immer Version 2.
Ein vollständiges Beispiel ist `src/io/__fixtures__/testteil-v2.json`.

| Feld                          | Bedeutung                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `gauge`                       | Text oder Objekt: `stitches`, `rows` (Zahlen, auch Dezimal), `width`, `height`, `unit` (`cm`/`in`), `stitch`, `hookSize`, `note` |
| `measurements[]`              | `name`, `body` (Körpermaß), `finished` (Fertigmaß), `unit`; Anzeige als Tabelle                                                  |
| `yarnAmount`                  | `weight`, `unit` (`g`/`oz`), `skeins`, `skeinWeight`, `skeinLength` (m), `color`, `dyeLot`, `note`                               |
| `links[]`                     | `title`, `url` (nur `http://` oder `https://`)                                                                                   |
| `sizes`                       | Größen, z. B. `["S", "M", "L"]`                                                                                                  |
| `sections[].description`      | Markdown, steht über den Reihen                                                                                                  |
| `sections[].dimensions`       | `length`, `width`, `unit`                                                                                                        |
| `sections[].rows[].type`      | `row` (Standard), `round`, `step` (Arbeitsschritt ohne Maschenzahl), `group`                                                     |
| `sections[].rows[].rows`      | nur bei `group`: Reihen eines Durchgangs (`row`/`round`, keine verschachtelten Gruppen)                                          |
| `…rows[].rows[].stitchChange` | Änderung der Maschenzahl gegenüber der vorigen Reihe (ganze Zahl, nur in Gruppen)                                                |

- **`step`**: `stitchCount` und `repeat` sind nicht erlaubt. Schritte erscheinen als Hinweis und zählen nicht als Reihe.
- **`group`**: `repeat` = Durchgänge, `stitchCount` = Maschenzahl nach dem letzten Durchgang. Der Reihenzähler
  löst die Gruppe in Einzelreihen auf (Labels aus dem Bereich, z. B. `R28–57` → R28 … R57, mit berechneter
  Maschenzahl).
- **Warnungen** (Import geht trotzdem): Maschenzahl vor der Gruppe + Summe aller `stitchChange` × Durchgänge
  ≠ `stitchCount`; Bereich im Label (`R28–57`) passt nicht zur Zahl der Reihen (auch bei normalen Reihen mit `repeat`).
- **Größen**: Sind `sizes` gesetzt, dürfen `stitchCount`, `repeat`, `stitchChange`, `label`, `instruction`,
  `measurements[].body/finished`, `dimensions.length/width`, `yarnAmount.weight/skeins` und `sections[].repeat`
  ein Objekt pro Größe sein (`{ "S": 54, "M": 60, "L": 66 }`). Jeder Schlüssel muss in `sizes` stehen und alle
  Größen müssen vorkommen. Die App zeigt oben eine Größenauswahl; die Wahl gilt auch im Häkelmodus.
- Im **Editor** lassen sich Art (Reihe/Runde/Schritt) und Abschnittsbeschreibung ändern. Gruppen, Werte pro Größe,
  Maschenprobe-Objekt, Maße, Garnmenge und Links sind dort schreibgeschützt und bleiben beim Speichern erhalten.
- **Markdown** bleibt beim Umfang von Version 1: Werte pro Größe erscheinen als `54/60/66`, Gruppen als Zeile mit
  eingerückten Reihen.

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
- `## Überschrift` = Abschnitt; endet sie auf `xN` (z. B. `## Arme x2`), wird der Abschnitt N-mal gehäkelt (`repeat`). Ein Abschnitt namens **Notizen** ist die freie Notiz der ganzen Anleitung.
- Listeneintrag (`-`, `*`, `+` oder `1.`) = Reihe: `- LABEL: Anweisung`. Das Label darf fett sein (`**R1:**`). Ohne `LABEL:` wird `R<n>` vergeben.
  Ein Label ist der kurze Text (bis 24 Zeichen, ohne Komma) vor dem ersten Doppelpunkt; beginnt er mit einer Zahl und enthält Buchstaben (`6 fM: …`), gilt er als Teil der Anweisung.
- `(Zahl)` am Ende der Reihe = `stitchCount`; `xN` am Ende (nach `(Zahl)`) = `repeat`, z. B. `- R3–5: 12 fM (12) x3`.
- Absatztext in einem Abschnitt (kein Listeneintrag) = Abschnittsnotizen.
- Listeneinträge vor der ersten `##`-Überschrift landen in einem Abschnitt „Anleitung“.
- Eingerückte Folgezeilen direkt unter einer Reihe gehören zur Anweisung dieser Reihe.

## 3. Backup (`crochet-backup`)

Das vollständige Backup (Einstellungen → „Vollständiges Backup“) sichert alle **aktiven** Anleitungen
(nicht den Papierkorb) mit Fortschritt, Fotos und Zeitstempeln in einer `.json`-Datei. Es ist kein
Austauschformat für andere Programme, sondern für den Umzug und die Sicherung: Wiederherstellen auf der
Importseite (auch in einem neuen Konto). Die Datei kann groß sein, weil die Fotos als Data-URL darin stehen.

```json
{
  "format": "crochet-backup",
  "version": 1,
  "exportedAt": "2026-12-01T10:00:00.000Z",
  "patterns": [
    {
      "id": "Ab3dEf…",
      "title": "Kleiner Wal",
      "tags": ["tier"],
      "materials": [],
      "sections": [
        {
          "id": "s1",
          "title": "Körper",
          "rows": [{ "id": "r1", "label": "R1", "instruction": "6 fM" }]
        }
      ],
      "source": "manual",
      "progress": {
        "sectionId": "s1",
        "rowId": "r1",
        "repeatDone": 0,
        "doneRowIds": [],
        "freeCounter": 0,
        "status": "in_arbeit"
      },
      "coverImageId": "i1",
      "coverThumb": "data:image/webp;base64,…",
      "createdAt": 1767340800000,
      "updatedAt": 1780000000000,
      "images": [
        {
          "id": "i1",
          "data": "data:image/webp;base64,…",
          "thumb": "data:image/webp;base64,…",
          "width": 1280,
          "height": 960,
          "caption": "Fertig",
          "createdAt": 1767340900000
        }
      ]
    }
  ]
}
```

Jede Anleitung enthält dieselben Felder wie das Anleitungsmodell (ohne `ownerId` und `deletedAt`), dazu `id`,
`progress`, die Zeitstempel (`createdAt`, `updatedAt`, Millisekunden seit 1970) und `images`.

| Feld                             | Pflicht | Bedeutung                                                         |
| -------------------------------- | ------- | ----------------------------------------------------------------- |
| `format` / `version`             | **ja**  | `"crochet-backup"` / `1`; andere Versionen werden abgelehnt       |
| `exportedAt`                     | nein    | ISO-Zeitpunkt, wird in der Vorschau angezeigt                     |
| `patterns[].id`                  | **ja**  | Original-ID; gleiche ID im Konto = Dublette                       |
| `patterns[].progress`            | **ja**  | Fortschritt wie in der App (Reihe, Wiederholung, Zähler, Status)  |
| `patterns[].createdAt/updatedAt` | **ja**  | Zeitstempel; Zeitpunkte in der Zukunft werden auf „jetzt“ gekürzt |
| `patterns[].images`              | nein    | höchstens 10 Fotos, nur `data:image/…`; Größen wie in der App     |
| `images[].createdAt`             | **ja**  | bestimmt die Reihenfolge der Fotos (älteste zuerst)               |

**Wiederherstellen:** Die Vorschau zeigt je Anleitung die Zahl der Fotos und ob sie schon vorhanden ist.
Ungültige Einträge werden mit Pfad angezeigt und übersprungen, die gültigen lassen sich trotzdem wiederherstellen.
Dubletten (gleiche `id`, auch im Papierkorb) werden wahlweise **übersprungen** (Standard) oder **als Kopie** mit
neuer ID und dem Zusatz „ (Kopie)“ im Titel angelegt. Alle anderen behalten ihre ID, ein zweites Wiederherstellen
derselben Datei erkennt sie daher als Dubletten. Ein Titelbild ohne zugehöriges Foto wird entfernt, veraltete
Reihen-IDs im Fortschritt werden bereinigt.

## 4. KI-Prompt zum Kopieren

`{{WUNSCH}}` durch den eigenen Wunsch ersetzen (z. B. „Amigurumi-Fuchs, 15 cm“), den Text in einen KI-Chat
einfügen und die Antwort in der App importieren. Derselbe Text steht als Konstante in `src/io/aiPrompt.ts`.

```text
Erstelle eine Häkelanleitung für: {{WUNSCH}}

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
- "tags" klein geschrieben. Nur JSON ausgeben. Keine IDs, keine weiteren Felder.
```
