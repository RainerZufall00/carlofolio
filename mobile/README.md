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

## Aufbau

```
src/core/      reines TypeScript, ohne React, vollständig getestet
  engine.ts      Transaktionen + Depotwerte + Chartdaten (Port des alten Python-Backends)
  yahoo.ts       einzige Stelle, die Yahoo kennt (Suche, Kurshistorie)
  provider.ts    Schnittstelle für Kursanbieter (weitere mit API-Schlüssel hier andocken)
  priceStore.ts  Kurscache: 1 Anfrage pro Wertpapier, inkrementell, max. alle 15 min
  codec.ts       Depot <-> QR-Code (kompaktes JSON, deflate, base64url, Validierung)
  storage.ts     Depots in Preferences (im Geräte-Backup), Kurse im Cache-Ordner
src/ui/        Bildschirme (DepotView, Editor, PlanForm, Share, Scan, Import, Settings)
src/state.tsx  App-Zustand, Navigation, Kurs-Aktualisierung
tests/         Vitest; tests/parity vergleicht mit dem alten FastAPI-Backend
```

Daten: Gespeichert werden nur die Sparpläne (`Depot` in `src/core/types.ts`). Transaktionen,
Werte und Charts werden bei jeder Anzeige aus Sparplan + Kursreihe berechnet (Millisekunden).

### Abgleich mit dem alten Backend

`tests/fixtures/golden.json` enthält die Ergebnisse des alten Python-Backends auf synthetischen
Kursdaten (`tests/parity/gen_golden.py`). Die neue Rechenlogik muss diese auf den Cent treffen.
Eine bewusste Abweichung: Am ersten Charttag nutzte das alte Backend den Wechselkurs des
Folgetags (Fehler im Abrufzeitraum). Die App verwendet den Kurs des Kauftags.
