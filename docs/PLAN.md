# Häkel-App – Bauplan

> **Für die umsetzende Session (Sonnet):** Lies zuerst die Abschnitte 1–5 komplett.
> Bearbeite dann **genau ein Paket pro Session**, in der Reihenfolge unten.
> Hake am Ende eines Pakets die Checkbox in der Paketübersicht (Abschnitt 6) ab und
> trage unter „Notizen der Umsetzung“ (Abschnitt 8) kurz ein, was abweicht oder offen ist.
> Erfinde keine neuen Funktionen außerhalb des Pakets. Wenn etwas unklar ist: nachfragen.

## 1. Ziel der App
Eine Web-App (auch als App auf dem Handy installierbar), in der man Häkelanleitungen
speichert, bearbeitet, durchsucht und beim Häkeln Schritt für Schritt abarbeitet.

- Anleitungen **selbst schreiben** (Editor in der App).
- Anleitungen **importieren**: eine `.json`- oder `.md`-Datei (z. B. von einer KI erzeugt)
  hochladen oder Text einfügen → wird als Eintrag gespeichert.
- **Sync**: Daten liegen in der Cloud (Firebase Firestore). Handy und Laptop zeigen
  sofort denselben Stand. Offline lesen und weiterzählen geht auch; Änderungen werden
  nachgeladen, sobald wieder Netz da ist.
- **Mehrere Nutzer**: Jede Person hat ein eigenes Konto und sieht nur ihre eigenen Anleitungen.
- Version 1 enthält: Reihenzähler/Fortschritt, Fotos, Tags und Suche, Export.
- UI-Sprache: **Deutsch**.

## 2. Rahmenbedingungen
- **Nur kostenlose Dienste.**
  - Hosting: GitHub Pages (statische Dateien), gebaut und veröffentlicht mit GitHub Actions.
  - Backend: Firebase **Spark-Plan** (kostenlos): Authentication und Cloud Firestore.
  - **Kein Firebase Storage** (braucht für neue Projekte den Blaze-Plan). Fotos werden
    komprimiert in Firestore gespeichert (siehe Paket 11).
  - Keine Cloud Functions (ebenfalls Blaze-Plan).
- Die Firebase-Web-Konfiguration (apiKey usw.) ist **kein Geheimnis**; die Sicherheit
  kommt allein aus den Firestore-Sicherheitsregeln. Sie wird trotzdem über
  `VITE_`-Umgebungsvariablen eingespielt, damit man das Projekt wechseln kann.
- GitHub Pages kann keine Server-Weiterleitungen → **HashRouter** (`/#/pattern/123`).

## 3. Tech-Stack
| Bereich | Wahl |
|---|---|
| Build | Vite, TypeScript (strict) |
| UI | React 18+, React Router (HashRouter) |
| Styling | Tailwind CSS |
| Validierung | zod |
| Backend | Firebase JS SDK v10+ (modular): `firebase/auth`, `firebase/firestore` |
| Markdown | `front-matter` (Frontmatter lesen, läuft im Browser) + `marked` (Anzeige) |
| PWA | `vite-plugin-pwa` |
| Tests | Vitest + @testing-library/react |
| Qualität | ESLint, Prettier |

Paketmanager: `npm`. Node 20+.

## 4. Ordnerstruktur (Ziel)
```
crochet-app/
  docs/PLAN.md                 ← diese Datei
  docs/import-format.md        ← Importformat + KI-Prompt (Paket 3)
  firestore.rules              ← Sicherheitsregeln (Paket 5)
  firebase.json                ← nur für Regel-Deploy/Emulator
  .env.example                 ← VITE_FIREBASE_* Platzhalter
  .github/workflows/deploy.yml ← GitHub Pages Deploy (Paket 6)
  public/                      ← Icons, Manifest-Bilder
  src/
    main.tsx, App.tsx, routes.tsx
    domain/        ← Typen, zod-Schemas, reine Logik (kein React, kein Firebase)
      pattern.ts
      progress.ts
    io/            ← Import/Export (rein, gut testbar)
      importJson.ts, importMarkdown.ts, exportJson.ts, exportMarkdown.ts
    firebase/      ← Init, Auth, Repositories
      app.ts, auth.ts, patternsRepo.ts, imagesRepo.ts
    hooks/         ← usePatterns, usePattern, useAuth …
    components/    ← wiederverwendbare UI-Bausteine
    pages/         ← LoginPage, PatternListPage, PatternDetailPage, PatternEditPage, ImportPage, SettingsPage
    lib/           ← imageCompress.ts, ids.ts, dates.ts
  tests/ oder *.test.ts neben den Dateien
```

## 5. Datenmodell
### 5.1 TypeScript-Typen (in `src/domain/pattern.ts`, mit zod-Schema daneben)
```ts
type Difficulty = 'anfaenger' | 'mittel' | 'fortgeschritten';

interface Row {
  id: string;            // nanoid
  label: string;         // z. B. "R1", "Runde 3–5"
  instruction: string;   // z. B. "6 fM in Fadenring"
  stitchCount?: number;  // Maschen am Ende der Reihe
  repeat?: number;       // wie oft wiederholen (Standard 1)
}

interface Section {
  id: string;
  title: string;         // z. B. "Kopf", "Arme (2x)"
  notes?: string;        // Markdown
  rows: Row[];
}

interface Pattern {
  id: string;
  ownerId: string;       // Firebase uid
  title: string;
  description?: string;  // Markdown
  category?: string;     // z. B. "Amigurumi", "Decke"
  tags: string[];        // klein geschrieben, ohne Duplikate
  difficulty?: Difficulty;
  hookSize?: string;     // z. B. "3,5 mm"
  yarn?: string;
  materials: string[];   // Füllwatte, Sicherheitsaugen …
  gauge?: string;        // Maschenprobe
  abbreviations?: Record<string, string>; // "fM": "feste Masche"
  sections: Section[];
  notes?: string;        // freie Notizen (Markdown)
  coverImageId?: string;
  source: 'manual' | 'import';
  progress: Progress;
  createdAt: Timestamp;  // Firestore serverTimestamp
  updatedAt: Timestamp;
}

interface Progress {
  sectionId?: string;     // aktueller Abschnitt
  rowId?: string;         // aktuelle Reihe
  repeatDone: number;     // erledigte Wiederholungen der aktuellen Reihe
  doneRowIds: string[];   // abgehakte Reihen
  freeCounter: number;    // freier Zähler (unabhängig von Reihen)
  status: 'offen' | 'in_arbeit' | 'fertig';
}
```

### 5.2 Firestore-Struktur
```
users/{uid}                               ← Profil: displayName, createdAt
users/{uid}/patterns/{patternId}          ← Pattern (ohne id-Feld, id = Dokument-ID)
users/{uid}/patterns/{patternId}/images/{imageId}
    { data: string (Base64 WebP), width, height, caption?, createdAt }
```
- Bilder sind bewusst **nicht** im Pattern-Dokument (1-MB-Grenze pro Dokument, und die
  Liste soll ohne Bilddaten schnell laden).
