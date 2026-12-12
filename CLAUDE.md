# CarloFolio – notes for Claude

## Language

Everything on GitHub is written in **English**: READMEs and other docs, code comments, commit
messages, pull requests and issue comments. The app's UI stays German and English (`tr()` in
`mobile/src/i18n.ts`); `PRIVACY.md` and the store texts under `mobile/store/metadata/` stay bilingual.
Talk to the user in whatever language they use.

## Building without a Mac

Cloud sessions run on Linux and can't build iOS. The web part runs there completely, though:

- In `mobile/`: `npm ci`, `npm test` and `npm run build` (also checks types) before every push.
- GitHub Actions builds Android (`android.yml`) and iOS (`ios.yml`, simulator build with Xcode 27.2)
  on every push that touches `mobile/`. The repo is public, so the macOS runners cost nothing. After
  changes to the iOS part or to plugins, wait for the push's `iOS` check before calling the work done.
- TestFlight and App Store builds come from GitHub Actions: `.github/workflows/testflight.yml`, started
  by hand (Actions → TestFlight → Run workflow; `gh workflow run testflight.yml -f version=1.2.3`). The
  workflow runs `npm ci` and `npm run sync -- ios` (web build, `cap sync`, `pod install`) and then calls
  `mobile/ios/App/ci_scripts/testflight.sh`: archive, sign with the developer's own certificates
  (repository secrets), check the signature, upload. Build number = UTC time `yyMMddHHmm`. If the
  project's version has already been released, enter a new one.
  Not Xcode Cloud: its cloud-managed certificate breaks on the umlaut in the account name (ITMS-90035);
  `ci_post_clone.sh` is only a leftover from that.
- New Capacitor plugins need nothing else: `cap sync` adds them to the Pods.
- Android releases: `gh workflow run android.yml -f version=1.2.3` (or Actions → Android → Run workflow)
  attaches the signed `CarloFolio.apk` to the GitHub release (keystore from repository secrets, see
  "Android release" in `mobile/README.md`). Cloud sessions can't start workflows or push tags; the
  user starts it in the browser.
