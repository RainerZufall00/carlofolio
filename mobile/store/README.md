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
│   ├── iPad-13/           3 Bilder, 2064 x 2752
│   ├── Header-21x9/       Kopfzeile der Produktseite, 3840 x 1646
│   └── Search-3x2/        Bild für Suchergebnisse, 3840 x 2560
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
- [ ] Bundle-ID `de.carlofolio.app` unter developer.apple.com → *Identifiers* registrieren und die App in
      App Store Connect anlegen (Team `W43R8T87ML` ist im Xcode-Projekt eingetragen).
- [x] Nach der Freigabe: App-Store-Link in `docs/i/index.html` eintragen (Fallback der Teilen-Links).

## App Store Connect: Angaben

| Feld | Wert |
|---|---|
| Primärsprache | Deutsch; zusätzliche Lokalisierungen: Englisch (USA), Englisch (UK) |
| Bundle-ID / SKU | `de.carlofolio.app` / `carlofolio` |
| Kategorie | Finanzen (sekundär: Lifestyle) |
| Preis | Kostenlos, keine In-App-Käufe |
| Verfügbarkeit | Alle Länder. Jedes Depot hat seine eigene Währung (20 Währungen, Vorgabe nach Geräteregion) |
| Geräte | iPhone und iPad (Mac mit Apple Silicon: „Designed for iPad“ abwählen, ungetestet) |
| Version | 1.0 (Build 3), `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` im Xcode-Projekt |
| Exportkonformität | Keine eigene Verschlüsselung; `ITSAppUsesNonExemptEncryption = false` ist gesetzt |
| Inhaltsrechte | „Enthält Inhalte Dritter“: **Ja** (Börsenkurse von Yahoo Finance bzw. EODHD, zur Laufzeit vom Gerät geladen). Die Folgefrage nach den nötigen Rechten musst du selbst wahrheitsgemäß beantworten; für Yahoo gibt es keine offizielle Lizenz (siehe Abschnitt Yahoo unten) |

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

### Tags

App Store Tags (die Schlagworte unter dem App-Namen) schreibt Apple selbst aus Beschreibung und
Keywords; in App Store Connect kann man sie nur prüfen und unpassende abwählen. Behalten:
alles zu Geldanlage, Portfolio/Depot, ETF, Familie, Kinder/Enkel, Sparen. Abwählen: Handel/Trading,
Krypto, Banking, Budget/Haushaltsbuch (die App kann nichts davon).

Die Keywords (`keywords.txt`) wiederholen keine Wörter aus Name und Untertitel (die zählen ohnehin)
und enthalten keine fremden Marken wie „MSCI World“ (Regel 2.3.7).

## Kopfzeile und Suchergebnisse (neu seit Oktober 2026)

Optional, werden getrennt von der App geprüft. In App Store Connect unter *App-Informationen* →
*Produktseite* bzw. in der neuen Asset-Bibliothek pro Sprache hochladen:

| Platz | Datei | Inhalt |
|---|---|---|
| Kopfzeile (21:9) | `Header-21x9/header.png` | Überschrift links, iPad + iPhone rechts |
| Suchergebnisse (3:2) | `Search-3x2/search.png` | Überschrift oben, drei iPhones (Teilen, Depot, dunkel) |

Spezifikation: <https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/>.
Nach dem Hochladen in der Vorschau von App Store Connect prüfen, ob nichts Wichtiges abgeschnitten
oder vom App-Namen verdeckt wird.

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

## iPhone Duo

Stand Oktober 2026 ([Apple](https://developer.apple.com/iphone-duo/prepare/)):

- iOS-27-SDK: Die App füllt den Innenbildschirm fast ganz, lässt aber den Statusbalken rechts frei.
- iOS-27.1-SDK: randlos. Dafür mit Xcode 27.1 oder neuer archivieren.
- Simulator: `xcodebuild -downloadPlatform iOS` lädt unter Xcode 27.2 eine eigene Duo-Laufzeit
  (`iOS-27-2-iPhone19-4`, der Download läuft nach der normalen 27.2-Laufzeit noch weiter). Nur sie
  passt zum Gerät: `xcrun simctl create "iPhone Duo" com.apple.CoreSimulator.SimDeviceType.iPhone-Duo
  com.apple.CoreSimulator.SimRuntime.iOS-27-2-iPhone19-4`.
- Aufklappen geht nur von Hand: Xcode → Open Developer Tool → Device Hub, Tasten unten im Fenster.
- Außen 466 × 678 pt (1398 × 2034 px), innen 669 × 951 pt (2007 × 2853 px), Innenbildschirm aufnehmen
  mit `xcrun simctl io <id> screenshot --display=LCD-1 datei.png`. Die Statusleiste liegt rechts
  (außen, innen quer) oder oben (innen hoch). Rohbilder: `screenshots-src/de/d_*.png`.
- Simulator-PNGs haben einen Alphakanal, den App Store Connect ablehnt: Zum Hochladen als JPEG
  ausgeben (`sips -s format jpeg`), Ablage `screenshots/de-DE/iPhone-Duo-outer|inner/`.
- Ab April 2027 verlangt App Store Connect iPhone-Duo-Screenshots. Wer sie früher einreicht, bekommt
  das Duo-Abzeichen auf der Produktseite. Maße:
  [Screenshot-Spezifikation](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).

## Yahoo Finance und die App-Prüfung

Die App lädt Kurse standardmäßig über inoffizielle Yahoo-Endpunkte. Yahoo bietet dafür keine
offizielle Schnittstelle und keine Lizenz an. Apple-Regel 5.2.2 verlangt, dass man Inhalte eines
fremden Dienstes nur mit dessen Erlaubnis anzeigt. Prüfer kontrollieren das selten, können aber
nachfragen. Fragt Apple nach den Rechten an den Kursdaten: auf einen lizenzierten Anbieter
umstellen (EODHD ist eingebaut; für die Anzeige in einer App ist ein kommerzieller Tarif nötig,
Bedingungen beim Anbieter prüfen).

