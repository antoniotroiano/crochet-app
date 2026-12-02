# Code-Review Maschenwerk – 02.12.2026

Stand: Commit `a21e972`. Geprüft wurde **nur der Code**: `src/`, `firestore.rules`, `rules-tests/`,
`vite.config.ts`, `index.html`, `firebase.json` und `.github/workflows/deploy.yml`. Die Oberfläche wurde
nicht im Browser getestet. Schwerpunkt: **Bugs** und **Sicherheit** (Firebase Firestore als externe Datenbank).

Automatische Prüfungen zum Zeitpunkt des Reviews: `npm run lint` ohne Befunde, `npx tsc -b` ohne Fehler,
`npm test` 415/415 grün. Die Regeltests (`npm run test:rules`) brauchen den Emulator und liefen hier nicht.

Zwei Befunde wurden mit einem Test außerhalb des Projekts nachgestellt: **B1** (bestätigt) und die
Markdown-Sicherheit (14 XSS-Angriffe, alle abgewehrt).

---

## 1. Gesamturteil

| Bereich | Urteil | Kurz |
|---|---|---|
| Zugriffsschutz | **gut** | Niemand kann fremde Daten lesen oder ändern. Alle Pfade hängen an `users/{uid}`, alles andere ist gesperrt, und Regeltests decken das ab. |
| XSS / Einschleusen von Code | **gut** | Markdown wird sicher gerendert (HTML wird escaped, Links nur `http(s):`/`mailto:`, keine Fremdbilder). Sonst gibt es kein `innerHTML`, kein `eval` und keine Weiterleitungen per URL. |
| Missbrauch / Kontingent | **schwach** | Jede Person mit der URL kann ein Konto anlegen und Daten speichern. Im kostenlosen Spark-Plan kann sie so das Kontingent für alle aufbrauchen. Es gibt kein App Check und keine Grenze für die Zahl der Dokumente. |
| Datenkonsistenz | **mittel** | Beim Löschen und beim Wiederherstellen von Backups können verwaiste Fotos entstehen, die auch „Konto löschen“ nicht mehr findet. |
| Bugs | **gut bis mittel** | Ein echter Bedienfehler im Häkelmodus (B1), dazu einige kleinere Fehler. |

**Fazit:** Gegen den typischen Angriff („fremde Daten lesen oder ändern“) ist die App sicher. Die echten
Risiken sind **Missbrauch des freien Kontingents** durch fremde Konten und **Datenreste nach dem Löschen**.
Beides ist mit überschaubarem Aufwand behebbar (Pakete P2 und P3).

---

## 2. Sicherheit

### Was bereits gut ist

- **Standardmäßig gesperrt:** `firestore.rules` erlaubt nur `users/{uid}/…` und dort nur für `request.auth.uid == uid`.
  Es gibt keine Platzhalter-Regel. Regeltest „alles andere ist gesperrt“ vorhanden.
- **Schreibprüfungen:** `ownerId` muss zur uid passen, `createdAt` ist unveränderlich, `updatedAt` muss die
  Serverzeit sein, Bildgrößen sind begrenzt, `imageData` hat genau ein Feld und ist unveränderlich.
- **Markdown:** `src/lib/markdownRenderer.ts` escaped rohes HTML, lässt nur sichere Link-Protokolle zu
  (Allowlist statt Blocklist), setzt `rel="noopener noreferrer"` und zeigt keine Fremdbilder. Mit diesen
  Angriffen geprüft: `javascript:`-Links, Referenz-Links, `<img onerror>`, `<details ontoggle>`, Attribut-Ausbruch
  über `"`, Code-Blöcke, Tabellen, Autolinks. Alle wurden entschärft.
- **YAML (Markdown-Import):** `front-matter` nutzt `js-yaml.safeLoad`, also keine Codeausführung.
- **Firebase-Konfiguration** im Bundle ist kein Geheimnis (richtig dokumentiert). In Git liegen keine Secrets,
  `.env*` ist ignoriert.
- **Login-Weiterleitung** (`from` in `LoginPage.tsx:51`) kommt nur aus `location.state` und kann von außen
  nicht gesetzt werden. Eine offene Weiterleitung gibt es also nicht.
- **Konto löschen / Passwort ändern** verlangen eine erneute Anmeldung.

### Befunde

#### 🟠 S1 – Fremde können das kostenlose Kontingent aufbrauchen
Die Registrierung ist offen (E-Mail und Google), die App liegt öffentlich auf GitHub Pages, und die
API-Konfiguration steht im Bundle. Ein angemeldeter Fremder darf in seinem eigenen Bereich beliebig viele
Dokumente anlegen:
- beliebig viele Anleitungen, jede bis knapp 1 MiB (keine Feldliste, Listen und Texte ohne Grenze),
- beliebig viele Fotos je Anleitung. Die Grenze von 10 prüft nur der Client (`imagesRepo.ts:49`), die Regeln
  prüfen sie nicht,
- Fotos unter **nicht existierenden** Anleitungs-IDs (`firestore.rules:46ff` prüft nicht, ob die Anleitung existiert),
- ein Profil `users/{uid}` mit beliebigen Feldern bis 1 MiB (`firestore.rules:10–12`).

Im Spark-Plan gelten feste Tagesgrenzen (rund 20 000 Schreib- und 50 000 Lesevorgänge pro Tag, 1 GiB
Speicher). Sind sie aufgebraucht, schlagen Zugriffe **für alle Nutzer** fehl, bis zum nächsten Tag oder (beim
Speicher) bis jemand aufräumt. Kosten entstehen im Spark-Plan nicht, aber die App fällt aus.
**Abhilfe:** Paket P1 (Konsole) und P2 (Regeln). Optional App Check in P6.

#### 🟡 S2 – Firestore-Regeln: fehlende Feld- und Größenprüfungen
- `users/{uid}`: keine `keys().hasOnly(['displayName', 'createdAt'])`, keine Längengrenze.
- `patterns`: keine `hasOnly`-Liste. Beliebige Zusatzfelder sind erlaubt. `tags`, `materials`, `sections`
  und `progress` werden nur auf ihren Typ geprüft.
- `images` (update): Laut Kommentar darf sich „nur der Untertitel“ ändern, tatsächlich lassen sich auch
  `thumb`, `width` und `height` ändern (`firestore.rules:63–67`).
