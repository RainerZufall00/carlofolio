# CarloFolio – Hinweise für Claude

## Bauen ohne Mac

Cloud-Sessions laufen auf Linux und können kein iOS bauen. Der Web-Teil läuft dort aber vollständig:

- In `mobile/`: `npm ci`, `npm test` und `npm run build` (prüft auch die Typen) vor jedem Push.
- GitHub Actions baut Android bei jedem Push (`android.yml`) und iOS **nur bei Pull Requests** (`ios.yml`,
  Simulator-Build mit Xcode 27.2), weil das Repo privat ist und macOS-Minuten knapp sind. Änderungen am iOS-Teil
  oder an Plugins also per PR einreichen und den `iOS`-Check abwarten, bevor die Arbeit als fertig gilt.
- TestFlight- und App-Store-Builds macht GitHub Actions: `.github/workflows/testflight.yml`, von Hand gestartet
  (Actions → TestFlight → Run workflow; `gh workflow run testflight.yml -f version=1.2.3`). Der Workflow macht
  `npm ci` und `npm run sync -- ios` (Web-Build, `cap sync`, `pod install`) und ruft dann
  `mobile/ios/App/ci_scripts/testflight.sh` auf: archivieren, mit den eigenen Zertifikaten signieren
  (Repo-Secrets), Signatur prüfen, hochladen. Build-Nummer = UTC-Zeit `yyMMddHHmm`. Ist die Version im Projekt
  schon freigegeben, eine neue angeben. Ein Lauf kostet rund 10 der ~200 freien macOS-Minuten im Monat.
  Nicht Xcode Cloud: dessen Cloud-Zertifikat scheitert am Umlaut im Kontonamen (ITMS-90035);
  `ci_post_clone.sh` ist nur noch ein Überbleibsel dafür.
- Android-Releases: `gh workflow run android.yml -f version=1.2` legt Tag und GitHub-Release mit der signierten APK
  an (Keystore aus den Repo-Secrets, siehe Kopf von `android.yml`). Version gleich halten wie bei TestFlight.
- Neue Capacitor-Plugins brauchen danach nichts weiter: `cap sync` nimmt sie in die Pods auf.
