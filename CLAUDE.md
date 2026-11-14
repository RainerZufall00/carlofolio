# CarloFolio – Hinweise für Claude

## Bauen ohne Mac

Cloud-Sessions laufen auf Linux und können kein iOS bauen. Der Web-Teil läuft dort aber vollständig:

- In `mobile/`: `npm ci`, `npm test` und `npm run build` (prüft auch die Typen) vor jedem Push.
- GitHub Actions baut nur Android (`.github/workflows/android.yml`). Für iOS gibt es hier keinen Check, weil das
  Repo privat ist und macOS-Minuten knapp sind.
- TestFlight- und App-Store-Builds macht Xcode Cloud, nur von Hand in App Store Connect gestartet.
  `mobile/ios/App/ci_scripts/ci_post_clone.sh` installiert Node 22 und CocoaPods und führt `npm ci` und
  `npm run sync -- ios` aus (Web-Build, `cap sync`, `pod install`). Die Build-Nummer vergibt Xcode Cloud.
- Neue Capacitor-Plugins brauchen danach nichts weiter: `cap sync` nimmt sie in die Pods auf.