- Fotos (`images`, `imageData`) prüfen nicht, ob die zugehörige Anleitung existiert.

Das ist kein Zugriff auf fremde Daten, verstärkt aber S1 und lässt kaputte Dokumente zu.
**Abhilfe:** Paket P2.

#### 🟡 S3 – Daten bleiben nach dem Abmelden auf dem Gerät
`getDb()` nutzt `persistentLocalCache` (IndexedDB). `signOut()` (`src/firebase/auth.ts:112`) leert diesen
Cache nicht. Auf einem geteilten Gerät (Familien-Tablet, Laptop) bleiben Anleitungen, Fortschritt und
Vorschaubilder der letzten Person lesbar im Browser-Speicher, auch für die DevTools. Die Fotos im
Zwischenspeicher von `useImageData` (Modul-Variable) bleiben bis zum Neuladen im Speicher.
**Abhilfe:** Paket P5, Punkt 4.

#### 🟡 S4 – Härtung, die fehlt (Defense in Depth)
- **Keine Content-Security-Policy.** GitHub Pages kann keine Header setzen, ein `<meta http-equiv="Content-Security-Policy">`
  in `index.html` geht aber. Sollte je eine XSS-Lücke entstehen, würde sie den Schaden stark begrenzen.
- **API-Schlüssel nicht eingeschränkt** (nicht im Code prüfbar, bitte in der Google-Cloud-Konsole nachsehen):
  HTTP-Referrer auf die Pages-Domain und `localhost` begrenzen, nur die nötigen APIs freigeben.
- **GitHub Actions** sind per Tag (`@v4`) statt per Commit-SHA eingebunden. Das Risiko ist gering, weil es
  offizielle Actions sind.
- **Passwortregeln:** mindestens 6 Zeichen (Firebase-Standard). In der Konsole lässt sich eine strengere
  Passwort-Richtlinie setzen.

**Abhilfe:** P1 (Konsole) und P6 (CSP, Actions).

#### ℹ️ S5 – `npm audit` meldet 4 „high“, die hier nicht greifen
Die Meldung betrifft `@grpc/grpc-js` (über `@firebase/firestore`). Dieser Code läuft nur unter Node.js. Im
Browser nutzt Firestore WebChannel, die Lücke ist also nicht ausnutzbar. **`npm audit fix --force` nicht
ausführen:** Es würde Firebase auf v9 zurückstufen und die App kaputt machen.

---

## 3. Bugs

#### 🔴 B1 – „Weiter“ bleibt hängen, wenn eine fertige Anleitung erweitert wird *(bestätigt)*
`src/domain/progress.ts:129–133`: Steht der Cursor auf einer Reihe, die abgehakt ist und alle
Wiederholungen hat, gibt `nextRowCore` den Stand **unverändert** zurück, sobald der Abschnitt nur einen
Durchgang hat. Gemeint war das nur für die allerletzte Reihe. Weil `last` auch beim Wechsel in einen anderen
Abschnitt `true` ist, wird die Bedingung zu oft wahr.
**So passiert es:** Anleitung fertig häkeln (Cursor auf der letzten Reihe), dann im Editor eine Reihe oder
einen Abschnitt anhängen. `cleanProgress` setzt den Status auf „in Arbeit“, der Cursor bleibt aber auf der
alten letzten Reihe. Im Häkelmodus tut „Weiter“ dann nichts mehr. Ausweg ist nur, die Reihe in der
Detailansicht anzutippen.
Nachgestellt: Reihen `a, b` fertig, `c` angehängt, `nextRow` liefert weiter `rowId: 'b'`.
**Folgefehler:** Wird die erweiterte Anleitung danach fertig, zählt `trackCompletion` einen **zweiten**
Durchgang (`completedRuns: 2`), obwohl nur einmal gehäkelt wurde.
**Abhilfe:** Paket P4.

#### 🟠 B2 – Verwaiste Fotos nach dem Löschen, auch nach „Konto löschen“
- `deletePattern` (`src/firebase/patternsRepo.ts:95–111`): Scheitert das Auflisten der Fotos (z. B. offline
  ohne Cache), wird der Fehler nur geloggt, und **nur die Anleitung** wird gelöscht. Die Fotos bleiben.
- `deleteAllUserData` (`src/firebase/account.ts:59–85`) findet Fotos nur über die vorhandenen
  Anleitungs-Dokumente. Fotos ohne Anleitung (siehe oben, B3 und S1) werden **nie** gelöscht. Das ist ein
  Datenschutz-Problem: Nach „Konto löschen“ bleiben Fotos in Firestore liegen.
- Beide Funktionen laden zum Löschen **alle Hauptbilder komplett herunter** (`getDocs(imageData)`, je Foto
  rund 300 KB). Bei 50 Anleitungen mit Fotos sind das schnell 100 MB und mehr. Auf dem Handy bricht das ab
  und verbraucht Lese-Kontingent. Dabei sind die IDs von `imageData` dieselben wie die von `images`, die
  Referenzen lassen sich also ohne Download bilden.

**Abhilfe:** Paket P3.

#### 🟠 B3 – Backup-Wiederherstellung ist nicht atomar und vertraut den IDs aus der Datei
`src/firebase/backupRepo.ts:26–86`:
- Eine Anleitung mit vielen Fotos wird auf mehrere Batches verteilt. Diese werden **parallel** abgeschickt
  (`Promise.all`). Scheitert der erste Batch (Anleitung), aber ein späterer (Fotos) klappt, entstehen
  verwaiste Fotos. Scheitert ein späterer Batch, fehlen Fotos. Ein zweiter Versuch mit „Überspringen“
  überspringt die Anleitung dann und holt die Fotos nie nach.
- IDs aus der Backup-Datei (`item.id`, `img.id`) werden nur auf „nicht leer“ geprüft (`src/io/backup.ts:18`,
  `patternSchema.id`). Eine ID mit `/` (z. B. `x/images/y`) erzeugt einen Pfad in einer anderen
  Untersammlung oder lässt `doc()` synchron werfen. IDs wie `__x__` lehnt Firestore ab. Das betrifft nur den
  eigenen Bereich, ist also keine Sicherheitslücke, aber eine präparierte oder kaputte Datei lässt die
  Wiederherstellung unverständlich scheitern.
