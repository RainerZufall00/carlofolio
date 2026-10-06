# Datenschutzerklärung – CarloFolio

*Stand: Oktober 2026 · [English version below](#privacy-policy--carlofolio)*

## Kurzfassung

CarloFolio hat **keinen Server und kein Konto**. Wir erheben, speichern und erhalten **keine**
personenbezogenen Daten. Alles, was du eingibst, bleibt auf deinem Gerät. Die App ruft nur
Börsenkurse ab, und zwar direkt von deinem Gerät beim Kursanbieter.

## Verantwortlicher

<!-- Vor der Veröffentlichung ausfüllen: Name, Anschrift, E-Mail. -->
[Name]
[Anschrift]
[E-Mail]

## Welche Daten auf deinem Gerät gespeichert werden

- Depots: Name des Depots (z. B. „Oma & Opa“), Namen der Kinder, Sparpläne (Wertpapier,
  Betrag, Datum).
- Einstellungen: Modus (Eltern/Großeltern), optional eine PIN (nur als Prüfwert, nicht im
  Klartext), optional ein API-Schlüssel eines Kursanbieters.
- Zwischengespeicherte Börsenkurse.

Diese Daten liegen im Speicher der App. Depots und Einstellungen sind Teil des normalen
Geräte-Backups (iCloud bzw. Google), wenn du es aktiviert hast; das richtet sich nach den
Bedingungen von Apple bzw. Google. Durch Löschen der App werden alle Daten auf dem Gerät entfernt.

## Abruf von Börsenkursen

Um Kurse anzuzeigen, verbindet sich dein Gerät direkt mit dem gewählten Kursanbieter:

- **Yahoo Finance** (Standard), Server `query1.finance.yahoo.com` und `query2.finance.yahoo.com`.
  Datenschutz: <https://legal.yahoo.com/de/de/yahoo/privacy/index.html>
- **EODHD** (nur wenn in den Einstellungen gewählt), Server `eodhd.com`.
  Datenschutz: <https://eodhd.com/financial-apis/privacy-policy>

Dabei werden technisch notwendig deine IP-Adresse, eine Geräte-/Browserkennung (User-Agent) und
die abgefragten Wertpapierkennungen (ISIN bzw. Börsenkürzel) übertragen, bei EODHD außerdem der
API-Schlüssel. **Nicht** übertragen werden Namen, Beträge oder sonstige Inhalte deiner Depots.

## Kamera

Die Kamera wird nur zum Scannen eines Depot-QR-Codes verwendet, wenn du das ausdrücklich
startest. Die Erkennung läuft auf dem Gerät (iOS: Google ML Kit; Android: Google Code Scanner
der Google-Play-Dienste). Bilder werden weder gespeichert noch übertragen.

## Teilen von Depots

Ein QR-Code oder Link enthält die Depotdaten (siehe oben) und, wenn du EODHD nutzt,
standardmäßig auch den API-Schlüssel (beim Teilen abwählbar). Wenn du einen Link per Messenger oder E-Mail verschickst, gelten
für diese Übertragung die Bedingungen des jeweiligen Dienstes.

Links verweisen auf eine Seite auf GitHub Pages (`rainerzufall00.github.io`), die das Depot an
die App übergibt. Die Depotdaten stehen im Link hinter dem „#“ und werden vom Browser **nicht**
an den Server gesendet. Beim Aufruf der Seite verarbeitet GitHub technisch notwendige Daten wie
deine IP-Adresse: <https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement>

## Keine Analyse, keine Werbung

Die App enthält keine Analyse-, Tracking- oder Werbedienste und keine Cookies.

## Deine Rechte

Da wir keine personenbezogenen Daten verarbeiten, liegen bei uns keine Daten über dich vor. Für
Fragen kannst du dich an den oben genannten Verantwortlichen wenden. Du hast außerdem das Recht,
dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren.

## Änderungen

Ändert sich die App so, dass diese Erklärung angepasst werden muss, wird sie hier aktualisiert.
Der Verlauf ist im Git-Repository einsehbar.

---

# Privacy Policy – CarloFolio

*As of October 2026*

**Summary:** CarloFolio has no server and no account. We do not collect, store or receive any
personal data. Everything you enter stays on your device.

**Controller:** see the German section above.

**Stored on your device:** depots (depot name, children's names, savings plans), settings
(mode, an optional PIN stored only as a hash, an optional market-data API key) and cached
prices. Depots and settings are part of your regular device backup (iCloud / Google) if
enabled. Deleting the app removes all data.

**Price data:** your device connects directly to the selected provider, Yahoo Finance (default;
<https://legal.yahoo.com/us/en/yahoo/privacy/index.html>) or EODHD (if selected;
<https://eodhd.com/financial-apis/privacy-policy>). This transmits your IP address, a user
agent and the requested security identifiers (and, for EODHD, the API key). No names, amounts
or other depot contents are transmitted.

**Camera:** used only to scan a depot QR code when you start it. Recognition runs on the device
(iOS: Google ML Kit; Android: Google Code Scanner of Google Play services). No images are stored
or transmitted.

**Sharing:** a QR code or link contains the depot data and, if you use EODHD, by default the API key
(can be deselected when sharing). When
sent via a messenger or e-mail, that service's terms apply. Links point to a GitHub Pages site
that hands the depot to the app; the depot data is in the URL fragment (after "#") and is not
sent to the server. GitHub processes technically necessary data such as your IP address when
the page loads.

**No analytics, no ads, no cookies.**

**Changes** are published here; the history is visible in the Git repository.
