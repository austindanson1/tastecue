# Validation

Use Node.js 22 or newer. All commands start at the repository root. Set `TASTECUE_OUT` for a custom build path. Use an output location you own. Build tools replace their generated files.

~~~sh
npm ci --ignore-scripts
npx playwright-core install chromium --only-shell
npm run check
~~~

The checks use disposable storage. They never ask a model to make a new draft. A new live comparison is a separate, opt-in command in [the project guide](PROJECT-KIT.md).

| Check | Coverage |
| --- | --- |
| `npm test` | Phrase relevance and exceptions, gallery inclusion and restore, image and URL validation, score arithmetic, shuffled orders, locking and invalid files |
| `npm run test:ui` | Browser build, personal library, keyboard navigation, responsive layouts, preview and skill archive |
| `node test/first-ui.mjs` | Blind drafts, independent scoring, local persistence, withheld labels, comments, reset, restore, prompts after reveal and isolated interactive water studies |
| `node --test test/whole-gallery.test.mjs` | Every matching reference, exception and opt-out behavior, long sets, incomplete runs and historical versions |
| `node test/whole-review.mjs` | Seven images together, a long gallery, 237 passages and zooming to the last match |
| `node test/galleries.mjs` | Samples, teaching questions, multiple projects, paste, image drops, export filtering, CLI installation and safe refresh, match-only test preview and backup restore |
| `node test/sunberry.mjs` | Original file hashes, four galleries, the prompt, both recorded outputs, a fresh copy and an editable local version |
| `node test/welcome.mjs` | Try the demo, start a project or browse galleries, check responsive layouts and reopen the app |
| `node test/gallery-home.mjs` | Sample tiles, selectable sonnets, tutorial, 20 words, saved pairs, new permissions on replacement and undo |
| `node --test test/combine.test.mjs` | Multiple pairs, withheld labels, data integrity, matching settings, local rendering and write protection |
| `node test/words.mjs` | Skip, undo, consent per choice and project, alternate adjectives, exact image exports, opt-out and a touch gesture on Chromium |
| `node test/reading.mjs` | Shakespeare passages, independent storage, returning to original votes and source links in exports |
| `node test/sublime.mjs` | Output digests, two decisions on the same shuffled pictures, None, reload, reveal and score download |
| `npm run test:evals` | Earlier lookup tests, the 18 main outputs, 12 supplementary outputs, prompts, screenshots and navigation |
| `npm run evals:profiles` | Three fictional libraries, portable profiles and replay of 27 previous lookup queries |
| `npm run test:media` | Video still selection, WebP, code files and stale-window protection. Requires FFmpeg with VP8 support. |
| `npm run test:mac` | Local app build and signing, Swift file safety, project setup and removal, legacy storage compatibility, and an isolated WKWebView integration run |
| `npm run test:clients` | Local Codex CLI skill discovery in a temporary home. This sends no model prompt. |
| `npm run sample` | Export a fictional personal skill from a fresh browser session and replay positive, excluded and irrelevant lookups |

`npm run check` includes unit tests, library, projects, first drafts, My words, the reading room, the sailboat test, earlier evaluations and profile replay. Install the respective Playwright engines and use `ENGINE=webkit` or `ENGINE=firefox` for additional browser coverage. The native integration test briefly displays a faint noninteractive window to keep the page visible to WebKit. It uses a test-only project instead of a human folder picker, and checks actual canvas pixels. The normal app requires a user-selected destination and confirmation.

## Reproduce the browser release

Run `npm run package:offline` in a clean checkout. The packager checks the five offline pages, their script hashes and embedded notices. It includes those pages, the MIT license, third-party notices and a self-contained Sunberry Isle project in `build/Tastecue-offline.zip`. The example uses the public artwork, a local rule and the current skill. Test it with the [local check](../INSTALL.md#check-the-example). Only named files enter the archive. The separate `build/Tastecue.html` is the same app as the copy inside the archive.

To check downloaded files, place `SHA256SUMS` and the three release assets in one directory and run `shasum -a 256 -c SHA256SUMS` on macOS or `sha256sum -c SHA256SUMS` on Linux. If you only downloaded the app, compare its SHA-256 value with the line for `Tastecue.html`. Checksums help detect transfer mistakes. Obtain them from a trusted release.

Before publishing, inspect the complete Git history being shared, run a secret scan, review asset rights and metadata, audit locked dependencies and test the files in a fresh directory. Never upload the entire build folder. Private study builds, app data and test downloads belong outside a release.

## Verify a Mac release

The public ZIP contains **Tastecue.app**, **Sunberry Isle** and the license. Extract it with `ditto -x -k`. Run the following from the extracted `Tastecue-macOS` directory.

~~~sh
codesign --verify --deep --strict Tastecue.app
spctl --assess --type execute --verbose=2 Tastecue.app
xcrun lipo -archs Tastecue.app/Contents/MacOS/Tastecue
xcrun stapler validate Tastecue.app
~~~

Check for both `arm64` and `x86_64`, the expected Developer ID in [setup](../INSTALL.md) and Apple's attached notarization ticket. Test a normal first launch, a returning library and the [sample lookup](../INSTALL.md#check-the-example). An existing browser install must not change which app opens.

For a source build, `npm run mac` builds for the current Mac. `npm run mac:universal` builds both architectures. Use separate empty `TASTECUE_OUT` directories for these builds. The build scripts sign for local use only. Distribution requires a Developer ID signature, secure timestamp, hardened runtime and Apple notarization. Run `npm run package:offline` with the same `TASTECUE_OUT` as the universal build. Set `TASTECUE_SIGNED_APP` to the separate, signed and stapled bundle before running `npm run package:mac`. It checks the extracted app and sample and updates `SHA256SUMS`. It never submits or publishes anything.

## Audit the evidence

See [the first-draft protocol](../evals/FIRST-DRAFTS.md) for the output definitions and optional macOS photo diagnostic. The builder checks all display-file digests, requires all conditions and validates the four executable studies against their fixed hashes. The scorecard uses human judgments only. See [the newer studies](../evals/NEW-STUDIES.md) for how to interpret the selection evidence.

To repeat the earlier activation experiment, use the [earlier study](../evals/README.md) and the files written by `npm run evals:profiles`. Keep every prompt identical across conditions and begin each run in a separate fresh project. Record which results were retrieved during the turn, which images were actually opened and which output was kept. A setup check alone only proves the skill was available.