- Doppelte IDs **innerhalb** einer Backup-Datei werden nicht erkannt. Der zweite Eintrag überschreibt
  den ersten (oder scheitert an den Update-Regeln).

**Abhilfe:** Paket P3.

#### 🟡 B4 – Titel ab 200 Zeichen ergeben eine irreführende Fehlermeldung
Die Regeln verlangen `title.size() < 200`. Editor (`PatternForm.tsx:94`, kein `maxLength`), JSON-Import
(`importJson.ts:26`) und Markdown-Import prüfen das nicht, nur das Backup tut es. Ergebnis: „Keine
Berechtigung. Sind die Firestore-Regeln deployt und bist du angemeldet?“. Offline geht die Änderung sogar
still verloren, sobald der Server sie ablehnt.
**Abhilfe:** Paket P5.

#### 🟡 B5 – Nach einem fehlgeschlagenen Fortschritts-Speichern sendet „Erneut versuchen“ den falschen Stand
`src/hooks/useProgressSync.ts:33–45`: Nach einem Fehler wird `pending` trotzdem auf `false` gesetzt.
Firestore nimmt die abgelehnte Änderung lokal zurück und meldet den alten Stand per Snapshot. Weil nichts
mehr aussteht, übernimmt der Hook diesen alten Stand. Der lokal gezählte Fortschritt ist weg, und „Erneut
versuchen“ (`retry`) sendet den alten Stand. Das tritt selten auf (nur bei Ablehnung durch den Server, z. B.
wenn die Anleitung inzwischen gelöscht ist oder das Dokument zu groß wird), ist dann aber ärgerlich.
**Abhilfe:** Paket P4.

#### 🟡 B6 – Kleinere Fehler
1. **Falsche Browserleisten-Farbe:** `src/lib/theme.ts:9` setzt bei „Hell“ `#e11d48` (Rosa, Rest vom alten
   Design). `index.html` und die Markenfarbe nutzen `#4a6b41`.
2. **Anleitung im Papierkorb lässt sich bearbeiten:** `EditExisting` (`PatternEditPage.tsx:71–93`) prüft
   `deletedAt` nicht. Per URL `/pattern/ID/edit` kann man eine gelöschte Anleitung bearbeiten und Fotos
   hinzufügen. Die Detailansicht zeigt dagegen richtig den Papierkorb-Hinweis.
3. **Unklare Fehlertexte:** `firestoreErrorMessage` (`patternsRepo.ts:33–45`) kennt nur `permission-denied`
   und `unavailable`. `resource-exhausted` (Kontingent aufgebraucht, siehe S1), `not-found` (Anleitung
   gelöscht, während man sie bearbeitet) und `invalid-argument` (Dokument zu groß) erscheinen nur als Code.
4. **Uhrzeit-Abweichung beim Wiederherstellen:** `clampPast` (`backupRepo.ts:19`) zieht nur 60 s von der
   **Geräte**-Uhr ab. Geht die Geräteuhr mehr als eine Minute vor, lehnen die Regeln (`<= request.time`)
   frisch exportierte Einträge ab.
5. **Doppeltes Senden:** Beim Ausblenden der Seite sendet `useProgressSync` sofort, der entprellte Timer
   läuft aber weiter und sendet denselben Stand noch einmal. Das ist harmlos, kostet aber einen Schreibvorgang.

---

## 4. Umsetzungspakete für neue Sessions

> **Für die umsetzende Session:** Lies zuerst dieses Dokument (Abschnitte 2 und 3) und die betroffenen
> Dateien. Bearbeite **genau ein Paket pro Session**. Am Ende müssen
> `npm run lint && npx tsc -b && npm test && npm run build` grün sein, bei Regeländerungen zusätzlich
> `npm run test:rules` (Emulator). Danach die Checkbox hier abhaken und unter „Notizen“ (Abschnitt 5) kurz
> eintragen, was abweicht oder offen ist.
> **Nicht committen** (macht der Mensch). UI-Texte auf Deutsch, Code auf Englisch. Für jeden behobenen Bug
> einen Test schreiben, der vorher rot war.

Empfohlene Reihenfolge: P1 (von Hand) → P4 → P2 → P3 → P5 → P6.
P2 muss vor P3 fertig sein, weil P3 sich auf die neuen Regeln (Foto nur mit vorhandener Anleitung) verlässt.

- [x] **P1** Firebase-Konsole härten (von Hand, kein Code)
- [x] **P2** Firestore-Regeln härten
- [x] **P3** Löschen und Backup-Wiederherstellung konsistent machen
- [x] **P4** Fortschritt: „Weiter“ hängt (B1) und Speicherfehler (B5)
- [x] **P5** Kleinere Fehler und Abmelden ohne Datenreste
- [x] **P6** (App Check optional, nicht umgesetzt) Härtung: Content-Security-Policy, Actions, optional App Check

### P1 – Firebase-Konsole härten (von Hand)
Diese Schritte macht der Mensch in der Konsole. Eine Session kann hier nur beraten.
1. **API-Schlüssel einschränken** (Google Cloud Console → APIs & Dienste → Anmeldedaten → Browser-Key):
   Anwendungsbeschränkung „HTTP-Verweis-URLs“ auf `https://<name>.github.io/*` und `http://localhost:*/*`.
   API-Beschränkung auf *Identity Toolkit API*, *Token Service API* und *Cloud Firestore API*.
2. **Authentication → Einstellungen:** „Schutz vor E-Mail-Aufzählung“ aktiv lassen bzw. aktivieren. Eine
   **Passwort-Richtlinie** setzen (z. B. mindestens 10 Zeichen). Bei „Autorisierte Domains“ nur die
   Pages-Domain, `localhost` und die `firebaseapp.com`-Domain behalten.
3. **Wer soll die App nutzen?** Ist sie nur für dich bzw. die Familie gedacht, die Registrierung schließen:
   entweder in Authentication „Registrierung erlauben“ ausschalten (falls im Projekt verfügbar) oder in P2
   eine Allowlist in die Regeln aufnehmen (siehe P2, Punkt 5). Die Entscheidung bitte unter „Notizen“ eintragen.
4. **Nutzung beobachten:** Firestore → Nutzung regelmäßig ansehen. Bei auffälligen Konten in Authentication
   das Konto sperren.

