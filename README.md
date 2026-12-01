# Maschenwerk

Web-App zum Speichern und Abarbeiten von Häkelanleitungen (React + Vite + Firebase).
Bauplan und Pakete: [docs/PLAN.md](docs/PLAN.md).

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Firebase-Werte eintragen
npm run dev
```

Weitere Skripte: `npm run build`, `npm test`, `npm run lint`, `npm run format`, `npm run icons` (erzeugt die App-Icons in `public/` neu aus `scripts/icon.svg`).

## Deployment (GitHub Pages)

Bei jedem Push auf `main` baut `.github/workflows/deploy.yml` die App (nach `npm test`) und veröffentlicht sie unter
`https://<github-user>.github.io/<repo>/`. Der Build nutzt `base: './'` und den HashRouter, funktioniert also unter jedem Repo-Namen.

Einmalig einrichten:

1. GitHub-Repository anlegen und pushen (Branch `main`).
2. Repo → Settings → Secrets and variables → Actions → **New repository secret**, jeweils mit dem Wert aus `.env.local`:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`,
   `VITE_FIREBASE_MESSAGING_SENDER_ID`.
3. Repo → Settings → Pages → Source: **GitHub Actions**.
4. Firebase-Konsole → Authentication → Einstellungen → Autorisierte Domains: `<github-user>.github.io` hinzufügen.
5. Den Workflow unter Actions beobachten bzw. per „Run workflow“ starten.

Die Firebase-Web-Konfiguration ist kein Geheimnis (Schutz kommt aus den Firestore-Regeln, siehe `firestore.rules`);
die Secrets dienen nur dazu, das Firebase-Projekt wechseln zu können.

## App installieren (PWA)

Die App ist installierbar und startet offline mit den zuletzt geladenen Anleitungen.

- **Android (Chrome):** Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm“.
- **iPhone/iPad (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“.
- **Neue Version:** Die App aktualisiert sich im Hintergrund; danach erscheint „Neue Version verfügbar“ mit „Neu laden“.

Anzeige: Hell/Dunkel folgt der Systemeinstellung.
