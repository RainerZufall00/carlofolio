# App-Icon und Splash

`icon.svg` ist die Quelle: das Baby-Symbol der ursprünglichen Web-App (lucide „baby“, ISC-Lizenz)
mit einer steigenden Sparlinie. Die PNGs daneben sind daraus gerendert:

- `icon-only.png`: iOS-Icon und Android-Legacy-Icon (1024 px, ohne Transparenz)
- `icon-foreground.png` + `icon-background.png`: adaptives Android-Icon
- `splash.png` / `splash-dark.png`: Startbildschirm hell/dunkel (2732 px)

Nach einer Änderung die PNGs neu rendern und `npm run assets` ausführen: Das erzeugt alle
Größen in `ios/` und `android/`.