**Abnahme:** Von einer anderen Domain aus (z. B. ein lokaler Test mit falschem Referrer) lehnt der Schlüssel
Anfragen ab. Login auf der Pages-Domain und lokal funktioniert weiter.

### P2 – Firestore-Regeln härten
Dateien: `firestore.rules`, `rules-tests/firestore.rules.spec.ts`, bei Bedarf `src/domain/image.ts`,
`src/domain/pattern.ts`.
1. **Profil:** `users/{uid}` nur mit `keys().hasOnly(['displayName', 'createdAt'])`, `displayName is string`
   und `size() <= 100`, `createdAt is timestamp` (beim Anlegen), Löschen erlaubt.
2. **Anleitung:** `keys().hasOnly([...])` mit allen Feldern aus `patternSchema` (`title, description, category,
   tags, difficulty, hookSize, yarn, materials, gauge, abbreviations, sections, notes, coverImageId,
   coverThumb, source, progress, ownerId, createdAt, updatedAt, deletedAt`). Dazu Grenzen:
   `tags.size() <= 50`, `materials.size() <= 100`, `sections.size() <= 200`, Textfelder (`description`,
   `notes`) `is string` und `size() < 100000`, `source in ['manual', 'import']`. Die Grenzen auch als
   Konstanten in `src/domain/pattern.ts` anlegen und im Editor/Import prüfen (siehe P5, Punkt 1), damit der
   Client vor dem Server meldet.
3. **Fotos nur mit Anleitung:** `images` und `imageData` beim Anlegen nur, wenn
   `existsAfter(/databases/$(db)/documents/users/$(uid)/patterns/$(patternId))`. `existsAfter`, nicht `exists`,
   weil Anleitung und Fotos im selben Batch entstehen können (Backup, siehe P3).
4. **Foto-Update:** Wie im Kommentar beschrieben nur `caption` (und das Entfernen von `data`) erlauben,
   z. B. per `request.resource.data.diff(resource.data).affectedKeys().hasOnly(['caption', 'data'])` plus
   die bestehende `data`-Regel. `thumb`, `width`, `height` und `createdAt` bleiben unveränderlich.
5. **Entfällt:** In P1 wurde die Registrierung geschlossen, eine Allowlist ist also nicht nötig. Nur zur
   Information, falls die Registrierung wieder geöffnet wird: Zugriff nur für freigegebene Konten, z. B.
   `request.auth.token.email_verified == true` für E-Mail-Konten oder eine Allowlist (`allowedUsers/{uid}`,
   von Hand in der Konsole gepflegt, Lesen per `exists()` in `isOwner`). Vorsicht: Bestehende, nicht
   verifizierte Konten wären dann ausgesperrt. Für `email_verified` muss die App nach der Registrierung
   `sendEmailVerification` aufrufen und einen Hinweis zeigen.
6. Für jede neue Regel einen Regeltest (erlaubt/abgelehnt) schreiben. Bestehende Tests anpassen.

**Abnahme:** `npm run test:rules` grün. Eine Anleitung mit Zusatzfeld `junk`, ein Foto unter einer nicht
existierenden Anleitung, ein Profil mit Zusatzfeld und eine Änderung von `thumb` werden abgelehnt. Anlegen,
Bearbeiten, Papierkorb, Fotos, Titelbild, Umzug alter Fotos und Backup-Wiederherstellung funktionieren weiter.
**Hinweis für den Menschen:** Regeln **vor** dem nächsten App-Deploy ausrollen:
`firebase deploy --only firestore:rules`.

### P3 – Löschen und Backup-Wiederherstellung konsistent machen
Dateien: `src/firebase/patternsRepo.ts`, `src/firebase/account.ts`, `src/firebase/backupRepo.ts`,
`src/io/backup.ts`, `src/components/BackupRestore.tsx`, Tests daneben.
1. **Löschen ohne Download:** In `deletePattern` und `deleteAllUserData` nur `images` auflisten und die
   `imageData`-Referenzen aus denselben IDs bilden (`doc(..., 'imageData', id)`). Löschen nicht existierender
   Dokumente ist in Firestore erlaubt. `imageData` ohne passendes `images`-Dokument entsteht seit dem
   atomaren `addImage` nicht mehr und darf vernachlässigt werden. Das Web-SDK kann ohnehin keine Dokumente
   auflisten, ohne ihren Inhalt zu laden.
2. **Kein halbes Löschen:** Scheitert in `deletePattern` das Auflisten der Fotos, den Fehler **werfen** statt
   nur die Anleitung zu löschen. Die UI (Papierkorb) zeigt dann „Löschen fehlgeschlagen“, und man kann es
   erneut versuchen.
3. **Konto löschen findet verwaiste Fotos:** In `deleteAllUserData` zusätzlich per
   `collectionGroup(db, 'images')` bzw. `'imageData'` mit Filter auf den Pfad der Person suchen. Das geht nur
   mit einer Regel `match /{path=**}/images/{id}` für den Besitzer. Alternative: Mit P2, Punkt 3 entstehen
   keine neuen Waisen mehr. Dann reicht es, Punkt 2 umzusetzen und das Restrisiko zu dokumentieren.
   Bitte die einfachere, ausreichende Variante wählen und begründen.
4. **Backup-IDs prüfen:** In `src/io/backup.ts` für Anleitungs- und Foto-IDs `z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)`
   verwenden (nanoid und Firestore-Auto-IDs passen). Doppelte Anleitungs-IDs in der Datei als Fehler am
   zweiten Eintrag melden. Ebenso doppelte Foto-IDs innerhalb einer Anleitung.
5. **Wiederherstellen der Reihe nach:** Je Anleitung die Batches **nacheinander** committen (erst der Batch
   mit der Anleitung, dann die Foto-Batches), Anleitungen nacheinander. Bei einem Fehler abbrechen und in der
   UI anzeigen, welche Anleitungen vollständig, welche ohne alle Fotos und welche gar nicht wiederhergestellt
   wurden. Offline-Verhalten beibehalten (`awaitIfOnline`). Offline werden Batches lokal sofort angewendet,
   dort also nicht auf `commit()` warten.
6. Tests: `deletePattern` wirft bei Fehler beim Auflisten und löscht dann nichts. `deleteAllUserData` lädt
   keine `imageData`-Dokumente. Backup mit `id: 'a/b'`, `id: '__x__'` oder doppelter ID wird abgelehnt.
   Reihenfolge der Commits.

