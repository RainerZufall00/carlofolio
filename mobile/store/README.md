# App-Store-Release

Alles, was App Store Connect für CarloFolio 1.0 braucht, auf **Deutsch und Englisch**. Die Texte
liegen im Format von [fastlane deliver](https://docs.fastlane.tools/actions/deliver/) unter
`metadata/`, lassen sich aber genauso per Copy & Paste eintragen.

```
store/
├── metadata/de-DE/        Name, Untertitel, Beschreibung, Keywords, Werbetext, URLs, Neuerungen
├── metadata/en-US/        dasselbe auf Englisch (en-GB: Kopie für den britischen Store)
├── metadata/review_information/notes.txt   Hinweise für die App-Prüfung (Englisch)
├── screenshots/<de-DE|en-US>/   nicht im Repo: `python3 store/render.py` erzeugt sie
│   ├── iPhone-6.9/        7 Bilder, 1320 x 2868
│   ├── iPhone-6.3/        7 Bilder, 1206 x 2622 (das Feld „6,1″ oder 6,3″“)
│   └── iPad-13/           3 Bilder, 2064 x 2752
├── screenshots-src/<de|en>/  Roh-Screenshots aus dem Simulator (echte Kurse, Beispieldaten)
└── render.py              erzeugt screenshots/ aus screenshots-src/ (Rahmen, Überschriften)
```

## Vor dem Einreichen (offen)

- [ ] **Datenschutzerklärung:** In `PRIVACY.md` unter „Verantwortlicher“ Name, Anschrift und
      E-Mail eintragen. Ohne Kontakt lehnt Apple die Datenschutz-URL ab.
- [ ] **Support-URL:** `docs/index.html` verlinkt jetzt „Hilfe & Kontakt“ auf die GitHub-Issues
      (zweisprachig). Prüfen, ob die Issues im Repo aktiviert sind, oder zusätzlich eine E-Mail
      eintragen. GitHub Pages muss aktiv sein.
- [ ] `metadata/copyright.txt`: `[Name]` ersetzen.
- [ ] `metadata/review_information/`: Vorname, Nachname, E-Mail, Telefon für Rückfragen der Prüfer.
- [ ] Apple Developer Program, App-ID `de.carlofolio.app` anlegen, in Xcode das Team wählen.
- [ ] Nach der Freigabe: App-Store-Link in `docs/i/index.html` eintragen (Fallback der Teilen-Links).

## App Store Connect: Angaben

| Feld | Wert |
|---|---|
| Primärsprache | Deutsch; zusätzliche Lokalisierungen: Englisch (USA), Englisch (UK) |
| Bundle-ID / SKU | `de.carlofolio.app` / `carlofolio` |
| Kategorie | Finanzen (sekundär: Lifestyle) |
| Preis | Kostenlos, keine In-App-Käufe |
| Verfügbarkeit | Alle Länder. Beträge sind immer in Euro, daher passt die App vor allem in den Euroraum |
| Geräte | iPhone und iPad (Mac mit Apple Silicon: „Designed for iPad“ abwählen, ungetestet) |
| Version | 1.0 (Build 1), `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` im Xcode-Projekt |
| Exportkonformität | Keine eigene Verschlüsselung; `ITSAppUsesNonExemptEncryption = false` ist gesetzt |
| Inhaltsrechte | Keine Inhalte Dritter (Kurse werden zur Laufzeit geladen) |

### Altersfreigabe

Alle Fragen mit „Nein“ / „Keine“ beantworten → **4+**. Keine Glücksspiele, keine
nutzergenerierten Inhalte, kein uneingeschränkter Webzugriff, keine Käufe.

### App-Datenschutz („Nährwertangaben“)

**„Keine Daten erfasst“** (Data Not Collected). Begründung, falls Apple fragt:

- Es gibt keinen Server des Entwicklers, kein Konto, keine Analyse, keine Werbung.
- Depots und Einstellungen verlassen das Gerät nur, wenn die Nutzerin sie selbst per QR-Code
  oder Link teilt (Daten im URL-Fragment, gehen nicht an einen Server).
- Kursabfragen gehen direkt vom Gerät an Yahoo Finance bzw. EODHD und enthalten nur
  Wertpapierkennungen, keine Nutzerdaten; der Entwickler erhält davon nichts.

Das Privacy-Manifest der App (`ios/App/App/PrivacyInfo.xcprivacy`) erklärt dazu die genutzten
„Required Reason APIs“: UserDefaults (CA92.1, `@capacitor/preferences`) und Datei-Zeitstempel
(C617.1, `@capacitor/filesystem`). ML Kit und Capacitor bringen eigene Manifeste mit.

### Hinweise für die Prüfung

Stehen in `metadata/review_information/notes.txt` (Englisch). Kern: Kein Login nötig, der
Demo-Modus („Erst einmal ausprobieren (Demo)“) zeigt alles ohne Netz; die App ist kein Broker.

### Sprachen in App Store Connect

1. *App-Informationen* → oben rechts Sprache → **Englisch (USA)** hinzufügen, Name und Untertitel
   aus `metadata/en-US/` eintragen. Optional **Englisch (UK)** mit denselben Texten (`en-GB/`),
   damit der britische Store nicht die deutsche Fassung zeigt.
2. In der Version 1.0 pro Sprache Beschreibung, Keywords, Werbetext, Neuerungen, URLs und die
   Screenshots aus `screenshots/<locale>/` eintragen.

Die App selbst folgt der Gerätesprache: Deutsch auf deutschen Geräten, sonst Englisch
(`src/i18n.ts`). `CFBundleLocalizations` (de, en) sorgt dafür, dass der App Store beide Sprachen
anzeigt und die Sprachwahl pro App in den iOS-Einstellungen funktioniert.

## Screenshots

Reihenfolge = Dateiname. Die ersten drei sieht man in den Suchergebnissen.

| # | iPhone | Deutsch | Englisch |
|---|---|---|---|
| 1 | Depot „Mia & Ben“ | Das Depot der Enkel. Einfach im Blick. | Grandkids’ savings, at a glance. |
| 2 | Teilen per QR-Code | Per QR-Code zu Oma & Opa. | One QR code to the grandparents. |
| 3 | Anlagen und Käufe (Mia) | Jede Anlage. Jeder Kauf. | Every holding. Every purchase. |
| 4 | Sparplan-Formular | Sparplan anlegen mit der ISIN. | Add a savings plan by ISIN. |
| 5 | Familien-Depots | Alle Großeltern. Alle Enkel. | All grandparents. All grandkids. |
| 6 | Großeltern-Ansicht, dunkel | Angenehm zu jeder Tageszeit. | Easy on the eyes, day and night. |
| 7 | Startbildschirm | Kein Konto. Kein Server. | No account. No server. |

iPad: Überblick (zweispaltig), Dunkelmodus, Teilen.

Welches iPhone-Feld App Store Connect verlangt, hängt vom Stand ab: Steht dort „6,1″ oder 6,3″“,
die Bilder aus `iPhone-6.3/` nehmen, bei „6,9″“ die aus `iPhone-6.9/`. Inhaltlich sind beide gleich.

### Neu erzeugen

Überschriften und Reihenfolge stehen oben in `render.py`. Danach:

```bash
python3 store/render.py
```

Braucht Google Chrome oder Playwrights Headless-Chromium (`CHROME=…` zum Überschreiben).

Neue Roh-Screenshots: iPhone 18 Pro Max und iPad Pro 13" im Simulator, für Englisch mit
`defaults write -g AppleLanguages -array en-GB` (und `AppleLocale en_GB`) und Neustart, Statusleiste mit
`xcrun simctl status_bar <id> override --time 9:41 --batteryState discharging --batteryLevel 100`,
Testdaten über `xcrun simctl spawn <id> defaults write de.carlofolio.app CapacitorStorage.state -string '<AppState-JSON>'`
(Beispiel-Depot „Oma Ingrid & Opa Klaus“ bzw. „Grandma & Grandpa Lee“ mit Mia und Ben, echte ETFs).

Achtung: ML Kit hat keinen arm64-Simulator-Teil, und die iOS-27-Simulatoren führen kein x86_64
mehr aus. Für den Simulator deshalb eine Kopie des iOS-Projekts ohne
`CapacitorMlkitBarcodeScanning` im Podfile bauen (Scanner fehlt dann, alles andere läuft).
