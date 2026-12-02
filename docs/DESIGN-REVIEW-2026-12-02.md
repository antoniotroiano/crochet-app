# Design Review – Maschenwerk (2. Dezember 2026)

Geprüft wurde die laufende App (Dev-Server, angemeldet, echte Testdaten) auf
**Smartphone-Breite (375 × 812)** und **Desktop (1280 × 800)**, jeweils hell und dunkel,
dazu der Code der Screens und UI-Bausteine.

Angesehen: Login, Anleitungsliste, Detailseite, Häkelmodus, Editor, Werkzeuge, Import,
Einstellungen.

---

## Kurzfazit

| Bereich | Bewertung | In einem Satz |
| --- | --- | --- |
| Benutzerfreundlichkeit | **8 / 10** | Durchdacht und fehlertolerant (Rückgängig überall, Papierkorb, Offline-Hinweise), an wenigen Stellen zu eng oder doppelt. |
| Modernität des Designs | **8 / 10** | Warmes, eigenständiges „Cozy-Craft“-Design mit sauberem Token-System; ein paar native Details wirken noch roh. |
| Smartphone | **8,5 / 10** | Klar die Stärke der App: große Ziele, Tab-Leiste, Häkelmodus für eine Hand. Größte Schwäche: der Reihen-Editor. |
| Desktop | **6,5 / 10** | Funktioniert, nutzt den Platz aber schlecht; auf der Detailseite gibt es einen sichtbaren Layoutfehler. |

Die App ist erkennbar „mobile first“ gebaut und dort schon sehr gut. Die wichtigsten
Baustellen liegen am Desktop und im Editor auf dem Handy.

---

## Was schon richtig gut ist

**Visuelle Identität**
- Eigene, stimmige Farbwelt: Salbeigrün als Marke, Terrakotta als Akzent, cremiger
  Papiergrund statt kaltem Grau. Passt zum Thema Handarbeit, ohne kitschig zu sein.
- Schriftpaar **Fraunces** (Überschriften/Zahlen) + **Nunito** (Text) wirkt freundlich und
  hochwertig. Die Fraunces-Ziffern im Zähler („0 / 12“) sind ein schönes Detail.
- Konsistentes System: große Rundungen (`rounded-3xl`), weiche Schatten statt Rahmen,
  getönte Icon-Kacheln. Alle Buttons kommen aus einer Quelle (`button-styles.ts`).
- Der Dark Mode ist kein Nachgedanke: eigene Ringe statt Schatten, passende Tönungen,
  gute Kontraste. Wählbar Hell/Dunkel/System, ohne Aufblitzen beim Start.

**Bedienbarkeit**
- Touch-Ziele fast überall ≥ 44 px, Hauptaktion im Häkelmodus 80 px hoch.
- Eingabefelder auf dem Handy mit 16 px (kein iOS-Zoom), Safe-Area für Notch und
  Home-Indikator, Tab-Leiste verschwindet bei offener Tastatur.
- Häkelmodus: Bildschirm bleibt an (Wake Lock), kein Pull-to-Refresh, Vibration bei
  erreichter Maschenzahl, Farbfeedback (grün = Ziel erreicht, rot = zu viel), eigenes
  Layout im Querformat, Tastenkürzel am Desktop.
- Fehlerkultur: „Rückgängig“ in Toasts, beim Zähler-Reset („Zähler war bei 7. Zurückholen“),
  bei Aktionen im Häkelmodus. Löschen geht in den Papierkorb, mit Bestätigung.
- Barrierefreiheit: sichtbarer Fokus, `aria-current`, Fortschrittsbalken mit ARIA-Werten,
  `prefers-reduced-motion` wird respektiert, Platzhalter mit ausreichendem Kontrast.
- Microinteractions sind dezent und sinnvoll (Häkchen-Blitz bei „Weiter“, Reihe gleitet
  herein) statt dekorativ.

---

## Smartphone

### Gut
- Tab-Leiste unten mit vier klaren Zielen, aktiver Tab mit Balken oben gut erkennbar.
- Anleitungskarten: Titel, Status-Chip, Kategorie, Tags und Fortschritt auf einen Blick.
- Filter auf dem Handy einklappbar, mit Zähler-Badge für aktive Filter.
- Häkelmodus unten: Zähler, „Fertig / Weiter“ und „Reihe zurück“ liegen alle im
  Daumenbereich. Das ist genau richtig für „Handy in einer Hand, Häkelnadel in der anderen“.