**Abnahme:** Tests grün. Eine Anleitung mit 10 Fotos löschen löst nur einen Lesevorgang auf `images` aus,
keinen auf `imageData`. Eine präparierte Backup-Datei mit `/` in der ID zeigt eine verständliche Fehlermeldung.

### P4 – Fortschritt: „Weiter“ hängt (B1) und Speicherfehler (B5)
Dateien: `src/domain/progress.ts`, `src/domain/progress.test.ts`, `src/hooks/useProgressSync.ts`,
`src/hooks/useProgressSync.test.tsx`.
1. **B1:** In `nextRowCore` darf der frühe Ausstieg („letzte Reihe bereits abgeschlossen“) nur greifen, wenn
   es **keine** weitere Reihe gibt (`!flat[idx + 1]`) **und** der Abschnitt im letzten Durchgang ist. In allen
   anderen Fällen geht es zur nächsten Reihe bzw. zum nächsten Durchgang, wie bei einer normal
   abgeschlossenen Reihe. Alternativ setzt `cleanProgress` den Cursor auf die erste offene Reihe, wenn die
   aktuelle Reihe abgehakt ist und dahinter neue Reihen liegen. Bitte die Variante wählen, die die
   bestehenden Tests nicht verändert.
2. **Folgefehler `completedRuns`:** Wird eine schon einmal fertige Anleitung erweitert und erneut fertig,
   darf `completedRuns` nicht erneut steigen, solange kein neuer Durchgang (`startNewRun`) begonnen wurde.
   Vorschlag: In `cleanProgress` beim Wechsel von „fertig“ auf „in Arbeit“ den letzten Durchgang wieder
   abziehen (wie bei `prevRow` mit `undo`), damit das spätere Fertigwerden ihn wieder zählt. Mit Test.
3. Tests für B1 (müssen vorher rot sein): Reihen `a, b` fertig, `c` angehängt, `cleanProgress`, dann
   `nextRow`, erwartet `rowId: 'c'`. Ebenso mit einem neu angehängten **Abschnitt** und mit einem
   wiederholten Abschnitt (`repeat: 2`).
4. **B5:** In `useProgressSync.send` bei einem Fehler `pending` auf `true` lassen (der lokale Stand bleibt
   maßgeblich und wird nicht von einem Snapshot überschrieben). Erst ein erfolgreiches Senden setzt
   `pending: false`. `retry` sendet den lokalen Stand. Endlosschleifen vermeiden: Der entprellte Effekt darf
   nach einem Fehler nicht automatisch erneut senden (z. B. Flag `failed` im State, das `retry` oder die
   nächste lokale Änderung zurücksetzt).
5. Optional (B6, Punkt 5): Beim Senden über `pagehide`/`visibilitychange` den entprellten Timer verwerfen.

**Abnahme:** Neue Tests grün, alle bestehenden Progress-Tests unverändert grün. Im Häkelmodus kommt man nach
dem Erweitern einer fertigen Anleitung mit „Weiter“ in die neue Reihe.

### P5 – Kleinere Fehler und Abmelden ohne Datenreste
Dateien: `src/components/editor/PatternForm.tsx`, `src/domain/editor.ts`, `src/io/importJson.ts`,
`src/io/importMarkdown.ts`, `src/lib/theme.ts`, `src/pages/PatternEditPage.tsx`,
`src/firebase/patternsRepo.ts`, `src/firebase/auth.ts`, `src/firebase/app.ts`, `src/hooks/useImageData.ts`,
`src/firebase/backupRepo.ts`.
1. **B4 Titel-Länge:** Konstante `MAX_TITLE_LENGTH = 199` in `src/domain/pattern.ts`. Im Editor
   `maxLength` am Titelfeld und eine Prüfung in der Validierung (`domain/editor.ts`). Im JSON- und
   Markdown-Import eine verständliche Fehlermeldung („Der Titel ist zu lang (höchstens 199 Zeichen).“).
   Wenn P2 weitere Grenzen eingeführt hat, diese hier genauso prüfen.
2. **B6.1:** `THEME_COLOR.light` in `src/lib/theme.ts` auf `#4a6b41`. Der Test in `theme.test.ts` ist ggf.
   anzupassen.
3. **B6.2:** `EditExisting` zeigt bei `pattern.deletedAt !== undefined` denselben Hinweis wie die
   Detailansicht (Papierkorb, Button „Wiederherstellen“), aber kein Formular.
4. **S3 Abmelden:** `signOut()` beendet Firestore und leert den lokalen Cache:
   `await terminate(db)` und `await clearIndexedDbPersistence(db)`, danach die Modul-Variable `db` in
   `src/firebase/app.ts` zurücksetzen (Funktion `resetDb()` exportieren), damit die nächste Anmeldung eine
   neue Instanz bekommt. `clearImageDataCache()` aufrufen. Ausstehende Offline-Änderungen gingen dabei
   verloren: Vorher prüfen, ob noch Schreibvorgänge ausstehen (`waitForPendingWrites` mit kurzem Timeout,
   offline nicht möglich). Gibt es welche, einen Bestätigungsdialog zeigen („Nicht gespeicherte Änderungen
   gehen verloren“). Dasselbe nach `deleteAccount`.
5. **B6.3 Fehlertexte:** `firestoreErrorMessage` ergänzen: `resource-exhausted` → „Das Tageskontingent der
   Datenbank ist aufgebraucht. Bitte morgen erneut versuchen.“, `not-found` → „Diese Anleitung gibt es nicht
   mehr.“, `invalid-argument` → „Die Daten sind zu groß oder ungültig.“ Mit Test.
7. **Folgen aus P1 (Registrierung zu, Passwort mindestens 10 Zeichen):**
   - `LoginPage.tsx`: Den Link „Noch kein Konto? Registrieren“ und den Modus `signup` entfernen. Stattdessen
     ein kurzer Hinweis „Neue Konten legt der Betreiber an.“ `signUpWithEmail` in `auth.ts` kann wegfallen
     (Tests anpassen).
   - `authErrorMessage` (`auth.ts`) ergänzen: `auth/admin-restricted-operation` → „Neue Konten können nur vom
     Betreiber angelegt werden.“ Diesen Fehler liefert Firebase auch, wenn sich ein **neues** Google-Konto
     anmeldet. `auth/password-does-not-meet-requirements` → „Das Passwort muss mindestens 10 Zeichen haben.“
   - `MIN_PASSWORD_LENGTH` in `PasswordCard.tsx` auf 10 setzen.
