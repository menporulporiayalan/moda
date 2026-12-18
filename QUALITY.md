# móda release decisions

The product owner reviews acceptance evidence for each platform and decides whether a build can be released. The current milestone is a local-first preview. Production release is blocked until the checks below pass.

## Repeatable checks

Run from the repository root with Node.js 20+ and Python 3.10+.

```sh
python3 -m unittest -v
node tests/smoke.cjs
```

The importer tests use fixtures. The smoke tests exercise inline app code in a minimal DOM simulation, covering both the portable preview and editable source. They verify saved looks after reopening, assignment to an individual event, wear reports and the unscheduled-day flow. Width inputs do not test layout.

## Acceptance before release

1. Build and launch each target on a clean installation. Check desktop browser, narrow mobile browser, iOS and Android. Record build version, device or browser, and pass or fail.
2. Import a photo, correct crops, save an outfit, assign it to one of three same-day events and reopen the app. Confirm saved photos, outfits and unrelated events remain intact. Repeat offline. Check permission denial and storage failure.
3. Test retailer links with and without metadata. Manual edits must remain available when import fails. Do not claim live store compatibility from fixtures.
4. Verify keyboard navigation, screen reader names, text scaling, touch controls and photo layout on each target. Check that navigation does not cover content.
5. Use only fictitious details in the simulated login. Do not collect real credentials. Before release, either remove the simulation for a local-only app or validate real authentication, sign-out and user data separation.
6. Block releases for data loss, unexpected sharing, inaccessible core actions or repeatable crashes. Record failures, assign the platform owner and repeat the affected test after fixes.

## Integrated review · 19 December 2026

**Decision: approve local preview testing. Hold production release on all three platforms.**

- The web shell, iOS WKWebView and Android WebView share the generated wardrobe markup, styles and interactions. Native builds bundle the preview. Retailer metadata lookup requires the online local server. The native apps support manual link review.
- The shared build succeeded. Four Python tests and four simulated JavaScript tests passed, including favourites persistence across relaunch. The tests do not establish native storage reliability or visual parity.
- Browser checks could not run locally because Playwright is missing. Gradle and Xcode are also unavailable here. The CI workflow defines browser screenshot, offline reload, Android debug and iOS simulator build checks. No CI result has been verified.
- Verify the preview-size switch is hidden in native landscape and tablet layouts. Confirm safe areas, photo selection, saved looks, favourites and calendar edits after closing and reopening both apps. Compare against the same web flow before signing off.