### Verbesserungswürdig

1. **Reihen-Editor ist auf dem Handy zu eng (hoch).**
   Label, Anweisung, Maschen und Aufklapp-Button stehen in einer Zeile. Das Anweisungsfeld
   ist dadurch nur ca. 90 px breit: aus „6 fM in Fadenring“ wird „6 fM in F“, aus „R3–5“
   wird „R3–“. Bei echten Anleitungen („2 fM, 1 zun, *3 fM, 1 zun* 5× wdh …“) ist das
   praktisch nicht mehr bearbeitbar.
   *Vorschlag:* unter `sm` zwei Zeilen – oben Label + Maschen + Menü, darunter die
   Anweisung über die volle Breite, am besten als mitwachsende Textarea.
   (`src/components/editor/RowEditor.tsx:84`)

2. **Editor verliert viel Höhe an feste Leisten (mittel).**
   Speichern/Abbrechen-Leiste plus Tab-Leiste belegen zusammen ca. 135 px, also rund 17 %
   des Bildschirms. Der Editor ist ein Fokus-Modus: Hier könnte die Tab-Leiste
   ausgeblendet werden (wie im Häkelmodus) oder Speichern wandert in die Kopfzeile.
   Außerdem fehlt oben ein „Zurück“-Link wie auf der Detailseite, und „Fotos“ steht vor
   dem Titel. Der Titel sollte das erste Feld sein. (`src/components/editor/PatternForm.tsx:217`,
   `src/pages/PatternEditPage.tsx:153`)

3. **Häkelmodus nutzt den Platz nicht für das Wichtigste (mittel).**
   Zwischen Reihenkarte und Zählerbereich bleiben auf einem normalen Handy gut 150–200 px
   leer, während die Anweisung („6 zun“) nur in mittlerer Größe dasteht. Gerade beim
   Häkeln, mit dem Handy auf dem Tisch, zählt Lesbarkeit aus Abstand.
   *Vorschlag:* Standard-Schriftstufe eine Stufe größer oder flüssig skalieren
   (`clamp()`), und die Reihenkarte vertikal den freien Raum füllen lassen.
   (`src/pages/CrochetModePage.tsx:45`)

4. **Kleine Details im Häkelmodus.**
   - „Aktion rückgängig“ bricht bei 375 px auf zwei Zeilen um; „Rückgängig“ reicht.
     (`src/pages/CrochetModePage.tsx:579`)
   - Das Zurücksetzen-Icon links neben „–“ ist klein und blass. Seine Bedeutung erschließt
     sich nicht auf Anhieb; ein Tooltip hilft auf dem Handy nicht.
   - Das Stift-Symbol für die Reihennotiz hat kein Label. „Notiz“ daneben würde die
     Funktion auffindbar machen.

5. **Doppelte Einstiege auf der Startseite (mittel).**
   „Neu schreiben“ gibt es als Kachel *und* als schwebenden „+“-Button. Die drei
   Schnellzugriff-Kacheln nehmen bei jedem Besuch ca. 120 px bester Fläche ein, obwohl
   man sie selten braucht. Für wiederkehrende Nutzer wäre oben eine Karte
   **„Weiter häkeln: Test-Anleitung, Reihe 2 von 3“** mit Direktsprung in den Häkelmodus
   viel wertvoller. Die Kacheln könnten kompakter werden oder nur im Leerzustand groß
   erscheinen. (`src/pages/PatternListPage.tsx:72`, `:216`)

6. **Aktionsleiste auf der Detailseite bricht um (mittel).**
   „Weiter häkeln“ und „Bearbeiten“ füllen die Zeile, das „…“-Menü rutscht allein in eine
   neue Zeile und wirkt verloren. *Vorschlag:* „…“ als Icon-Button oben rechts neben den
   Titel, oder „Bearbeiten“ als Icon-Button. (`src/pages/PatternDetailPage.tsx:260`)

7. **Tags auf der Detailseite fast unsichtbar (niedrig).**
   Der Chip-Ton `brand` (`bg-brand-50`) liegt auf dem cremigen Papiergrund nahezu ohne
   Kontrast. „tier · meer“ wirkt wie loser Text. Auf weißen Karten in der Liste ist es
   in Ordnung. Auf Papiergrund besser `neutral` oder einen Ring verwenden.
   (`src/components/ui/Chip.tsx:7`)