8. **B6.4:** `clampPast` mit größerem Puffer (z. B. 10 Minuten), oder Zeitstempel, die nicht in der
   Vergangenheit liegen, durch `serverTimestamp()` ersetzen (nur `createdAt`/`updatedAt` der Anleitung; bei
   Fotos bleibt die Reihenfolge wichtig, dort den Puffer nehmen).

**Abnahme:** Tests grün. Titel mit 250 Zeichen: Editor lässt nur 199 zu, Import zeigt eine klare Meldung.
Nach dem Abmelden ist die IndexedDB `firestore/…` des Projekts leer (DevTools → Application).

### P6 – Härtung: Content-Security-Policy, Actions, optional App Check
Dateien: `index.html`, `vite.config.ts`, `.github/workflows/deploy.yml`, optional `src/firebase/app.ts`.
1. **CSP als `<meta>`** in `index.html`. Ausgangspunkt (vor Übernahme prüfen, was Firebase Auth wirklich braucht):
   ```
   default-src 'self';
   script-src 'self' 'sha256-<Hash des Theme-Skripts>' https://apis.google.com;
   style-src 'self' 'unsafe-inline';
   img-src 'self' data: https://lh3.googleusercontent.com;
   font-src 'self';
   connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com;
   frame-src https://<authDomain>;
   object-src 'none'; base-uri 'self'; form-action 'self'
   ```
   Den Hash des Inline-Skripts in `index.html` berechnen (oder das Skript in eine Datei auslagern, dann
   entfällt der Hash). `<authDomain>` kommt aus `VITE_FIREBASE_AUTH_DOMAIN`: Per Vite-Plugin
   (`transformIndexHtml`) einsetzen. `frame-ancestors` wirkt als Meta-Tag nicht, das ist bekannt und okay.
   Im Dev-Server (`npm run dev`) braucht Vite HMR eventuell `ws:`. CSP daher nur im Build einsetzen.
2. Im Browser prüfen: Login per E-Mail **und** Google-Popup, Liste, Fotos, Häkelmodus, Markdown-Link
   öffnen, PWA-Update. In der Konsole dürfen keine CSP-Verstöße erscheinen.
3. **Actions pinnen:** `actions/checkout`, `setup-node`, `configure-pages`, `upload-pages-artifact`,
   `deploy-pages` auf Commit-SHA mit Versionskommentar umstellen (`uses: actions/checkout@<sha> # v4`).
4. **Optional – App Check** (braucht Schritte in der Konsole, reCAPTCHA v3 ist kostenlos):
   `initializeAppCheck(app, { provider: new ReCaptchaV3Provider(siteKey), isTokenAutoRefreshEnabled: true })`
   in `getFirebaseApp()`, Site-Key als `VITE_RECAPTCHA_SITE_KEY` (in `.env.example`, `deploy.yml` und
   `firebaseConfigError` aufnehmen). Für `localhost` einen Debug-Token nutzen. Die Durchsetzung
   („Enforce“) für Firestore und Auth erst einschalten, wenn die Nutzung in der Konsole sauber aussieht. Die
   CSP aus Punkt 1 um `https://www.google.com` und `https://www.gstatic.com` (script/frame) erweitern.

**Abnahme:** Build und alle Tests grün. Die gebaute App (`npm run build && npm run preview`) zeigt im
Browser keine CSP-Verstöße, und Login, Fotos und Häkelmodus funktionieren. Ein Inline-Skript, das man testweise
per DevTools in die Seite einfügt, wird von der CSP blockiert.

---

## 5. Notizen der Umsetzung

*(Hier trägt jede Session nach ihrem Paket ein: Datum, Paket, was umgesetzt wurde, Abweichungen, was offen
ist und was der Mensch noch tun muss, z. B. Regeln deployen.)*

**2026-12-02 – P1 (Konsole):** Zusammen mit Claude im Browser umgesetzt. Die Namen in der Konsole weichen vom
Plan ab, deshalb hier die tatsächlichen Wege.
- **Registrierung geschlossen:** Authentication → Einstellungen → *Nutzeraktionen* → „Erstellen aktivieren
  (Registrierung)“ aus. „Löschen aktivieren“ bleibt an (braucht „Konto löschen“ in der App), „Schutz vor
  E-Mail-Enumeration“ war schon an. Im Projekt gibt es nur zwei Konten, beide gehören dem Betreiber (Google
  und E-Mail). Neue Konten legt man unter Authentication → *Nutzer* → „Nutzer hinzufügen“ an. Folgen für die
  App: siehe P5, Punkt 7.
- **Passwortrichtlinie:** Mindestlänge 6 → **10**, Modus „Über Erzwingung benachrichtigen“ (bestehende
  Passwörter funktionieren weiter). Keine Pflicht für Groß-/Kleinbuchstaben oder Ziffern.
- **API-Schlüssel** (Google Cloud → APIs und Dienste → Anmeldedaten → „Browser key (auto created by
  Firebase)“): Anwendungseinschränkung „Websites“ mit `https://antoniotroiano.github.io/*`,
  `https://crochet-app-45dd7.firebaseapp.com/*` (nötig für das Google-Popup) und `http://localhost:5173/*`.
  Die Konsole lehnt `localhost:*` als ungültig ab, deshalb ist der Port fest eingetragen. `npm run preview`
  (Port 4173) ist **nicht** freigegeben. Für P6 entweder `http://localhost:4173/*` ergänzen oder auf Port 5173
  testen. Die API-Liste (25 APIs, Firebase-Standard) wurde nicht verkleinert.
- **Unverändert geprüft:** Autorisierte Domains (`localhost`, `crochet-app-45dd7.firebaseapp.com`,
  `crochet-app-45dd7.web.app`, `antoniotroiano.github.io`) sind passend. Registrierungskontingent: 100 pro
  Stunde und IP (Standard). Firestore-Nutzung der letzten 24 h: 294 Lese- und 68 Schreibvorgänge, 6 vom
  Regelwerk abgelehnt, nichts Auffälliges.
- **Geprüft:** Anmeldung auf GitHub Pages mit Google und mit E-Mail funktioniert nach der Schlüssel-Einschränkung.

