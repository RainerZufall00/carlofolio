# App Store release

Everything App Store Connect needs for CarloFolio, in **German and English**. The texts are in
[fastlane deliver](https://docs.fastlane.tools/actions/deliver/) format under `metadata/`, but can
just as well be copied and pasted.

```
store/
├── metadata/de-DE/        name, subtitle, description, keywords, promotional text, URLs, release notes
├── metadata/en-US/        the same in English (en-GB: copy for the British store)
├── metadata/review_information/notes.txt   notes for App Review (English)
├── screenshots/<de-DE|en-US>/   not in the repo: `python3 store/render.py` creates them
│   ├── iPhone-6.9/        7 images, 1320 x 2868
│   ├── iPhone-6.3/        7 images, 1206 x 2622 (the "6.1" or 6.3"" field)
│   ├── iPad-13/           3 images, 2064 x 2752
│   ├── iPhone-Duo-outer/  3 images, 1398 x 2034 (German only so far, see "iPhone Duo")
│   ├── iPhone-Duo-inner/  4 images, 2853 x 2007 (German only so far)
│   ├── Header-21x9/       product page header, 3840 x 1646
│   └── Search-3x2/        search results image, 3840 x 2560
├── screenshots-src/<de|en>/  raw simulator screenshots (real prices, sample data)
└── render.py              creates screenshots/ from screenshots-src/ (frames, headlines)
```

## Checklist

- [ ] **Privacy policy:** enter name, address and email under "Verantwortlicher" / "Controller" in
      `PRIVACY.md`. Apple rejects a privacy URL without a contact.
- [ ] **Support URL:** `docs/index.html` links "Help & contact" to the GitHub issues (bilingual).
      Check that issues are enabled in the repo, or add an email address as well.
- [ ] `metadata/copyright.txt`: replace `[Name]`.
- [ ] `metadata/review_information/`: first name, last name, email, phone for reviewers' questions.
- [x] Register the bundle ID `de.carlofolio.app` under developer.apple.com → *Identifiers* and create
      the app in App Store Connect (team `W43R8T87ML` is set in the Xcode project).
- [x] GitHub Pages active (*Settings → Pages → branch `main`, folder `/docs`*).
- [x] After approval: App Store link in `docs/i/index.html` (fallback of the share links).

## App Store Connect: details

| Field | Value |
|---|---|
| Primary language | German; additional localizations: English (U.S.), English (U.K.) |
| Bundle ID / SKU | `de.carlofolio.app` / `carlofolio` |
| Category | Finance (secondary: Lifestyle) |
| Price | Free, no in-app purchases |
| Availability | All countries. Each portfolio has its own currency (20 currencies, default from the device region) |
| Devices | iPhone and iPad (Mac with Apple silicon: deselect "Designed for iPad", untested) |
| Version | `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` in the Xcode project |
| Export compliance | No own encryption; `ITSAppUsesNonExemptEncryption = false` is set |
| Content rights | "Contains third-party content": **Yes** (market prices from Yahoo Finance or EODHD, loaded by the device at runtime). Answer the follow-up question about the necessary rights truthfully yourself; Yahoo offers no official license (see the Yahoo section below) |

### Age rating

Answer every question with "No" / "None" → **4+**. No gambling, no user-generated content, no
unrestricted web access, no purchases.

### App privacy ("nutrition labels")

**"Data Not Collected".** Reasoning, in case Apple asks:

- There is no developer server, no account, no analytics, no advertising.
- Portfolios and settings only leave the device when the user shares them herself by QR code or
  link (data in the URL fragment, never sent to a server).
- Price requests go straight from the device to Yahoo Finance or EODHD and contain only security
  identifiers, no user data; the developer receives none of it.

The app's privacy manifest (`ios/App/App/PrivacyInfo.xcprivacy`) declares the "Required Reason
APIs" in use: UserDefaults (CA92.1, `@capacitor/preferences`) and file timestamps (C617.1,
`@capacitor/filesystem`). ML Kit and Capacitor ship their own manifests.

### Notes for App Review

In `metadata/review_information/notes.txt` (English). Gist: no login needed, demo mode
("Try it first (demo)") shows everything without a network; the app is not a broker.

### Languages in App Store Connect

1. *App Information* → language at the top right → add **English (U.S.)**, enter name and subtitle
   from `metadata/en-US/`. Optionally **English (U.K.)** with the same texts (`en-GB/`), so the
   British store doesn't show the German version.
2. In the version, enter description, keywords, promotional text, release notes, URLs and the
   screenshots from `screenshots/<locale>/` per language.

The app itself follows the device language: German on German devices, English otherwise
(`src/i18n.ts`). `CFBundleLocalizations` (de, en) makes the App Store list both languages and lets
the per-app language choice in iOS Settings work.

### Tags

Apple writes the App Store tags (the keywords under the app name) itself from description and
keywords; in App Store Connect they can only be reviewed and unsuitable ones deselected. Keep:
anything about investing, portfolio, ETF, family, children/grandchildren, saving. Deselect:
trading, crypto, banking, budgeting (the app does none of these).

The keywords (`keywords.txt`) don't repeat words from name and subtitle (those count anyway) and
contain no third-party trademarks such as "MSCI World" (guideline 2.3.7).

## Header and search results (new since October 2026)

