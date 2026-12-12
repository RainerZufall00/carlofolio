# CarloFolio Mobile

ETF-Sparplan-Tracker für Großeltern als iOS- und Android-App. Kein Server, kein Konto:
Depots werden im Eltern-Modus angelegt und per QR-Code auf das Handy der Großeltern übertragen.
Kurse kommen direkt vom Gerät (Yahoo Finance) und werden lokal zwischengespeichert.

## Entwickeln

```bash
npm install
npm run dev        # im Browser, Yahoo läuft über den Vite-Proxy
npm test           # Rechenlogik, QR-Codec, Kurscache, Abgleich mit dem alten Backend
npm run typecheck
```

## iOS bauen (Mac)

Voraussetzungen: Xcode, CocoaPods (`brew install cocoapods`), Apple Developer Account.

```bash
npm install
npm run sync               # Web-Build + Kopie in die nativen Projekte + pod install
npx cap open ios           # öffnet ios/App/App.xcworkspace
```

Das Xcode-Projekt ist universell (iPhone + iPad, `TARGETED_DEVICE_FAMILY = 1,2`): Eine App im
App Store läuft auf beiden. Auf dem iPad sind alle Ausrichtungen und Split View/Slide Over erlaubt.
Die Depot-Ansicht richtet sich nach dem verfügbaren Platz, nie nach dem Gerät: ab 700 px Breite
stehen Anlagen und Käufe nebeneinander, ab 880 px und breiter als hoch auch Wert und Chart daneben.
Screenshots (iPhone 6,9" und iPad 13"), Store-Texte und die Release-Checkliste liegen in
[`store/`](store/README.md).

In Xcode: Target **App** → *Signing & Capabilities* → Team wählen. Bundle-ID ggf. anpassen
(aktuell `de.carlofolio.app`; dann auch `appId` in `capacitor.config.ts`). Dann auf dem
iPhone starten oder über *Product → Archive* für TestFlight/App Store hochladen.

## Android bauen

Voraussetzung: Android Studio (enthält das SDK).

```bash
npm run sync
npx cap open android       # Android Studio → Run, oder Build → Generate Signed APK
```

Eine signierte APK kann direkt installiert werden (Sideloading). Für den Play Store ein AAB erzeugen.

## Android-Release (APK)

Jedes Release auf GitHub bekommt die signierte App als `CarloFolio.apk`; die README verlinkt
`releases/latest/download/CarloFolio.apk`. Gebaut wird sie von `.github/workflows/android.yml`:

```bash
gh workflow run android.yml -f version=1.2.3   # oder: git tag v1.2.3 && git push --tags
```

Der Lauf legt Tag und Release `v1.2.3` an (Notizen aus den Commits) und hängt die APK an; gibt es
das Release schon, wird nur die APK ersetzt. `versionName` kommt aus der Version, `versionCode` ist
die Laufnummer des Workflows, damit jede APK als Update über die vorige installiert.

**Einmalig: Keystore anlegen.** Updates installieren nur über eine APK mit demselben Schlüssel.
Keystore und Passwort deshalb außerhalb von GitHub sichern (z. B. Passwortmanager); geht er
verloren, müssen alle die App neu installieren.

```bash
keytool -genkeypair -v -keystore carlofolio-release.p12 -storetype PKCS12 \
  -alias carlofolio -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=CarloFolio"
base64 -i carlofolio-release.p12 | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD          # fragt nach dem Passwort von oben
gh secret set ANDROID_KEY_ALIAS --body carlofolio
```

| Secret | Inhalt |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | der Keystore, base64-kodiert |
| `ANDROID_KEYSTORE_PASSWORD` | sein Passwort |
| `ANDROID_KEY_ALIAS` | Alias des Schlüssels |
| `ANDROID_KEY_PASSWORD` | nur nötig, wenn der Schlüssel ein eigenes Passwort hat (nicht bei PKCS12) |

Mit den Secrets ist auch jeder normale Push-Build release-signiert; ohne sie entsteht eine
Debug-APK, und ein Release-Lauf bricht ab. Der Download-Link funktioniert nur, solange das Repo
öffentlich ist: Bei einem privaten Repo bekommen Besucher ohne Zugriff einen 404.

Tablets: Dieselbe APK läuft auf Android-Handys und -Tablets (keine feste Ausrichtung, Drehen und
Split-Screen ohne Neustart, ab 900 px Breite zweispaltig). Die Kamera ist optional deklariert,
damit Tablets ohne Kamera nicht aus dem Play Store gefiltert werden. Geräte ohne Google-Dienste
(z. B. Amazon Fire) haben keinen QR-Scanner: Dort den Link über „Link senden“ schicken
und unter „QR-Code scannen“ → „Code einfügen“ einfügen. Für den Play Store Screenshots für
7- und 10-Zoll-Tablets hochladen.