**2026-12-02 – P2 (Firestore-Regeln):** `firestore.rules`, `rules-tests/firestore.rules.spec.ts` und
`src/domain/pattern.ts` geändert. `npm run lint`, `npx tsc -b`, `npm test` (415) und `npm run build` grün,
`npm run test:rules` 31/31 grün (Emulator).
- **Profil:** `hasOnly(['displayName', 'createdAt'])`, Name höchstens 100 Zeichen, `createdAt` (falls vorhanden)
  ein Zeitstempel. `createdAt` ist nicht Pflicht, weil `ensureUserProfile` mit `updateName` ein fehlendes Profil
  auch nur mit `displayName` anlegen kann.
- **Anleitung:** `hasOnly` mit allen Feldern des Schemas, `source in ['manual','import']`, `tags <= 50`,
  `materials <= 100`, `sections <= 200`, `description`/`notes` Strings unter 100000 Zeichen.
- **Fotos:** `images` und `imageData` nur anlegbar, wenn die Anleitung per `existsAfter` existiert (Backup im selben
  Batch geht). Foto-Update: nur `caption` und `data` (Entfernen beim Umzug) dürfen sich ändern, `thumb`, `width`,
  `height`, `createdAt` sind fest.
- **Punkt 5 (Allowlist):** entfällt laut Plan, nicht umgesetzt.
- **Abweichung / offen:** Die Konstanten `MAX_TAGS`, `MAX_MATERIALS`, `MAX_SECTIONS`, `MAX_TEXT_LENGTH` stehen in
  `src/domain/pattern.ts`, werden aber noch **nicht** im Editor oder Import geprüft. Das gehört zu P5, Punkt 1;
  bis dahin meldet bei Überschreitung nur der Server „Keine Berechtigung“. Bestehende Dokumente mit Zusatzfeldern
  (falls es welche gibt) ließen sich nach dem Deploy nicht mehr ändern; die App schreibt aber nur Schema-Felder.
- **Der Mensch muss:** Regeln **vor** dem nächsten App-Deploy ausrollen: `firebase deploy --only firestore:rules`.

**2026-12-02 – P3 (Löschen und Backup):** `patternsRepo.ts`, `account.ts`, `backupRepo.ts`, `io/backup.ts` und
Tests geändert. `npm run lint`, `npx tsc -b`, `npm test` (420) und `npm run build` grün. Regeln unverändert
(P2), `npm run test:rules` nicht neu nötig.
- **Löschen ohne Download:** `deletePattern` und `deleteAllUserData` listen nur `images` auf und bilden die
  `imageData`-Referenzen aus denselben IDs. Kein Hauptbild wird mehr geladen.
- **Kein halbes Löschen:** `deletePattern` wirft, wenn das Auflisten scheitert, und löscht dann nichts.
- **Punkt 3 (verwaiste Fotos beim Konto löschen):** einfache Variante gewählt, keine `collectionGroup`-Suche.
  Begründung: Mit P2 (Foto nur mit Anleitung) und dem Abbruch in `deletePattern` entstehen keine neuen Waisen.
  Eine Gruppenabfrage bräuchte eine zusätzliche Regel `match /{path=**}/images/{id}` und lädt jedes Foto.
  **Restrisiko:** Waisen, die vor P2 entstanden sind (nicht nachweisbar vorhanden), bleiben beim Konto löschen
  liegen. Bei Bedarf einmalig in der Firestore-Konsole prüfen.
- **Backup-IDs:** Anleitungs- und Foto-IDs müssen `^[A-Za-z0-9_-]{1,64}$` erfüllen. Doppelte Anleitungs-IDs
  sind am zweiten Eintrag ein Fehler (`patterns[i].id`), doppelte Foto-IDs je Anleitung ebenso.
- **Wiederherstellen der Reihe nach:** Batches werden nacheinander committet (Anleitung für Anleitung, je Anleitung
  in Reihenfolge). Das erste Foto-Paket teilt sich den Batch mit der Anleitung (atomar, spart einen Schritt).
  Bei einem Fehler wirft `RestoreError` mit Listen „vollständig / ohne alle Fotos / nicht wiederhergestellt“;
  die UI zeigt diese Meldung. Offline wird weiter nicht auf `commit()` gewartet (`awaitIfOnline`).
- **Offen:** Ein erneuter Versuch nach Abbruch mit „Überspringen“ überspringt die teilweise wiederhergestellte
  Anleitung samt fehlender Fotos (die Anleitung existiert ja). Der Meldungstext weist darauf nicht eigens hin;
  dann die Anleitung löschen und das Backup erneut einspielen.

**2026-12-02 – P4 (Fortschritt):** `progress.ts`, `useProgressSync.ts` und Tests geändert. `npm run lint`,
`npx tsc -b`, `npm test` (432) und `npm run build` grün. Neue Tests waren vorher rot (B1, `completedRuns`).
Die bestehenden Progress-Tests sind unverändert.
- **B1:** Variante 1 gewählt: In `nextRowCore` bleibt der Ausstieg nur bei der allerletzten Reihe
  (`!flat[idx + 1]`) im letzten Durchgang. Sonst geht es normal weiter. Tests für angehängte Reihe, angehängten
  Abschnitt und `repeat: 2`.
- **`completedRuns`:** `cleanProgress` zieht den Durchgang ab, wenn der Status von „fertig“ zurückfällt
  (`trackCompletion(..., undo = true)`), damit das erneute Fertigwerden ihn nur einmal zählt. Bei mehreren
  früheren Durchgängen wird nur einer abgezogen. `lastCompletedAt` bleibt dann stehen, solange es Durchgänge gibt.
- **B5:** Bei einem Fehler bleibt `pending` gesetzt, ein Flag `failed` stoppt das automatische Wiederholen.
  `retry` sendet den lokalen Stand; erst Erfolg setzt `pending` und `failed` zurück. Jede neue lokale Änderung
  setzt `failed` zurück. Ein dauerhaft abgelehnter Stand (z. B. Anleitung gelöscht) bleibt lokal „ausstehend“
  und blendet keinen Snapshot ein, bis die Person es erneut versucht oder die Seite verlässt.
- **B6.5 (optional):** Das sofortige Senden bei `pagehide`/`visibilitychange` löscht den entprellten Timer.
  Bei einem Fehlerstand sendet das Ausblenden nicht automatisch.