---

## Desktop

### Gut
- Obere Navigation statt Tab-Leiste, aktiver Punkt hervorgehoben.
- Liste wechselt ab `lg` auf ein Kartenraster (2–3 Spalten).
- Detailseite mit zweispaltigem Layout: Infos links (sticky), Reihen rechts. Die Idee
  stimmt.
- Häkelmodus mit Tastenkürzeln (Leertaste, Rücktaste, +/–, Strg+Z, „?“). Am Laptop ein
  echter Mehrwert.

### Verbesserungswürdig

1. **Layoutfehler in der Meta-Karte der Detailseite (hoch).**
   Die Karte mit Nadelstärke/Garn/Gehäkelt nutzt ab `sm` drei Spalten. In der nur
   22 rem schmalen linken Spalte zerbricht das die Wörter: „Nadelstär“, „Baum wolle,
   Laufl änge 125 m/50 g“, „2× · zuletz t am“. Das ist der auffälligste Fehler der App.
   *Fix:* `sm:grid-cols-3 lg:grid-cols-1` (in der Seitenleiste untereinander).
   (`src/pages/PatternDetailPage.tsx:333`)

2. **Häkelmodus am Desktop ist eine Handy-Ansicht in der Mitte (mittel).**
   Die Ansicht ist auf `max-w-xl` begrenzt: links und rechts je ca. 350 px leerer Grund,
   der Zählerbereich klebt unten am Fensterrand, dazwischen große Leere. Für das Querformat
   gibt es schon ein Zwei-Spalten-Layout (`short:`). Dasselbe Prinzip ab `lg` (Anweisung
   groß links, Zähler + Buttons rechts) würde den Desktop deutlich aufwerten.
   (`src/pages/CrochetModePage.tsx:235`)

3. **Kartenraster ohne Fotos wirkt leer (mittel).**
   Ohne Titelbild bekommt jede Karte eine große 16:9-Fläche in Sand-Ton mit kleinem
   Wollknäuel. Zwei Karten füllen so schon den halben Bildschirm mit Beige. Ohne Foto
   lieber die kompakte horizontale Karte wie auf dem Handy, oder eine deutlich niedrigere
   Bildfläche. (`src/components/PatternCard.tsx:36`)

4. **Werkzeuge: Tabellen über die volle Breite (niedrig).**
   Die Nadelstärken-Tabelle zieht drei Spalten über ca. 1000 px auseinander, das Auge
   muss weit springen. Tabellen auf ca. 40 rem begrenzen oder Rechner und Tabellen
   nebeneinander anordnen.

5. **Reihenfolge auf der Detailseite (niedrig).**
   Die Beschreibung („Ein Amigurumi-Wal, ca. 12 cm“) steht *nach* den Reihen und ohne
   Karte frei zwischen zwei Karten. Sie gehört als Einleitung nach oben unter den Titel.
   (`src/pages/PatternDetailPage.tsx:398`)

6. **Kein „Neu“-Button in der Desktop-Navigation (niedrig).**
   Der „+“-Button ist ab `sm` ausgeblendet. Es bleibt die Kachel auf der Startseite. Ein
   kleiner primärer Button „Neue Anleitung“ in der Kopfzeile wäre am Desktop üblich.

---

## Modernität & Konsistenz

**Modern wirkt:** die eigene Farbwelt, die variable Serifenschrift für Überschriften, große
Rundungen, weiche Schatten, Icon-Kacheln mit getönten Flächen, dezente Animationen und der
saubere Dark Mode. Das Design wirkt nicht wie ein Template und hat Charakter. Das ist
heute selten.

**Weniger modern / inkonsistent:**
- Native `<details>`-Dreiecke („▶ Mehr Angaben“, „▶ Abkürzungen“, „▶ Mehrere Reihen auf
  einmal einfügen“) passen nicht zu den sonst verwendeten Lucide-Chevrons. Ein eigener
  Chevron, der sich beim Öffnen dreht, würde das angleichen.
- Die zugeklappte „Abkürzungen“-Karte hat unten auffällig viel Leerraum.
- Abschnitt-Aktionen im Editor (hoch/runter/löschen) sind sehr blass und wirken
  deaktiviert.
