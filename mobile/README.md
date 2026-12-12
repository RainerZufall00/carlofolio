# CarloFolio Mobile

ETF savings-plan tracker for grandparents as an iOS and Android app. No server, no account:
portfolios are set up in parent mode and transferred to the grandparents' phone by QR code.
Prices come straight from the device (Yahoo Finance) and are cached locally.

## Development

```bash
npm install
npm run dev        # in the browser, Yahoo goes through the Vite proxy
npm test           # calculations, QR codec, price cache, comparison with the old backend
npm run typecheck
```

## Building for iOS (Mac)

Requirements: Xcode, CocoaPods (`brew install cocoapods`), an Apple Developer account.

```bash
npm install
npm run sync               # web build + copy into the native projects + pod install
npx cap open ios           # opens ios/App/App.xcworkspace
```

The Xcode project is universal (iPhone + iPad, `TARGETED_DEVICE_FAMILY = 1,2`): one App Store app
runs on both. On iPad all orientations and Split View/Slide Over are allowed. The portfolio view
follows the available space, never the device: from 700 px width holdings and purchases sit side
by side, from 880 px and wider than tall the value and chart join them.
Screenshots (iPhone 6.9" and iPad 13"), store texts and the release checklist live in
[`store/`](store/README.md).

In Xcode: target **App** → *Signing & Capabilities* → choose a team. Change the bundle ID if needed
(currently `de.carlofolio.app`; then also `appId` in `capacitor.config.ts`). Then run it on an
iPhone, or upload it for TestFlight/App Store via *Product → Archive*. Without a Mac,
`.github/workflows/testflight.yml` does the archive and upload (see `CLAUDE.md`).

## Building for Android

Requirement: Android Studio (includes the SDK).

```bash
npm run sync
npx cap open android       # Android Studio → Run, or Build → Generate Signed APK
```

A signed APK can be installed directly (sideloading). For the Play Store, build an AAB.

Tablets: the same APK runs on Android phones and tablets (no fixed orientation, rotation and split
screen without a restart, two columns from 900 px width). The camera is declared optional so
tablets without one aren't filtered out of the Play Store. Devices without Google services
(e.g. Amazon Fire) have no QR scanner: send the link there with "Send link" and paste it under
"Scan QR code" → "Paste link". For the Play Store, upload screenshots for 7- and 10-inch tablets.

## Android release (APK)

Every release on GitHub carries the signed app as `CarloFolio.apk`; the README links
`releases/latest/download/CarloFolio.apk`. It is built by `.github/workflows/android.yml`,
started in one of three ways:

- in the browser: *Actions → Android → Run workflow*, branch `main`, enter the version (e.g. `1.2.3`)
- `gh workflow run android.yml -f version=1.2.3`
- `git tag v1.2.3 && git push --tags`

The run creates the tag and release `v1.2.3` (notes generated from the commits) and attaches the
APK; if the release already exists, only the APK is replaced. `versionName` comes from the version,
`versionCode` is the workflow's run number, so every APK installs as an update over the previous one.

**Once: create the keystore.** Updates only install over an APK signed with the same key. Keep
the keystore and its password backed up outside GitHub (e.g. in a password manager); if it is
lost, everyone has to reinstall the app.

```bash
keytool -genkeypair -v -keystore carlofolio-release.p12 -storetype PKCS12 \
  -alias carlofolio -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=CarloFolio"
base64 < carlofolio-release.p12 | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64   # macOS and Linux
gh secret set ANDROID_KEYSTORE_PASSWORD          # asks for the password from above
gh secret set ANDROID_KEY_ALIAS --body carlofolio
```

Without the GitHub CLI, add them under *Settings → Secrets and variables → Actions*:

| Secret | Content |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the keystore, base64-encoded on one line (`base64 -w0` on Linux) |
| `ANDROID_KEYSTORE_PASSWORD` | its password |
| `ANDROID_KEY_ALIAS` | the key's alias |
| `ANDROID_KEY_PASSWORD` | only if the key has a password of its own (not with PKCS12) |

With the secrets, every regular push build is release-signed as well; without them you get a debug
APK, and a release run fails.

## Sharing, links and landing page

A portfolio is shared as a QR code or link: `https://rainerzufall00.github.io/carlofolio/i/#z1.…`.
The portfolio data sits behind the `#` and never reaches a server. The page (`docs/i/` in the repo)
opens the app via `carlofolio://` (Android: `intent://`, falling back to the Play Store once its
link is entered in `docs/i/index.html`; without the app it links the App Store). The QR code holds
the same link, so the regular camera app works too.

One-time setup: GitHub → *Settings → Pages → branch `main`, folder `/docs`*. If the address changes
(own domain), update `SHARE_URL` in `src/config.ts`. With an own domain, real Universal Links /
App Links can be added later (the link then opens the app directly).

## Price source

Yahoo Finance is the default and recommended source (no key). In the settings (parent mode) EODHD
with an API key can be chosen instead; by default the key is passed along when sharing and taken
over on import if the device still uses Yahoo (both can be turned off). It is part of the device
backup. The EODHD integration follows the documentation but hasn't been tested with a real key yet.

## Demo mode

"Try it first (demo)" on the welcome screen: a sample portfolio with made-up prices generated
offline, nothing is saved. Meant for trying the app and for App Store review (mention it in the
review notes).

## Layout

```
src/core/      plain TypeScript, no React, fully tested
  engine.ts      transactions + portfolio values + chart data (port of the old Python backend)
  yahoo.ts       Yahoo Finance (default, no key)
  eodhd.ts       EODHD (API key), translates Yahoo tickers
  demo.ts        demo: sample portfolio + offline prices
  provider.ts    interface for price providers
  priceStore.ts  price cache: 1 request per security, incremental, at most once a day
  codec.ts       portfolio <-> QR code (compact JSON, deflate, base64url, validation)
  storage.ts     portfolios in Preferences (in the device backup), prices in the cache folder
src/ui/        screens with Ionic (iOS look on iPhone/iPad, Material on Android); Page.tsx = page scaffold
src/nav.ts     screens <-> routes (native transitions, swipe back)
src/state.tsx  app state, price refresh, demo
src/i18n.ts    language (German/English by device language), tr('Deutsch', 'English')
src/services.ts active price source (switchable)
src/config.ts  repo, privacy and share URLs
tests/         Vitest; tests/parity compares with the old FastAPI backend
```

Data: only the savings plans are stored (`Depot` in `src/core/types.ts`). Transactions, values and
charts are computed from savings plan + price series on every view (milliseconds).

### Comparison with the old backend

`tests/fixtures/golden.json` holds the old Python backend's results on synthetic price data
(`tests/parity/gen_golden.py`). The new calculations must match them to the cent. One deliberate
difference: on the first chart day the old backend used the next day's exchange rate (a bug in the
fetch range). The app uses the rate of the purchase day.

## Moving from the old server

Until 2026-10 CarloFolio was a self-hosted web app (FastAPI + React, Docker); it is in the git
history up to commit `c0aedf4`.

1. Fetch the database from the server: `docker compose cp backend:/app/data/etf_tracker.db .`
2. `python3 mobile/tools/export_legacy.py etf_tracker.db` prints one link per grandparent account
   (needs internet to look up currency and names at Yahoo).
3. In the app (parent mode): "Scan QR code" → "Paste link" → paste the link → import.
4. Check the portfolio, then scan its QR code from "Share" on the grandparents' phone.
5. Then shut the server down (`docker compose down`). Keep the database backup.