- Liste der Anleitungen = eine Abfrage auf `users/{uid}/patterns`, sortiert nach `updatedAt`.
  Suche und Tag-Filter laufen **im Browser** (für einige hundert Einträge völlig ausreichend).

### 5.3 Sicherheitsregeln (Kern, Paket 5)
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
Zusätzlich in Paket 5: Größe/Pflichtfelder prüfen (`title` ist String, `ownerId == uid`).

## 6. Paketübersicht
Jedes Paket ist so geschnitten, dass es in einer Session fertig wird und am Ende
etwas Lauffähiges und Getestetes steht.

- [x] **P0** Firebase-Projekt einrichten (macht der Mensch, Anleitung unten)
- [x] **P1** Projektgerüst
- [x] **P2** Domänenmodell und Schemas
- [x] **P3** Import/Export-Logik (ohne UI) + Importformat-Doku
- [x] **P4** Firebase-Anbindung und Login
- [x] **P5** Datenzugriff (Repository, Hooks, Offline, Regeln)
- [x] **P6** Deployment auf GitHub Pages
- [x] **P7** Anleitungsliste mit Suche und Tags
- [x] **P8** Detailansicht
- [x] **P9** Editor (anlegen/bearbeiten/löschen)
- [x] **P10** Import- und Export-Oberfläche
- [x] **P11** Fotos
- [x] **P12** Häkelmodus mit Reihenzähler
- [x] **P13** PWA und Feinschliff

Abhängigkeiten: P1 → P2 → P3; P1 → P4 → P5 → P6; P7–P13 brauchen P5.
P3 und P4 können getauscht werden.

## 7. Pakete im Detail

### P0 – Firebase-Projekt einrichten (manuell, Mensch)
Die Session gibt diese Schritte dem Menschen aus, falls noch nicht erledigt, und wartet.
1. https://console.firebase.google.com → „Projekt hinzufügen“ (Analytics nicht nötig). Plan bleibt **Spark**.
2. Produktkategorien → Sicherheit → Authentication → „Los gehts“ → Tab „Anmeldemethode“ →
   Anbieter aktivieren: **Google** und **E-Mail/Passwort**.
3. Produktkategorien → Datenbanken und Speicher → Firestore Database → erstellen, Standort `eur3` (Europa), Produktionsmodus.
4. Einstellungen → Projekteinstellungen → Tab „Allgemein“ → ganz unten „Meine Apps“ → Symbol `</>` (Web) →
   App-Spitzname eingeben, **Firebase Hosting nicht ankreuzen** → „App registrieren“ →
   den angezeigten `firebaseConfig`-Block notieren (bleibt später unter „Meine Apps“ abrufbar).
5. Authentication → Einstellungen → Autorisierte Domains: `<github-user>.github.io` hinzufügen
   (`localhost` ist bereits drin).
6. Werte in `.env.local` eintragen (Vorlage `.env.example`, kommt in P1) und als
   GitHub-Repository-Secrets anlegen (kommt in P6).

**Fertig, wenn:** Konfigurationswerte vorliegen.