- Kopfzeile: Das Logo ist nur Text. Das Wollknäuel-Icon vom Login daneben würde die Marke
  stärken.
- Desktop-Navigation nur mit Text, mobil mit Icons. Icons auch oben (klein) würden beides
  verbinden.

---

## Priorisierte Empfehlungen

| # | Priorität | Maßnahme | Aufwand |
| --- | --- | --- | --- |
| 1 | Hoch | Meta-Karte Detailseite: in der Seitenleiste einspaltig (`lg:grid-cols-1`) | sehr klein |
| 2 | Hoch | Reihen-Editor mobil zweizeilig, Anweisung volle Breite / Textarea | klein |
| 3 | Mittel | Startseite: „Weiter häkeln“-Karte oben, Schnellzugriff kompakter, Dopplung mit FAB auflösen | mittel |
| 4 | Mittel | Häkelmodus: größere Anweisung, freien Raum nutzen; ab `lg` Zwei-Spalten-Layout | mittel |
| 5 | Mittel | Detailseite: „…“-Menü neben den Titel, Beschreibung nach oben | klein |
| 6 | Mittel | Editor: Tab-Leiste ausblenden, Zurück-Link, Titel vor Fotos | klein |
| 7 | Mittel | Desktop-Karten ohne Foto kompakter | klein |
| 8 | Niedrig | Tags auf Papiergrund kontrastreicher, `<details>` mit eigenem Chevron | klein |
| 9 | Niedrig | „Aktion rückgängig“ → „Rückgängig“, Label für Notiz-Stift | sehr klein |
| 10 | Niedrig | Werkzeug-Tabellen in der Breite begrenzen, „Neu“-Button in Desktop-Kopfzeile | klein |

### Umsetzungsstand (2. Dezember 2026)

- **#1 erledigt:** Meta-Karte in der Desktop-Seitenleiste einspaltig.
- **#2 erledigt:** Reihen-Editor auf dem Handy zweizeilig (Label + Maschen oben, Anweisung
  volle Breite darunter).
- **#3 erledigt (angepasst):** Der schwebende „+“-Button ist entfernt, die Kachel
  „Neu schreiben“ bleibt der einzige Einstieg. Eine „Weiter häkeln“-Karte ist bewusst
  **nicht** gewünscht, dafür gibt es den Fortschrittsbalken auf den Karten.
- **#4 erledigt:** Anweisung im Häkelmodus eine Stufe größer (am Desktop zwei), die
  Reihenkarte füllt den freien Platz. Ab `lg` gibt es zwei Spalten: Anweisung links,
  Zähler und Buttons rechts.
- **#5 erledigt:** Das „…“-Menü steht neben dem Titel, die Beschreibung direkt unter
  Titel und Tags.
- **#6 erledigt:** Im Editor gibt es keine Tab-Leiste mehr (Fokus-Modus), die
  Speichern-Leiste sitzt ganz unten. Oben steht ein Zurück-Link, und die Fotos kommen nach
  den Grunddaten statt vor dem Titel.
- **#7 erledigt:** Desktop-Karten ohne Foto zeigen nur einen schmalen Farbstreifen statt
  einer großen 16:9-Fläche.
- **#8 erledigt:** Tags auf der Detailseite als Chip mit Rand (neuer Ton `outline`). Alle
  Aufklappbereiche haben einen eigenen Chevron, der sich beim Öffnen dreht (zentral in
  `index.css`).
- **#9 erledigt:** „Aktion rückgängig“ heißt jetzt „Rückgängig“. Der Notiz-Stift zeigt den
  Text „Notiz“.
- **#10 teilweise:** Nadel- und Garnstärken stehen am Desktop nebeneinander. Den
  „Neu“-Button in der Desktop-Kopfzeile gibt es bewusst nicht, die Kachel „Neu schreiben“
  reicht (siehe #3).

**Fazit:** Das Fundament (Farben, Typografie, Komponenten, Barrierefreiheit, Dark Mode,
Häkelmodus am Handy) ist stark und deutlich über dem Durchschnitt. Mit Punkt 1–2 sind die
zwei sichtbarsten Mängel schnell behoben. Punkt 3–4 machen den größten Unterschied im
Alltag: schneller zurück ans Häkeln, besser lesbar, und am Desktop endlich das volle
Fenster genutzt.
