<p align="center">
  <img src="mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png" width="96" alt="CarloFolio-Icon">
</p>

<h1 align="center">CarloFolio</h1>

<p align="center">
  <b>Das Depot für die Enkel, einfach im Blick – ETF-Sparpläne für Großeltern, ohne Konto und ohne Server.</b>
</p>

<p align="center">
  <a href="https://apps.apple.com/app/id6821128404"><img src="docs/images/app-store-badge.svg" height="54" alt="Laden im App Store"></a>
  &nbsp;
  <a href="https://github.com/RainerZufall00/carlofolio/releases/latest/download/CarloFolio.apk"><img src="docs/images/apk-badge.svg" height="54" alt="Android-App (APK) herunterladen"></a>
</p>

<p align="center">
  <a href="mobile/README.md">Entwickeln &amp; bauen</a> ·
  <a href="PRIVACY.md">Datenschutz</a> ·
  <a href="https://github.com/RainerZufall00/carlofolio/releases">Releases</a>
</p>

<p align="center">
  <img src="docs/images/iphone-welcome.webp" width="24%" alt="Startbildschirm auf dem iPhone">
  <img src="docs/images/iphone-depot.webp" width="24%" alt="Ein Depot mit Wert, Einzahlungen und Verlauf">
  <img src="docs/images/iphone-dark.webp" width="24%" alt="Die Ansicht eines Enkelkinds im Dunkelmodus">
  <img src="docs/images/iphone-share.webp" width="24%" alt="Ein Depot per QR-Code teilen">
</p>

## 💡 Worum es geht

Oma und Opa sparen für die Enkel, und möchten wissen, was daraus geworden ist – ohne
Online-Banking und ohne Fachchinesisch. Mit CarloFolio legen die Eltern die Sparpläne einmal an
und teilen sie per QR-Code oder Link. Die Großeltern scannen den Code mit Handy oder Tablet und
sehen ab dann jederzeit, wie viel das Depot wert ist, wie viel eingezahlt wurde und wie es sich
entwickelt hat.

> **Keine Bank, kein Broker.** CarloFolio ist nicht mit einem echten Depot verbunden, sondern
> rechnet die eingetragenen Sparpläne mit den Börsenkursen nach. Kurse ohne Gewähr, keine
> Anlageberatung.

## ✨ Funktionen

- 👵 **Für Großeltern gemacht** – große Schrift, große Schaltflächen, Gewinne und Verluste immer mit Pfeil
- 📈 **Wert, Einzahlungen und Verlauf** – Diagramm über 1 Monat bis „seit Beginn“, eine Ansicht pro Enkelkind
- 📲 **Teilen per QR-Code oder Link** – die Depotdaten stehen im Link und gehen nie an einen Server
- 🧮 **Sparplan in einer Minute** – ISIN, Betrag, Ausführungstag; Käufe mit echten Schlusskursen
- 💱 **Jedes Depot in seiner Währung** – Euro, Franken, Pfund, Dollar und weitere, umgerechnet zum Tageskurs
- 🔒 **Kein Konto, kein Server** – alles bleibt auf dem Gerät, keine Werbung, kein Tracking
- 📱 **iPhone, iPad und Android** – Hell- und Dunkelmodus, offline mit zwischengespeicherten Kursen, Deutsch und Englisch
- 🧪 **Demo-Modus** – zum Ausprobieren mit einem Beispieldepot

## 📚 Doku

- **[App entwickeln und bauen](mobile/README.md)** – iOS, Android, Releases, Aufbau des Codes
- **[App-Store-Release](mobile/store/README.md)** – Store-Texte, Screenshots, Checkliste
- **[Datenschutzerklärung](PRIVACY.md)**
- **[Landing-Page für geteilte Links](docs/)** – GitHub Pages, Ordner `/docs`

Die frühere Web-App (FastAPI + React, Docker) ist bis Commit `c0aedf4` in der Git-Historie.
Bestehende Depots daraus lassen sich mit `mobile/tools/export_legacy.py` in die App übernehmen.

## ☕ Unterstützen

CarloFolio ist kostenlos, ohne Werbung und ohne Abo. Wenn es Oma und Opa Freude macht, kannst du
mir einen Kaffee ausgeben:

<a href="https://buymeacoffee.com/rainerzufall00">
  <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" height="50" alt="Buy Me a Coffee">
</a>
