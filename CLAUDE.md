# CarloFolio – Hinweise für Claude

## Bauen ohne Mac

Cloud-Sessions laufen auf Linux und können kein iOS bauen. Der Web-Teil läuft dort aber vollständig:

- In `mobile/`: `npm ci`, `npm test` und `npm run build` (prüft auch die Typen) vor jedem Push.
- GitHub Actions baut Android bei jedem Push (`android.yml`) und iOS **nur bei Pull Requests** (`ios.yml`,
  Simulator-Build mit Xcode 27.2), weil das Repo privat ist und macOS-Minuten knapp sind. Änderungen am iOS-Teil
  oder an Plugins also per PR einreichen und den `iOS`-Check abwarten, bevor die Arbeit als fertig gilt.
- TestFlight- und App-Store-Builds macht Xcode Cloud, nur von Hand in App Store Connect gestartet.
  `mobile/ios/App/ci_scripts/ci_post_clone.sh` installiert Node 22 und CocoaPods und führt `npm ci` und
  `npm run sync -- ios` aus (Web-Build, `cap sync`, `pod install`). Die Build-Nummer vergibt Xcode Cloud.
- Neue Capacitor-Plugins brauchen danach nichts weiter: `cap sync` nimmt sie in die Pods auf.