## Teilen, Links und Landing-Page

Ein Depot wird als QR-Code oder Link geteilt: `https://rainerzufall00.github.io/carlofolio/i/#z1.…`.
Die Depotdaten stehen hinter dem `#` und gehen nie an einen Server. Die Seite (`docs/i/` im Repo)
öffnet die App über `carlofolio://` (Android: `intent://`, mit Play-Store-Fallback, sobald die
Store-Links in `docs/i/index.html` eingetragen sind). Der QR-Code enthält denselben Link, also
funktioniert auch die normale Kamera-App.

Einmalig einrichten: GitHub → *Settings → Pages → Branch `main`, Ordner `/docs`*. Ändert sich
die Adresse (eigene Domain), `SHARE_URL` in `src/config.ts` anpassen. Mit eigener Domain lassen
sich später echte Universal Links / App Links ergänzen (dann öffnet der Link die App direkt).

## Datenquelle

Standard und empfohlen ist Yahoo Finance (kein Schlüssel). In den Einstellungen (Eltern-Modus)
kann alternativ EODHD mit API-Schlüssel gewählt werden; der Schlüssel wird beim Teilen standardmäßig
mitgegeben und beim Import übernommen, wenn das Gerät noch Yahoo nutzt (beides abwählbar). Er ist
Teil des Geräte-Backups. Die
EODHD-Anbindung ist nach Dokumentation gebaut, aber noch nicht mit einem echten Schlüssel getestet.

## Demo-Modus

„Erst einmal ausprobieren (Demo)“ auf dem Startbildschirm: Beispieldepot mit erfundenen,
offline erzeugten Kursen, nichts wird gespeichert. Gedacht zum Ausprobieren und für die
App-Store-Prüfung (im Prüfhinweis erwähnen).

## Aufbau

```
src/core/      reines TypeScript, ohne React, vollständig getestet
  engine.ts      Transaktionen + Depotwerte + Chartdaten (Port des alten Python-Backends)
  yahoo.ts       Yahoo Finance (Standard, ohne Schlüssel)
  eodhd.ts       EODHD (API-Schlüssel), übersetzt Yahoo-Ticker
  demo.ts        Demo: Beispieldepot + Offline-Kurse
  provider.ts    Schnittstelle für Kursanbieter
  priceStore.ts  Kurscache: 1 Anfrage pro Wertpapier, inkrementell, höchstens 1x pro Tag
  codec.ts       Depot <-> QR-Code (kompaktes JSON, deflate, base64url, Validierung)
  storage.ts     Depots in Preferences (im Geräte-Backup), Kurse im Cache-Ordner
src/ui/        Bildschirme mit Ionic (iOS-Look auf iPhone/iPad, Material auf Android); Page.tsx = Seitengerüst
src/nav.ts     Bildschirme <-> Routen (native Übergänge, Zurückwischen)
src/state.tsx  App-Zustand, Kurs-Aktualisierung, Demo
src/i18n.ts    Sprache (Deutsch/Englisch nach Gerätesprache), tr('Deutsch', 'English')
src/services.ts aktive Datenquelle (umschaltbar)
src/config.ts  Repo-, Datenschutz- und Teilen-URL
tests/         Vitest; tests/parity vergleicht mit dem alten FastAPI-Backend
```

Daten: Gespeichert werden nur die Sparpläne (`Depot` in `src/core/types.ts`). Transaktionen,
Werte und Charts werden bei jeder Anzeige aus Sparplan + Kursreihe berechnet (Millisekunden).

### Abgleich mit dem alten Backend

`tests/fixtures/golden.json` enthält die Ergebnisse des alten Python-Backends auf synthetischen
Kursdaten (`tests/parity/gen_golden.py`). Die neue Rechenlogik muss diese auf den Cent treffen.
Eine bewusste Abweichung: Am ersten Charttag nutzte das alte Backend den Wechselkurs des
Folgetags (Fehler im Abrufzeitraum). Die App verwendet den Kurs des Kauftags.

## Umzug vom alten Server

1. Datenbank vom Server holen: `docker compose cp backend:/app/data/etf_tracker.db .`
2. `python3 mobile/tools/export_legacy.py etf_tracker.db`: gibt pro Großeltern-Konto einen Link aus
   (braucht Internet, um Währung und Namen bei Yahoo nachzuschlagen).
3. In der App (Eltern-Modus) „QR-Code scannen“ → „Code einfügen“ → Link einfügen → übernehmen.
4. Depot prüfen, dann über „Teilen“ den QR-Code auf dem Handy der Großeltern scannen.
5. Danach den Server abschalten (`docker compose down`). Das Datenbank-Backup aufheben.