### P1 – Projektgerüst
**Ziel:** Lauffähiges leeres React-Projekt mit allen Werkzeugen.
**Schritte:**
1. `npm create vite@latest . -- --template react-ts`
2. Abhängigkeiten installieren: `react-router-dom`, `zod`, `nanoid`, `firebase`, `marked`, `front-matter`;
   dev: `tailwindcss` (+ Vite-Plugin bzw. PostCSS laut aktueller Tailwind-Doku), `vitest`,
   `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `eslint`, `prettier`.
3. `tsconfig` strict, Pfad-Alias `@/` → `src/`.
4. `vite.config.ts`: `base: './'` (funktioniert auf GitHub Pages unabhängig vom Repo-Namen), Vitest-Konfiguration (jsdom).
5. Ordnerstruktur aus Abschnitt 4 als leere Ordner/Platzhalter anlegen.
6. `App.tsx` mit `HashRouter` und Platzhalterseiten: `/` (Liste), `/login`, `/pattern/:id`,
   `/pattern/:id/edit`, `/new`, `/import`, `/settings`.
7. Einfaches Layout: Kopfzeile mit App-Name „Maschenwerk“ (Arbeitstitel), mobil zuerst (max-w-3xl, große Tippflächen).
8. `.env.example` mit `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`. `.gitignore` enthält `.env.local`.
9. npm-Skripte: `dev`, `build`, `preview`, `test`, `lint`, `format`.
10. `README.md` kurz: Start lokal, Verweis auf `docs/PLAN.md`.
11. `git init`, erster Commit.

**Abnahme:** `npm run dev` zeigt Layout und Navigation; `npm run build`, `npm run lint`, `npm test` laufen fehlerfrei (ein Beispieltest).

### P2 – Domänenmodell und Schemas
**Ziel:** Alle Typen und Validierungen an einem Ort, ohne Firebase.
**Dateien:** `src/domain/pattern.ts`, `src/domain/progress.ts`, `src/lib/ids.ts`, Tests.
**Schritte:**
1. zod-Schemas für `Row`, `Section`, `Progress`, `Pattern` laut 5.1; Typen per `z.infer`.
   Zeitstempel im Domänenmodell als `Date` bzw. Millisekunden; Umwandlung in Firestore-Timestamps erst in P5.
2. `PatternDraft` = Pattern ohne `id`, `ownerId`, Zeitstempel (für Editor und Import).
3. Hilfsfunktionen: `createEmptyPattern()`, `normalizeTags(tags)` (trim, lowercase, ohne Duplikate),
   `countRows(pattern)`, `emptyProgress()`.
4. `src/domain/progress.ts` (reine Funktionen, für P12):
   `nextRow(pattern, progress)`, `prevRow(...)`, `toggleRowDone(...)`, `incrementRepeat(...)`,
   `percentDone(pattern, progress)`. Wiederholungen (`repeat`) beachten: erst wenn `repeatDone == repeat`, geht es zur nächsten Reihe.
5. Unit-Tests für alle Funktionen (Grenzfälle: leere Abschnitte, letzte Reihe, Reihe mit repeat 3).

**Abnahme:** `npm test` grün, keine `any`.

### P3 – Import/Export-Logik + Importformat-Doku
**Ziel:** Dateien zuverlässig in `PatternDraft` umwandeln und zurück. Reine Funktionen, keine UI.
**Dateien:** `src/io/*.ts`, Tests mit Beispieldateien in `src/io/__fixtures__/`, `docs/import-format.md`.

**JSON-Format** (`format: "crochet-pattern"`, `version: 1`):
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
    { "title": "Körper", "rows": [
      { "label": "R1", "instruction": "6 fM in Fadenring", "stitchCount": 6 },
      { "label": "R2", "instruction": "6 zun", "stitchCount": 12 },
      { "label": "R3–5", "instruction": "12 fM", "stitchCount": 12, "repeat": 3 }
    ]}
  ],
  "notes": "Optional, Markdown erlaubt."
}
```
IDs fehlen im Import und werden beim Einlesen erzeugt. Fehlende optionale Felder → Standardwerte.

**Markdown-Format:**
```markdown
---
title: Kleiner Wal
category: Amigurumi
tags: [tier, meer]
difficulty: anfaenger
hookSize: 3 mm
yarn: Baumwolle
materials: [Füllwatte, Sicherheitsaugen 8 mm]
---

Beschreibungstext (alles vor der ersten ##-Überschrift).

## Körper
- R1: 6 fM in Fadenring (6)
- R2: 6 zun (12)
- R3–5: 12 fM (12) x3

## Notizen
Freier Text.
```
Regeln: Frontmatter = Metadaten · `## Überschrift` = Abschnitt · Listeneintrag `- LABEL: Anweisung` = Reihe ·
`(Zahl)` am Ende = `stitchCount` · `xN` am Ende = `repeat` · Absatztext in einem Abschnitt = `section.notes` ·
ein Abschnitt namens „Notizen“ = `pattern.notes` · Listeneintrag ohne `LABEL:` → Label automatisch `R<n>`.

**Schritte:**
1. `importJson(text): Result<PatternDraft, ImportError[]>` – JSON parsen, mit zod prüfen, verständliche deutsche Fehlermeldungen (mit Feldpfad).
2. `importMarkdown(text): Result<...>` – nach den Regeln oben; tolerant (Leerzeilen, `*` statt `-`, `Runde 1:`).
3. `importAuto(fileName, text)` – wählt nach Endung (`.json`, `.md`, `.markdown`, `.txt`) bzw. Inhalt (beginnt mit `{`).
4. `exportJson(pattern)` und `exportMarkdown(pattern)` – erzeugen genau die obigen Formate (ohne ownerId, progress, Bilder).
5. Tests: Rundreise `import(export(x)) ≈ x` für beide Formate; kaputtes JSON; fehlender Titel; Markdown ohne Frontmatter.
6. `docs/import-format.md`: beide Formate erklären + **fertiger KI-Prompt** zum Kopieren, z. B.
   „Erstelle eine Häkelanleitung für … Gib sie ausschließlich als JSON im folgenden Format aus: …“.
   Denselben Prompt-Text als Konstante `src/io/aiPrompt.ts` ablegen (wird in P10 angezeigt).

**Abnahme:** Tests grün; die Beispieldateien aus dieser Doku lassen sich importieren.

### P4 – Firebase-Anbindung und Login
**Voraussetzung:** P0 erledigt, `.env.local` vorhanden.
**Dateien:** `src/firebase/app.ts`, `src/firebase/auth.ts`, `src/hooks/useAuth.tsx`, `src/pages/LoginPage.tsx`, `src/components/RequireAuth.tsx`.
**Schritte:**
1. `app.ts`: `initializeApp` mit `import.meta.env.VITE_FIREBASE_*`; Firestore mit
   `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`
   (Offline-Cache, wird in P5 genutzt). Klare Fehlermeldung, wenn Env-Werte fehlen.
2. `auth.ts`: `signInWithGoogle()` (Popup; auf Mobilgeräten bei Fehler auf Redirect ausweichen),
   `signUpWithEmail`, `signInWithEmail`, `sendPasswordReset`, `signOut`. Persistenz `browserLocalPersistence`.
3. `AuthProvider` + `useAuth()` mit `{ user, loading }` über `onAuthStateChanged`.
4. Beim ersten Login `users/{uid}` mit `displayName`, `createdAt` anlegen (`setDoc` mit `merge: true`).
5. `LoginPage`: Google-Button, E-Mail/Passwort-Formular (Umschalter Anmelden/Registrieren), „Passwort vergessen“.
   Firebase-Fehlercodes in deutsche Texte übersetzen (`auth/wrong-password`, `auth/email-already-in-use` …).
6. `RequireAuth` schützt alle Routen außer `/login`; Abmelden-Button in der Kopfzeile.

**Abnahme:** Lokal mit Google und mit E-Mail anmelden, Seite neu laden → bleibt angemeldet, Abmelden funktioniert.

### P5 – Datenzugriff (Repository, Hooks, Offline, Regeln)
**Dateien:** `src/firebase/patternsRepo.ts`, `src/hooks/usePatterns.ts`, `src/hooks/usePattern.ts`, `firestore.rules`, `firebase.json`.
**Schritte:**
1. Firestore-Converter `patternConverter` (Domäne ↔ Firestore, Timestamps umwandeln, mit zod beim Lesen prüfen; ungültige Dokumente loggen und überspringen statt abstürzen).
2. Repository: `createPattern(uid, draft)`, `updatePattern(uid, id, partial)`, `deletePattern(uid, id)` (löscht auch die `images`-Subcollection), `updateProgress(uid, id, progress)`.
   `updatedAt` immer `serverTimestamp()`.
3. Hooks mit `onSnapshot` (Echtzeit-Sync!): `usePatterns()` → `{ patterns, loading, error }`, `usePattern(id)`.
   `includeMetadataChanges` nicht nötig; optional Anzeige „offline“ über `navigator.onLine`.
4. Schreibvorgänge nicht blockierend gestalten: Offline-Schreiben landet im Cache und wird später gesendet. UI nicht auf das Promise warten lassen, wenn offline.
5. `firestore.rules` laut 5.3 plus Validierung: bei `create/update` auf Patterns muss `request.resource.data.ownerId == uid` und `title is string && title.size() > 0 && title.size() < 200` gelten.
6. Regeln deployen: Anleitung für den Menschen (`npx firebase-tools login`, `npx firebase-tools deploy --only firestore:rules`) oder Regeln in der Konsole einfügen.
7. Vorübergehend eine Debug-Schaltfläche „Test-Anleitung anlegen“ auf der Startseite (in P7 entfernen).

**Abnahme:** In zwei Browserfenstern (oder Laptop + Handy über `npm run dev -- --host`) angemeldet: Anlegen in einem Fenster erscheint sofort im anderen. Ein zweiter Nutzer sieht die Daten nicht.

### P6 – Deployment auf GitHub Pages
**Schritte:**
1. GitHub-Repo anlegen (Mensch) und pushen.
2. `.github/workflows/deploy.yml`: bei Push auf `main` → `npm ci`, `npm test`, `npm run build` mit Env aus Secrets (`VITE_FIREBASE_*`), dann `actions/upload-pages-artifact` + `actions/deploy-pages`.
3. Mensch: Repo → Settings → Pages → Source „GitHub Actions“; Secrets anlegen; Domain in Firebase autorisieren (P0, Schritt 5).
4. README um Deploy-Abschnitt ergänzen.

**Abnahme:** App unter `https://<user>.github.io/<repo>/` erreichbar, Login funktioniert dort, Daten wie lokal.

### P7 – Anleitungsliste mit Suche und Tags
**Dateien:** `src/pages/PatternListPage.tsx`, `src/components/PatternCard.tsx`, `src/components/TagFilter.tsx`, `src/domain/search.ts` (+ Test).
**Schritte:**
1. Karten: Titel, Kategorie, Tags, Status (offen/in Arbeit/fertig), Fortschritt in %, Datum. (Titelbild folgt in P11.)
2. Suchfeld: durchsucht Titel, Beschreibung, Tags, Kategorie, Garn (ohne Groß-/Kleinschreibung, ohne Akzente). Logik als reine Funktion `filterPatterns(patterns, query, tags, status)` mit Tests.
3. Tag-Filter (Chips, Mehrfachauswahl = UND), Statusfilter, Sortierung (zuletzt geändert / Titel).
4. Filterzustand in der URL (`?q=&tags=`), damit Zurück-Navigation ihn behält.
5. Leerer Zustand: Hinweis + Buttons „Neue Anleitung“ und „Importieren“. Schwebender „+“-Button auf dem Handy.
6. Debug-Button aus P5 entfernen.

**Abnahme:** Suche und Filter reagieren sofort; Test für `filterPatterns` grün.

### P8 – Detailansicht
**Dateien:** `src/pages/PatternDetailPage.tsx`, `src/components/SectionView.tsx`, `src/components/Markdown.tsx`.
**Schritte:**
1. Kopf: Titel, Metadaten (Nadel, Garn, Schwierigkeit, Materialien, Maschenprobe), Tags.
2. Abkürzungsliste aufklappbar.
3. Abschnitte mit Reihen (Label, Anweisung, Maschenzahl, Wiederholung); abgehakte Reihen ausgegraut (aus `progress`).
4. Markdown sicher rendern (`marked`, HTML im Eingabetext escapen).
5. Aktionen: Bearbeiten, Häkelmodus starten (P12, vorerst deaktiviert), Exportieren (P10), Löschen mit Bestätigung.
6. Nicht vorhandene ID → „Nicht gefunden“ mit Link zur Liste.

**Abnahme:** Importierte Beispiel-Anleitung (über Konsole/Debug angelegt) wird vollständig und gut lesbar auf Handy-Breite angezeigt.

### P9 – Editor
**Dateien:** `src/pages/PatternEditPage.tsx`, `src/components/editor/*`.
**Schritte:**
1. Ein Formular für Neu (`/new`) und Bearbeiten (`/pattern/:id/edit`), arbeitet auf `PatternDraft`.
2. Metadatenfelder; Tags als Chip-Eingabe mit Vorschlägen aus vorhandenen Tags; Materialien als Liste.
3. Abschnitte hinzufügen/umbenennen/löschen/verschieben (Hoch/Runter-Buttons, kein Drag & Drop nötig).
4. Reihen pro Abschnitt: hinzufügen, löschen, verschieben, „Reihe duplizieren“. Komfort: Feld „Schnell-Eingabe“, in das man mehrere Zeilen im Markdown-Reihenformat aus P3 einfügt (`R1: 6 fM (6)`) → wird mit dem Parser aus P3 in Reihen umgewandelt.
5. Validierung mit zod vor dem Speichern, Fehler am Feld anzeigen. Titel Pflicht.
6. Ungespeicherte Änderungen: Warnung beim Verlassen. Speichern → zurück zur Detailansicht.
7. Beim Bearbeiten: `progress.doneRowIds` von gelöschten Reihen bereinigen.

**Abnahme:** Neue Anleitung mit 2 Abschnitten und 5 Reihen anlegen, bearbeiten, erscheint sofort auf zweitem Gerät.

### P10 – Import- und Export-Oberfläche
**Dateien:** `src/pages/ImportPage.tsx`, `src/components/ExportMenu.tsx`, `src/pages/SettingsPage.tsx`.
**Schritte:**
1. Importseite mit drei Wegen: Datei wählen (`accept=".json,.md,.markdown,.txt"`, auch mehrere), Drag & Drop, Text einfügen (Textarea, z. B. direkt aus dem KI-Chat).
2. Nach dem Einlesen **Vorschau** (wiederverwendet Komponenten aus P8) mit Fehlerliste aus P3. Buttons „Speichern“ und „Im Editor öffnen“ (übergibt Draft an P9).
3. Mehrere Dateien → Liste mit Status je Datei, „Alle gültigen speichern“.
4. Bereich „Anleitung mit KI erstellen“: zeigt den Prompt aus `src/io/aiPrompt.ts` mit Kopieren-Button und Feld für den Wunsch („Amigurumi-Fuchs, 15 cm“), das in den Prompt eingesetzt wird.
5. Export in der Detailansicht: „Als JSON“ / „Als Markdown“ herunterladen (Blob + Download-Link), Dateiname aus Titel (Umlaute ersetzen).
6. Einstellungen: „Alle Anleitungen exportieren“ als eine JSON-Datei `{ format: "crochet-pattern-collection", version: 1, patterns: [...] }`; Import erkennt dieses Format ebenfalls (in `importAuto` ergänzen + Test).

**Abnahme:** Beispieldateien aus `docs/import-format.md` per Datei und per Einfügen importieren; Export und erneuter Import ergeben dieselbe Anleitung.

### P11 – Fotos
**Dateien:** `src/lib/imageCompress.ts`, `src/firebase/imagesRepo.ts`, `src/hooks/usePatternImages.ts`, `src/components/ImageGallery.tsx`.
**Schritte:**
1. `compressImage(file)`: per `createImageBitmap` + Canvas auf max. 1280 px lange Seite, `toBlob('image/webp', 0.8)`; falls > 300 KB, Qualität schrittweise senken; Ergebnis als Base64-String. Zusätzlich ein Vorschaubild 320 px.
2. Speicherung: `users/{uid}/patterns/{id}/images/{imageId}` mit `data`, `thumb`, `width`, `height`, `caption`, `createdAt`. Hartes Limit: Dokument < 900 KB, sonst Fehlermeldung.
3. Regeln ergänzen: `request.resource.data.data.size() < 900000`. Max. 10 Fotos pro Anleitung (in der UI prüfen).
4. Galerie in Detailansicht: Vorschaubilder laden, Vollbild beim Antippen; im Editor hochladen (auch Kamera auf dem Handy: `accept="image/*"` mit `capture` optional), löschen, als Titelbild setzen (`coverImageId`).
5. Liste (P7) zeigt das Vorschaubild des Titelbildes: dafür `coverThumb` (nur das kleine Base64, < 30 KB) zusätzlich im Pattern-Dokument speichern.

**Abnahme:** Handyfoto hochladen → erscheint nach Sekunden auf dem Laptop; Firestore-Dokumentgröße bleibt unter der Grenze.

### P12 – Häkelmodus mit Reihenzähler
**Dateien:** `src/pages/CrochetModePage.tsx` (Route `/pattern/:id/crochet`), nutzt `src/domain/progress.ts` aus P2.
**Schritte:**
1. Vollbild-Ansicht, für das Handy optimiert: aktueller Abschnitt, **aktuelle Reihe groß**, Maschenzahl, „Wiederholung 2 von 3“, Vorschau der nächsten Reihe.
2. Große Buttons: „Fertig / Weiter“ (markiert Reihe bzw. Wiederholung), „Zurück“, „Rückgängig“.
3. Freier Zähler (+ / − / zurücksetzen) zum Maschenzählen.
4. Fortschritt wird bei jeder Aktion über `updateProgress` gespeichert → auf anderen Geräten sichtbar; Schreibvorgänge entprellen (300 ms).
5. Bildschirm wach halten mit Screen Wake Lock API (wenn verfügbar, still ignorieren sonst).
6. Status automatisch: erste Aktion → `in_arbeit`, letzte Reihe erledigt → `fertig` (mit kleiner Glückwunsch-Meldung). Button „Fortschritt zurücksetzen“ mit Bestätigung.
7. In der Detailansicht: Reihe antippen → als aktuelle Reihe setzen.

**Abnahme:** Auf dem Handy 3 Reihen weiterschalten, Laptop zeigt sofort denselben Stand; offline weiterzählen und nach Reconnect synchronisiert.

### P13 – PWA und Feinschliff
**Schritte:**
1. `vite-plugin-pwa`: Manifest (Name, Icons 192/512, `display: standalone`, Themenfarbe), Service Worker cacht die App-Dateien (`registerType: 'autoUpdate'`), Hinweis „Neue Version verfügbar“.
2. Icons in `public/` (einfaches Häkelnadel-/Wollknäuel-Motiv als SVG → PNG).
3. Dunkelmodus (Tailwind `dark:` nach Systemeinstellung).
4. Barrierefreiheit: Labels, Fokus sichtbar, Tippflächen ≥ 44 px.
5. Ladezustände und Fehlermeldungen überall einheitlich (Toast-Komponente).
6. Lighthouse auf der GitHub-Pages-URL laufen lassen, PWA installierbar prüfen (Android Chrome „Zum Startbildschirm“, iOS Safari „Zum Home-Bildschirm“).

**Abnahme:** App auf dem Handy installiert, startet offline mit zuletzt geladenen Anleitungen.

### Später (nicht Version 1)
- Anleitungen mit anderen Nutzern teilen (z. B. `sharedWith`-Liste oder öffentlicher Lese-Link per Kopie in `publicPatterns`).
- Garnvorrat verwalten, mehrere Fortschritte pro Anleitung (zweites Exemplar).

## 8. Notizen der Umsetzung
_(Hier trägt jede Session nach ihrem Paket ein: Datum, Paket, Abweichungen, offene Punkte.)_

- **2026-12-01 · P0 erledigt.** Firebase-Projekt-ID `crochet-app-45dd7`. Google- und E-Mail/Passwort-Login aktiv,
  Firestore angelegt, GitHub-Pages-Domain autorisiert. Die Web-Config hat der Mensch gespeichert:
  in P1 nach dem Wert fragen und `.env.local` damit anlegen (nicht committen).
- **2026-12-01 · P1 erledigt.** Abweichungen/offen:
  - Vite-Template liefert aktuell React 19, Vite 8, Vitest 5, Tailwind 4 (`@tailwindcss/vite`); TypeScript auf **~6.0** gepinnt,
    weil `typescript-eslint` TS 7 noch nicht unterstützt (Peer-Konflikt). Später auf TS 7 wechseln, sobald unterstützt.
  - Template-Linter oxlint durch ESLint (flat config) ersetzt, wie im Plan.
  - Zusätzlich: `@testing-library/dom` (Peer von testing-library/react), `src/test/setup.ts`, `.prettierrc`.
  - Platzhalterseiten teilen sich `PlaceholderPage.tsx`; werden in P4/P7–P10 durch echte Seiten ersetzt.
  - **`.env.local` fehlt noch:** Firebase-Web-Config wurde nicht übergeben, nur `.env.example` ist angelegt.
- **2026-12-01 · P2 erledigt.** Abweichungen/offen:
  - Zeitstempel im Domänenmodell als `number` (ms). `progress.ts` nimmt `Pick<Pattern, 'sections'>`, funktioniert also auch mit `PatternDraft`.
  - Semantik: `nextRow` zählt eine Wiederholung; nach der letzten wird die Reihe abgehakt und die nächste aktuell (leere Abschnitte werden übersprungen).
    Nach der letzten Reihe: Status `fertig`, Cursor bleibt dort (`repeatDone == repeat`). `prevRow` macht genau einen Schritt rückgängig.
    `incrementRepeat` zählt hoch (max. `repeat`), wechselt nie die Reihe. `percentDone` gewichtet nach Wiederholungen.
  - Status wird aus dem Fortschritt abgeleitet (`offen` / `in_arbeit` / `fertig`).
  - Für P12 („Reihe antippen → aktuell“) fehlt noch eine `setCurrentRow`-Funktion; dort ergänzen.
  - Titel-Schema verlangt nicht-leeren Titel (trim) – gilt auch für Importe.
- **2026-12-01 · P3 erledigt.** Abweichungen/offen:
  - Gemeinsame Hilfen: `result.ts` (`Result`, `ImportError {path, message}`, `formatImportError`), `build.ts` (Zwischenformat → `PatternDraft`, vergibt IDs/Labels), `text.ts`, `zodErrors.ts`, `shared.ts`.
  - Toleranter als im Plan: `format`/`version` im JSON optional (wenn angegeben, müssen sie stimmen); `null`-Felder, „Anfänger“ statt `anfaenger`,
    Code-Zaun/Text drumherum (KI-Chat), BOM, CRLF, `**R1:**`, `1.`-Listen, eingerückte Folgezeilen. Fehlendes Label → `R<n>` (Position im Abschnitt).
  - Markdown: Listeneinträge vor der ersten `##` landen in Abschnitt „Anleitung“; Labelerkennung ist heuristisch (siehe `docs/import-format.md`).
  - `repeat: 1` wird beim Import weggelassen. Export nimmt keine ids, ownerId, progress, source, coverImageId mit.
  - Tests prüfen, dass `docs/import-format.md` die Fixtures und `AI_PROMPT_TEMPLATE` unverändert enthält → bei Änderungen an Prompt/Fixtures die Doku nachziehen.
  - Das Sammlungsformat (`crochet-pattern-collection`) kommt wie geplant in P10.
  - Hinweis: Prettier wandelte `/^\uFEFF/` in ein echtes BOM-Zeichen um (ESLint-Fehler); deshalb Prüfung per `charCodeAt`.
- **2026-12-01 · P4 umgesetzt, manuelle Abnahme steht aus.** Abweichungen/offen:
  - `.env.local`: `VITE_FIREBASE_APP_ID` und `VITE_FIREBASE_MESSAGING_SENDER_ID` waren vertauscht und wurden lokal getauscht (Werte nicht ausgegeben).
  - Fehlende Env-Werte crashen nicht beim Import: `app.ts` initialisiert lazy (`getFirebaseApp()`, `getDb()`); `AuthProvider` zeigt `ConfigErrorScreen`.
    Pflicht sind API_KEY, AUTH_DOMAIN, PROJECT_ID, APP_ID (Sender-ID wird nicht gebraucht).
  - Zusätzliche Datei `src/firebase/userProfile.ts` (`ensureUserProfile`): legt `users/{uid}` nur an, wenn es fehlt (so wird `createdAt` nicht überschrieben).
    **Solange die Firestore-Regeln (P5) nicht deployt sind, schlägt das mit `permission-denied` fehl** – wird nur geloggt, die Anmeldung bleibt unberührt.
  - Google: Popup; bei blockiertem Popup oder auf Mobilgeräten bei Fehler Redirect. Redirect-Fehler landen über `consumeRedirectResult` in `useAuth().error`.
  - Registrierung hat ein optionales Namensfeld. Nach dem Login geht es zur zuvor angefragten Seite zurück.
  - Automatisch geprüft: Lint, Build, 74 Tests, Anmeldeseite lädt im Browser ohne Konsolenfehler. **Nicht geprüft:** echte Anmeldung (Google/E-Mail), Reload-Persistenz, Abmelden.
  - Build meldet eine Chunk-Größen-Warnung (Firebase, ~500 kB); unkritisch, ggf. in P13.
- **2026-12-01 · P5 erledigt.** Regeln deployt, Abnahme durch den Menschen bestanden (Echtzeit-Sync zwischen Fenstern, Trennung der Nutzer). (P4-Abnahme durch den Menschen bestanden: Google-/E-Mail-Login, Reload, Abmelden.)
  - Neue Dateien: `patternConverter.ts` (reine Funktionen `toCreateData`, `toUpdateData`, `fromFirestore`, `stripUndefined`), `patternsRepo.ts`, `usePatterns`, `usePattern`, `useOnline` (Offline-Banner im Layout), `lib/online.ts` (`awaitIfOnline`).
  - `createPattern` gibt `{ id, committed }` zurück (ID steht sofort fest; `committed` erst nach Server-Bestätigung). UI soll `awaitIfOnline(...)` nutzen, nie blind awaiten.
    `updatePattern`: `undefined` im Partial löscht das Feld. `deletePattern` löscht erst `images`, dann die Anleitung (scheitert das Laden der Bilder, wird nur gewarnt).
    Subscriptions (`subscribePatterns/subscribePattern`) liegen im Repo; die Hooks sind dünn. Ungültige Dokumente werden geloggt und übersprungen.
  - `firestore.rules`: Statt des Wildcards `{document=**}` gibt es getrennte Matches (Profil, Anleitungen mit Validierung, Bilder), weil ein Wildcard die Validierung aushebeln würde.
    Validiert: ownerId == uid, Titel 1–199 Zeichen, tags/materials/sections = list, progress = map, `updatedAt == request.time`, `createdAt` unveränderlich. Bilder-Größenlimit folgt in P11.
  - **Regeln getestet** mit dem Emulator (`npm run test:rules`, braucht Java; 7 Tests grün). Läuft nicht in `npm test`. Dev-Abhängigkeiten `firebase-tools` und `@firebase/rules-unit-testing` dafür ergänzt.
  - `firebase.json` und `.firebaserc` (Projekt `crochet-app-45dd7`) angelegt. Regeln sind deployt (bei Änderungen an `firestore.rules` erneut `npx firebase-tools deploy --only firestore:rules`).
  - Debug-Seite `src/pages/DebugListPage.tsx` ersetzt die Startseite („Test-Anleitung anlegen“, Löschen). **In P7 entfernen** (zusammen mit der Route in `routes.tsx`).
- **2026-12-01 · P6 erledigt.** App läuft auf GitHub Pages (`antoniotroiano.github.io`), Login funktioniert dort; Abnahme durch den Menschen bestanden.
  - `.github/workflows/deploy.yml`: bei Push auf `main` (und manuell): `npm ci` → `npm test` → `npm run build` mit `VITE_FIREBASE_*` aus Secrets → `configure-pages`/`upload-pages-artifact`/`deploy-pages`. Node 24 (alle Abhängigkeiten verlangen ≥ 22.12 bzw. Vitest ^24). Lint läuft nicht im Workflow (wie im Plan).
  - README um den Deploy-Abschnitt ergänzt (Schritte für Mensch). Es gibt noch kein Git-Remote und keine `gh`-CLI; Repo anlegen und pushen macht der Mensch.
  - Lokal geprüft: Lint, Test, Build; Build nutzt relative Pfade. Workflow läuft grün.
  - Hinweis: Nach dem ersten Deploy die Pages-Domain in Firebase autorisieren, sonst scheitert Google-Login (`auth/unauthorized-domain`).
  - 2026-12-01 Nachtrag: Erster Deploy zeigte „Konfiguration fehlt“ (Secrets beim Build leer). Workflow prüft die Secrets jetzt vor dem Build und bricht mit klarer Meldung ab.
- **2026-12-01 · P7 umgesetzt, manuelle Abnahme im Browser steht aus.**
  - Neu: `domain/search.ts` (`filterPatterns`, `sortPatterns`, `collectTags`, `normalizeText`) mit Tests, `PatternCard`, `TagFilter`, `PatternListPage`. Debug-Seite und ihre Route sind entfernt.
  - Suche: alle Suchwörter müssen vorkommen (UND), in Titel, Beschreibung, Kategorie, Garn, Tags; Tags UND-verknüpft. Filter (`q`, `tags`, `status`, `sort`) liegen in der URL.
  - Prettier hat in `normalizeText` das Regex-Escape für Akzente in echte Zeichen umgewandelt (Regex funktioniert, sieht im Editor aber leer aus).
  - Geprüft: Lint, 105 Tests, Build. Nicht im Browser angesehen.
- **2026-12-01 · P8 umgesetzt, manuelle Abnahme im Browser steht aus.**
  - Neu: `lib/markdown.ts` (`renderMarkdown`, mit Tests), `Markdown`, `SectionView`, `PatternDetailPage`; Route `/pattern/:id` zeigt jetzt die Detailseite.
  - Markdown-Sicherheit: rohes HTML wird escaped, nur `http(s):`/`mailto:`-Links (mit `rel=noopener`), Bilder werden nicht geladen (nur Alternativtext).
  - „Häkelmodus starten“ und „Exportieren“ sind deaktiviert (P12 bzw. P10). Löschen mit Bestätigung, danach zurück zur Liste. Aktuelle Reihe ist hervorgehoben, erledigte sind durchgestrichen.
  - Geprüft: Lint, 109 Tests, Build. Nicht im Browser angesehen. Nicht committet (Regel: nur der Mensch committet).
- **2026-12-01 · P9 umgesetzt, manuelle Abnahme im Browser steht aus.**
  - Neu: `domain/editor.ts` (`draftFromPattern`, `prepareForSave`, `validateDraft`, `moveItem`, `insertAfter`, `duplicateRow`), `cleanProgress` in `domain/progress.ts`, `io/quickRows.ts` (Schnell-Eingabe über `parseRowLine` aus P3), `components/editor/*` (`PatternForm`, `SectionEditor`, `RowEditor`, `TagInput`, `ListInput`, `Field`), `pages/PatternEditPage.tsx` für `/new` und `/pattern/:id/edit`. Tests für Logik und Formular.
  - **Router-Wechsel:** `App.tsx` nutzt jetzt `createHashRouter` + `RouterProvider` statt `<HashRouter>`, weil `useBlocker` (Warnung beim Verlassen) einen Daten-Router braucht. `App.test.tsx` nutzt dafür `createMemoryRouter`. Verhalten für die Nutzer unverändert (weiter `/#/…`).
  - Verlassen-Warnung: In-App-Navigation per Dialog („Verwerfen und verlassen“ / „Weiter bearbeiten“), Neuladen/Tab schließen per `beforeunload`. Beim Speichern ist sie aus.
  - Beim Speichern einer Bearbeitung wird der **aktuelle** Fortschritt aus der Datenbank bereinigt (nicht der vom Öffnen des Editors), damit Zählen auf einem anderen Gerät nicht überschrieben wird. Gelöschte Reihen fliegen aus `doneRowIds`; Cursor/Status werden neu abgeleitet.
  - Zusätzlich zu zod verlangt der Editor eine nicht-leere Anweisung je Reihe. Abkürzungen (`abbreviations`), `source`, `coverImageId` werden nicht bearbeitet, aber beim Speichern erhalten; ein Editor für Abkürzungen fehlt (nicht im Plan).
  - Neu startet mit einem leeren Abschnitt. Abschnitt mit Reihen löschen fragt per `window.confirm`.
  - Geprüft: Lint, tsc, 130 Tests, Build. Nicht im Browser angesehen (insb. Handy-Breite, Echtzeit auf zweitem Gerät). Nicht committet.
- **2026-12-01 · P10 umgesetzt, manuelle Abnahme im Browser steht aus.**
  - Neu: `io/exportCollection.ts` (`crochet-pattern-collection`), `io/importFile.ts`, `lib/download.ts` (`safeFileName`, `downloadTextFile`), `components/PatternPreview`, `ExportMenu`, `AiPromptBox`, `pages/ImportPage`, `pages/SettingsPage`. Tests für Sammlung, Dateinamen, Download und Seiten.
  - **Abweichung:** Die Sammlungserkennung steht nicht in `importAuto` (das liefert weiter genau eine Anleitung), sondern in `importFile(fileName, text)` → Liste von Einträgen. Ungültige Einträge einer Sammlung blockieren die anderen nicht; Fehlerpfade heißen `patterns[i].…`. Die Importseite nutzt `importFile`.
  - Importseite: Dateiauswahl (mehrere) und Drag & Drop, Text einfügen, Vorschau je Eintrag, „Speichern“, „Im Editor öffnen“ (Entwurf per Router-State an `/new`, dort mit zod geprüft), „Alle gültigen speichern“. Gespeichert wird mit `source: 'import'`.
  - Detailansicht: „Exportieren“ ist jetzt ein Menü (JSON/Markdown), Dateiname aus dem Titel (Umlaute ersetzt). Einstellungen: „Alle Anleitungen exportieren“. Die Sammlung enthält keinen Fortschritt und keine Fotos.
  - Der aus dem Editor-Import kommende Entwurf zählt dort nicht als „ungespeichert“ (keine Verlassen-Warnung).
  - Geprüft: Lint, tsc, 147 Tests, Build. Nicht im Browser ausprobiert (echter Datei-Dialog, Drag & Drop, Clipboard, Download). Nicht committet.
- **2026-12-01 · P11 umgesetzt. Manuell offen: Regeln deployen und Foto-Abnahme (Handy → Laptop).**
  - **Regeln müssen erneut deployt werden:** `npx firebase-tools deploy --only firestore:rules` (neue Bildregeln und `coverThumb`-Grenze). Emulator-Tests (`npm run test:rules`) laufen: 10 grün.
  - Neu: `domain/image.ts` (Grenzen, `scaleToFit`, `imageSizeProblem`), `lib/imageCompress.ts` (`compressImage`, `encodeWithin`), `firebase/imagesRepo.ts` (`addImage`, `deleteImage`, `setCoverImage`, `subscribeImages`), `hooks/usePatternImages`, `components/ImageGallery` (inkl. Vollbild). Pattern-Schema um `coverThumb` erweitert.
  - Bilder liegen als **Data-URL** (`data:image/webp;base64,…`) in `data`/`thumb`, damit das Bildformat flexibel ist: Safari kann WebP oft nicht erzeugen, dann wird JPEG genommen. Qualität 0,8, bei > 300 KB schrittweise niedriger, dann kleinere Maße. Vorschau 320 px, höchstens 20 KB Binärdaten (< 30.000 Zeichen).
  - Regeln für Bilder: `data` < 900.000 Zeichen und `data + thumb` < 900.000, `thumb` < 30.000, `width`/`height` ganze Zahlen, `createdAt == request.time`, Bilddaten nach dem Anlegen unveränderlich. Höchstens 10 Fotos wird nur in der UI/im Repo geprüft (Regeln können nicht zählen).
  - Zusatz gegenüber dem Plan: Das **erste Foto wird automatisch Titelbild** (atomar im selben Batch); beim Löschen des Titelbildes wird `coverImageId`/`coverThumb` mit entfernt.
  - Galerie: Detailansicht (nur ansehen, Vollbild mit Pfeilen/Esc), Editor (hochladen auch mehrere, „Als Titelbild“, Löschen mit Bestätigung; nur beim Bearbeiten, nicht bei „Neu“, weil die ID erst nach dem Speichern feststeht). Foto-Änderungen gelten sofort, nicht erst mit „Speichern“. Der Editor überschreibt beim Speichern das Titelbild nicht mit dem Stand vom Öffnen.
  - Bekannter Kompromiss: Der Client kann Firestore-Felder nicht einzeln laden. Die Galerie lädt daher pro Anleitung alle Foto-Dokumente samt Hauptbild (bis ca. 4 MB bei 10 Fotos; danach im Cache). Die Liste lädt nur `coverThumb`.
  - Geprüft: Lint, tsc, 171 Tests, Build, Regeltests; echte Komprimierung im Browser (synthetisches 4000×3000-Foto, 3,7 MB → 404.000 Zeichen WebP, Vorschau 26.600 Zeichen, 0,4 s). Nicht geprüft: Upload mit echtem Handyfoto, Sync auf zweites Gerät, Safari/iOS (JPEG-Rückfall). Nicht committet.
- **2026-12-01 · P12 umgesetzt. Manuell offen: Abnahme auf dem Handy (3 Reihen weiter, Laptop zeigt es sofort; offline weiterzählen und synchronisieren).**
  - Neu: `pages/CrochetModePage.tsx` (Route `/pattern/:id/crochet`), `hooks/useProgressSync.ts`, `hooks/useWakeLock.ts`; in `domain/progress.ts`: `setCurrentRow`, `adjustFreeCounter`, `locateCurrent`. Route liegt **außerhalb des Layouts** (Vollbild ohne Kopfzeile), aber hinter `RequireAuth`.
  - Oberfläche: aktueller Abschnitt, Reihe groß, Maschenzahl, „Wiederholung 2 von 3“, Vorschau der nächsten Reihe, Fortschrittsbalken, Offline-Hinweis. Große Buttons „Fertig / Weiter“, „Zurück“, „Rückgängig“; freier Zähler (+ / − / zurücksetzen); „Zurücksetzen“ mit Bestätigung; bei Abschluss „Geschafft!“-Meldung.
  - **„Zurück“ vs. „Rückgängig“:** „Zurück“ (`prevRow`) nimmt einen Zählschritt zurück. „Rückgängig“ stellt den Stand vor der letzten Aktion wieder her (bis 50 Schritte, nur für diese Sitzung; auch nach „Zurücksetzen“). Der freie Zähler ist davon ausgenommen (sonst müsste man 60 Maschen einzeln rückgängig machen).
  - **Speichern:** Änderungen gelten sofort lokal und werden 300 ms nach der letzten Änderung per `updateProgress` gespeichert; beim Verlassen/Ausblenden der Seite sofort. Stand von einem anderen Gerät wird übernommen, solange hier nichts aussteht; sonst gewinnt die lokale Änderung (letzter Schreiber gewinnt).
  - Wake Lock: wird beim Öffnen angefordert und bei Rückkehr in den Tab erneut; fehlt die API oder wird abgelehnt, still ignoriert.
  - Status: erste Aktion → `in_arbeit`, letzte Reihe erledigt → `fertig` (aus `progress.ts`). Der freie Zähler allein ändert den Status nicht.
  - Detailansicht: Reihe antippen setzt sie als aktuelle Reihe (`setCurrentRow`): **alle Reihen davor gelten dann als erledigt, die Reihe und alle danach als offen** (auch beim Zurückspringen). „Häkelmodus starten“ führt zur neuen Seite („Weiter häkeln“ bei Status „in Arbeit“); ohne Reihen ist der Button deaktiviert.
  - Geprüft: Lint, tsc, 198 Tests, Build. Nicht im Browser/auf dem Handy ausprobiert (Layout, Tippflächen, Wake Lock, Offline-Verhalten). Nicht committet.
- **2026-12-01 · P13 umgesetzt. Manuell offen: Lighthouse auf der GitHub-Pages-URL und Installation auf dem Handy (Android Chrome, iOS Safari).**
  - **PWA:** `vite-plugin-pwa` (Vite 8 kompatibel, Version 2) in `vite.config.ts`: Manifest (Name „Maschenwerk – Häkelanleitungen“, `display: standalone`, `start_url`/`scope` `./`, Themenfarbe Rose, Icons 192/512 + maskable), Service Worker mit `registerType: 'autoUpdate'` und `navigateFallback: index.html` (HashRouter). `injectRegister: false`: Registrierung und Hinweis kommen aus `src/pwa/PwaUpdateNotice.tsx`. Der Hinweis „Neue Version verfügbar“ (mit „Neu laden“) bleibt stehen, bis man tippt – kein Zwangs-Reload mitten in einer Reihe. Update-Prüfung stündlich.
  - **Icons:** Motiv Wollknäuel mit Häkelnadel in `scripts/icon.svg`; `npm run icons` (Dev-Abhängigkeit `sharp`) erzeugt `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon.png` und `favicon.svg` (ersetzt das Vite-Logo). `index.html` hat Theme-Color (hell/dunkel), Apple-Meta-Tags, Beschreibung.
  - **Toast/Einheitlichkeit:** `components/ui/` mit `ToastProvider` + `useToast` (Fehler als `role="alert"`, sonst `status`; 4 s bzw. 8 s; Aktions-Toasts bleiben), `Loading`, `ErrorNotice`. Der Provider sitzt in `App.tsx`; Tests, die Seiten direkt rendern, brauchen ihn als Wrapper (`useToast` wirft sonst). Toasts statt Inline-Meldungen bei: Detailansicht (Löschen/Reihe setzen), Foto-Galerie, Export, KI-Prompt-Kopieren, Update-Hinweis. Feldfehler im Editor/Login bleiben am Feld.
  - **Dunkelmodus:** nach Systemeinstellung (`prefers-color-scheme`, Tailwind `dark:`); per Skript `dark:`-Gegenstücke zu allen hellen Klassen ergänzt, `color-scheme: light dark`, Body-Hintergrund. Gepinnte Farbpaare stehen jetzt doppelt im Code (z. B. `bg-white dark:bg-stone-900`).
  - **Barrierefreiheit:** sichtbarer Fokus (`:focus-visible`, Rose), `prefers-reduced-motion` berücksichtigt, Tippflächen ≥ 44 px nachgezogen (Tag-Entfernen, Kopfzeilen-Logo, Zurück-Link im Häkelmodus), Spinner ohne Animation bei reduzierter Bewegung. Eingabefelder hatten bereits Labels/aria-labels.
  - **Im Browser geprüft** (Produktions-Build über `vite preview`): Manifest und Icons laden (200), Service Worker aktiviert und steuert die Seite, Precache enthält `index.html`; mit gestopptem Server lädt die App weiter (Offline-Hülle); Dunkelmodus der Anmeldeseite gesichtet; Toast „offline nutzbar“ erscheint. **Nicht** gesichtet: Dunkelmodus der Seiten hinter der Anmeldung (Liste, Detail, Editor, Häkelmodus), Lighthouse, Installation auf echten Geräten.
  - Bekannt: Das JS-Bundle ist ~1,4 MB (414 KB gzip, Firebase + marked) und wird komplett vorab gecacht; Code-Splitting wäre eine spätere Optimierung.
  - Geprüft: Lint, tsc, 204 Tests, Build. Nicht committet. **Damit sind alle Pakete P0–P13 abgehakt.**

## 9. Allgemeine Regeln für die Umsetzung
- Kleine, fokussierte Commits; nach jedem Paket `npm run lint && npm test && npm run build` grün.
- Reine Logik gehört nach `src/domain` oder `src/io` und bekommt Tests; Komponenten bleiben dünn.
- Kein Firebase-Import außerhalb von `src/firebase` und `src/hooks`.
- Keine Geheimnisse committen (`.env.local` bleibt lokal).
- Kostenfalle vermeiden: keine Dienste nutzen, die den Blaze-Plan brauchen (Storage, Functions).
  Firestore-Lesezugriffe sparsam: Listen-Abfrage lädt keine Bilder.
- UI-Texte auf Deutsch, Code und Bezeichner auf Englisch.