Optional, reviewed separately from the app. Upload per language in App Store Connect under
*App Information* → *Product Page*, or in the new asset library:

| Slot | File | Content |
|---|---|---|
| Header (21:9) | `Header-21x9/header.png` | headline on the left, iPad + iPhone on the right |
| Search results (3:2) | `Search-3x2/search.png` | headline at the top, three iPhones (share, portfolio, dark) |

Specification: <https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/>.
After uploading, check in the App Store Connect preview that nothing important is cut off or
covered by the app name.

## Screenshots

Order = file name. The first three show in search results.

| # | iPhone | German | English |
|---|---|---|---|
| 1 | Portfolio "Mia & Ben" | Das Depot der Enkel. Einfach im Blick. | Grandkids’ savings, at a glance. |
| 2 | Sharing by QR code | Per QR-Code zu Oma & Opa. | One QR code to the grandparents. |
| 3 | Holdings and purchases (Mia) | Jede Anlage. Jeder Kauf. | Every holding. Every purchase. |
| 4 | Savings plan form | Sparplan anlegen mit der ISIN. | Add a savings plan by ISIN. |
| 5 | Family portfolios | Alle Großeltern. Alle Enkel. | All grandparents. All grandkids. |
| 6 | Grandparent view, dark | Angenehm zu jeder Tageszeit. | Easy on the eyes, day and night. |
| 7 | Welcome screen | Kein Konto. Kein Server. | No account. No server. |

iPad: overview (two columns), dark mode, sharing.

Which iPhone field App Store Connect asks for depends on its current state: if it says "6.1" or
6.3"", use the images from `iPhone-6.3/`, for "6.9"" those from `iPhone-6.9/`. The content is the same.

### Regenerating

Headlines and order are at the top of `render.py`. Then:

```bash
python3 store/render.py
```

Needs Google Chrome or Playwright's headless Chromium (`CHROME=…` to override). Also runs on Linux
(cloud sessions) with Pillow instead of `sips`; the headlines are then set in Inter instead of SF Pro
and may wrap differently, so check the images. Slides without a raw screenshot are skipped with a message.

New raw screenshots: iPhone 18 Pro Max and iPad Pro 13" in the simulator; for English with
`defaults write -g AppleLanguages -array en-GB` (and `AppleLocale en_GB`) and a restart, status bar with
`xcrun simctl status_bar <id> override --time 9:41 --batteryState discharging --batteryLevel 100`,
test data via `xcrun simctl spawn <id> defaults write de.carlofolio.app CapacitorStorage.state -string '<AppState JSON>'`
(sample portfolio "Oma Ingrid & Opa Klaus" or "Grandma & Grandpa Lee" with Mia and Ben, real ETFs).

Note: ML Kit has no arm64 simulator slice, and the iOS 27 simulators no longer run x86_64. For the
simulator, build a copy of the iOS project without `CapacitorMlkitBarcodeScanning` in the Podfile
(the scanner is missing then, everything else works).

## iPhone Duo

As of October 2026 ([Apple](https://developer.apple.com/iphone-duo/prepare/)):

- iOS 27 SDK: the app fills almost the whole inner screen but leaves the status bar on the right free.
- iOS 27.1 SDK: edge to edge. Archive with Xcode 27.1 or later for that.
- Simulator: `xcodebuild -downloadPlatform iOS` under Xcode 27.2 downloads a separate Duo runtime
  (`iOS-27-2-iPhone19-4`; the download keeps going after the regular 27.2 runtime). Only it matches
  the device: `xcrun simctl create "iPhone Duo" com.apple.CoreSimulator.SimDeviceType.iPhone-Duo
  com.apple.CoreSimulator.SimRuntime.iOS-27-2-iPhone19-4`.
- Unfolding only works by hand: Xcode → Open Developer Tool → Device Hub, buttons at the bottom of the window.
- Outer 466 × 678 pt (1398 × 2034 px), inner 669 × 951 pt (2007 × 2853 px); capture the inner screen
  with `xcrun simctl io <id> screenshot --display=LCD-1 file.png`. The status bar is on the right
  (outer, inner landscape) or at the top (inner portrait). Raw images: `screenshots-src/de/d_*.png`.
- `render.py` puts them into frames with headlines (`screenshots/<locale>/iPhone-Duo-outer|inner/`),
  ready for upload. Both sets work on their own, whether App Store Connect shows one Duo field or two.
- Still missing: the English raw images. Take them with the English sample data and save them under
  the same names in `screenshots-src/en/` (`d_outer_depot`, `d_outer_list`, `d_outer_dark`,
  `d_inner_depot_land`, `d_inner_dark_land`, `d_inner_mia_port`, `d_inner_list_port`); the English
  headlines are already in `render.py`.
- From April 2027 App Store Connect requires iPhone Duo screenshots. Submitting them earlier earns
  the Duo badge on the product page. Sizes:
  [screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).

## Yahoo Finance and App Review

By default the app loads prices from unofficial Yahoo endpoints. Yahoo offers no official API and
no license for them. Apple guideline 5.2.2 requires permission to show content from a third-party
service. Reviewers rarely check this but may ask. If Apple asks about the rights to the price data:
switch to a licensed provider (EODHD is built in; showing data in an app needs a commercial plan,
check the provider's terms).
