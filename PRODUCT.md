# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Öffentliche Nutzer: Häkelnde, die eigene Anleitungen digital halten wollen. Typische Situation: am Handy beim Häkeln (Zähler, Reihen abhaken, offline), am Laptop beim Schreiben, Anpassen und Importieren. Konkretes Beispiel: eine Jacke nachhäkeln und die Anleitung auf die eigenen Maße umschreiben.

## Product Purpose
Eigene Häkelanleitungen speichern, bearbeiten, durchsuchen und beim Häkeln Schritt für Schritt abarbeiten. Erfolg: Man häkelt Reihe für Reihe mit der App in der Hand und verliert nie die Stelle.

## Positioning
Keine Rezept-Community, sondern ein persönliches Werkzeug: Anleitungen selbst schreiben oder von einer KI erzeugen lassen und über ein bereitgestelltes Prompt mit Vorlage als MD/JSON passgenau importieren, dann im Häkelmodus mit Zähler und Reihen-Häkchen abarbeiten.

## Operating Context
Handy in der Hand während des Häkelns (PWA, auch offline), Laptop zum Schreiben/Importieren. Import aus KI-Chats (JSON/Markdown, auch in Code-Block). Sync über Konto.

## Capabilities and Constraints
- UI-Sprache Deutsch.
- Editor, Import/Export (JSON, MD), Reihenzähler/Fortschritt, wiederholte Abschnitte, Reihennotizen, Fotos, Tags, Suche, Backups, Papierkorb, Konto-Verwaltung.
- Mehrere Nutzer, jeweils nur eigene Daten (Firebase Auth + Firestore, Spark-Plan).
- Nur kostenlose Dienste; Hosting GitHub Pages, HashRouter.
- Theme: Hell/Dunkel/System per Button wählbar, nicht nur automatisch.
- Produktname "Maschenwerk" ist vorläufig; Namensfrage offen.

## Brand Commitments
Keine verbindlichen. Name vorläufig.

## Evidence on Hand
Keine Testimonials, Kundenzahlen oder Nutzerdaten vorhanden; nichts davon erfinden.

## Product Principles
- Beim Häkeln zählt Lesbarkeit und Bedienbarkeit mit einer Hand, nicht Dekor.
- Die eigene Anleitung ist das Wichtigste; Import soll mühelos und fehlertolerant sein.
- Nie Daten verlieren: Backups, Papierkorb, Offline-Fähigkeit.
- Nutzer entscheiden selbst (Theme, Struktur), nichts Automatisches ohne Kontrolle.

## Accessibility & Inclusion
Theme manuell per Button einstellbar (Hell/Dunkel/System). Sonst kein besonderer Standard festgelegt.