- **Hinweis:** Der Test „geht nach dem letzten Durchgang weiter…“ in `progress.test.ts` schlug einmal zufällig
  fehl (`steps(9)` gegen `steps(8)` vergleicht `lastCompletedAt: Date.now()`; kippt die Millisekunde dazwischen,
  sind sie ungleich). Das ist vorbestehend, nicht Teil von P4, und im Wiederholungslauf grün.

**2026-12-02 – P5 (Kleinere Fehler, Abmelden):** `npm run lint`, `npx tsc -b`, `npm test` (453) und
`npm run build` grün. Im Browser nicht geprüft (Anmeldung braucht das echte Projekt).
- **Grenzen (B4, P2-Folge):** Neue Funktion `limitProblems` und Konstante `MAX_TITLE_LENGTH = 199` in
  `src/domain/pattern.ts`. Sie prüft Titel (getrimmt), `description`/`notes`, Anzahl `tags`/`materials`/`sections`.
  Genutzt von `validateDraft` (Editor), `importJson`, `importMarkdown` (über `limitErrors` in `io/build.ts`) und
  vom Backup-Import. Titelfeld hat `maxLength={199}`. Beschreibung und Notizen zeigen den Fehler am Feld; zu
  viele Tags, Materialien oder Abschnitte stehen in der Meldung über „Speichern“. Meldung: „Der Titel ist zu
  lang (höchstens 199 Zeichen).“
- **B6.1:** `THEME_COLOR.light` ist `#4a6b41` (Test angepasst).
- **B6.2:** `EditExisting` zeigt bei Papierkorb-Anleitungen Hinweis und „Wiederherstellen“, kein Formular.
- **S3 Abmelden:** `signOut()` meldet ab und ruft dann `clearLocalData()` (`app.ts`: `terminate`,
  `clearIndexedDbPersistence`, `db` zurücksetzen; Fehler nur geloggt, z. B. wenn ein zweiter Tab den Cache hält).
  Statt eines exportierten `resetDb()` ist das Zurücksetzen in `clearLocalData` enthalten. Dasselbe nach
  `deleteAccount`. `clearImageDataCache()` rufen die Einstellungs-Karten auf (nicht `auth.ts`, sonst
  Importzyklus). `hasPendingWrites()` (`waitForPendingWrites` gegen 1,5 s Timeout, Timeout zählt als „ja“) fragt
  vor dem Abmelden; bei „ja“ erscheint der Dialog „Nicht gespeicherte Änderungen gehen verloren“. Beim Konto
  löschen entfällt der Dialog, weil dort ohnehin online auf den Server gewartet wird.
- **B6.3:** `firestoreErrorMessage` kennt `resource-exhausted`, `not-found` und `invalid-argument`.
- **Punkt 7 (Folgen aus P1):** Registrieren-Modus, Namensfeld und `signUpWithEmail` entfernt, Hinweis „Neue Konten
  legt der Betreiber an.“; `auth/admin-restricted-operation` und `auth/password-does-not-meet-requirements`
  ergänzt, `auth/weak-password` nennt jetzt 10 Zeichen; `MIN_PASSWORD_LENGTH = 10`.
- **B6.4:** `clampPast` mit 10 Minuten Puffer statt 60 Sekunden (für Anleitungen und Fotos).
- **Offen / zu prüfen:** Nach dem Abmelden die IndexedDB `firestore/…` in den DevTools ansehen (Abnahme-Punkt).
  Bei zwei offenen Tabs kann das Leeren scheitern (nur Log-Warnung); der andere Tab muss dann geschlossen werden.
  Der Hinweis „Neue Konten legt der Betreiber an.“ steht jetzt unter den Anmelde-Schaltflächen.

**2026-12-02 – P6 (Härtung):** `scripts/csp.ts` (neu, mit Test), `vite.config.ts`, `tsconfig.node.json` und
`.github/workflows/deploy.yml` geändert. `npm run lint`, `npx tsc -b`, `npm test` (458) und `npm run build` grün.
- **CSP:** Ein Vite-Plugin (`apply: 'build'`, nicht im Dev-Server) setzt die Policy als `<meta>` direkt nach dem
  Zeichensatz. Der Hash des Inline-Theme-Skripts wird beim Build aus dem fertigen HTML berechnet, das Skript
  bleibt also unverändert. `frame-src` kommt aus `VITE_FIREBASE_AUTH_DOMAIN` (ohne Wert: `'none'`). Policy wie im
  Plan; `style-src` braucht `'unsafe-inline'` (React-Inline-Styles).
- **Geprüft** (gebaute App, `npm run preview`, Browser): Anmeldeseite lädt ohne CSP-Meldung in der Konsole, das
  Theme-Skript läuft (Hash passt), ein per JavaScript eingefügtes Inline-Skript wird blockiert
  (`script-src-elem`).
- **Actions gepinnt:** checkout, setup-node, configure-pages, upload-pages-artifact und deploy-pages auf die
  Commit-SHAs der bisherigen Major-Tags (`# v4` usw.), per `git ls-remote` am 02.12.2026 gelesen. Dependabot
  für Actions ist nicht eingerichtet; die SHAs ziehen nicht mehr automatisch nach.
- **Nicht geprüft (braucht echtes Konto):** Login per E-Mail und Google-Popup, Fotos, Häkelmodus, Markdown-Link,
  PWA-Update **unter der CSP**. Besonders das Google-Popup: Firebase lädt `apis.google.com/js/api.js` und bindet
  `https://<authDomain>/__/auth/iframe` ein. Falls dort Verstöße in der Konsole stehen, die gemeldete Quelle
  in `scripts/csp.ts` ergänzen (z. B. `frame-src`).
- **API-Schlüssel und Preview:** `npm run preview` läuft auf Port 4173, der laut P1 nicht für den Schlüssel
  freigegeben ist. Für einen Login-Test unter Preview entweder `http://localhost:4173/*` in der Konsole ergänzen
  oder den Build mit dem Dev-Port testen.
- **App Check (optional):** nicht umgesetzt. Es braucht Schritte in der Konsole (reCAPTCHA-Schlüssel, Enforcement)
  und würde die CSP um `https://www.google.com` und `https://www.gstatic.com` erweitern. Mit geschlossener
  Registrierung (P1) ist der Nutzen geringer.
