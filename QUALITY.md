# móda release decisions

The product owner reviews acceptance evidence for each platform and decides whether a build can be released. The current milestone is a local-first preview. Production release is blocked until the checks below pass.

## Repeatable checks

Run from the repository root with Node.js 20+ and Python 3.10+.

```sh
python3 -m unittest -v
node --test tests/smoke.cjs tests/backup.cjs tests/mirror.cjs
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
- The shared build succeeded. Four Python tests and seven simulated JavaScript tests passed, including favourites persistence across relaunch. The tests do not establish native storage reliability or visual parity.
- Browser checks could not run locally because Playwright is missing. Gradle and Xcode are also unavailable here. The CI workflow defines browser screenshot, offline reload, Android emulator and iOS simulator smoke checks. No CI result has been verified.
- Verify the preview-size switch is hidden in native landscape and tablet layouts. Confirm safe areas, photo selection, saved looks, favourites and calendar edits after closing and reopening both apps. Compare against the same web flow before signing off.

### Follow-up release review

The editing regression checks cover renaming and escaping text, removing an event-linked piece, undo, stable item IDs across relaunch and rollback after a simulated storage quota failure. Both platform shell scripts passed Bash syntax checks. CI results and real browser and device behaviour remain unverified.

1. **Release blocker** — Verify full backup replacement and failed restore rollback across a restart. On iOS check that removed values cannot return from the native mirror. Reject malformed imports without modifying existing records.
2. **Release blocker** — Exercise photo selection, permission denial and saved wardrobe persistence in each installed app. Android activity recreation alone does not establish persistence after process death.
3. **Before visual approval** — Inspect screenshots at both CI widths and test landscape, tablet layout and increased text size on devices.

### Backup follow-up and restart point

Local backup validation, quota rollback and the JavaScript portion of the iOS mirror have regression tests in tests/backup.cjs and tests/mirror.cjs. The iOS mirror now writes a complete snapshot after synchronous changes and only seeds an empty store. Device validation remains open.

Resume with the Platform checks workflow on the committed revision. Check browser screenshots and offline restore, Android debug APK and emulator logs, and iOS simulator save and relaunch logs. Assign failures to the corresponding platform agent, rerun checks and record the product owner's decision here. The prior review did not cover accounts, cloud sync, devices or live retail pages.

### Account release gate

**Decision: hold public production release.** Passing service tests permits local integration only. Run `python3 -m unittest -v tests.test_accounts` with a disposable database per case. The checks cover independent wardrobes, stale writes, restart persistence, unsupported keys, password validation and storage, duplicate registration, logout and seven-day expiration.

Before a public deployment:

1. Test two accounts on the same browser, including logout, offline reload, browser history and switching users. Previous wardrobe data, images and credentials must not be visible to the next user. Ensure delayed sync from one account never writes into the other.
2. Verify secure transport, cookie controls, request origin checks, throttling, session revocation and redaction of sensitive data in logs on the deployed service. Exercise failed writes and stale-version conflicts from two clients.
3. Confirm the UI clearly distinguishes device-only storage from account sync, especially in native builds. Verify recovery and deletion flows before accepting real personal details.

### Hosted service checkpoint

14 Python tests passed locally, including simulated HTTPS request metadata, signup with expiring codes, cookie flags, origin rejection, account isolation, stale writes, recovery and deletion. Seven wardrobe smoke tests, three transfer tests and one mirror test passed. These checks run without sockets. The hosted UI also started with a simulated empty wardrobe in a Node harness.

The hosted service, offline demo and mobile builds remain distinct. Run the image and browser jobs and verify the two connected builds against the deployed host. Confirm the hosted sign-in screen appears instead of sample items. Test concurrent sessions, 32 MiB limits, lost connectivity, logout and data deletion before inviting real users. No signed release or deployment is confirmed.

## Migration milestone 1 · three-event day

**Open for implementation. Hold migration and public release.** Baseline `bbcc494` passed 14 Python tests. The [synthetic fixture](tests/fixtures/three-event-day.json) passed the legacy restore validator and retained all three event records. This verifies the test input only.

Use a disposable staging account, seeded explicitly with the fixture and legacy sample catalogue. Map legacy IDs to stable IDs before testing. Use 18 June 2030 in the local calendar. Never seed real accounts. Run once from iPhone to web to Android, then from Android to web to iPhone.

| Check | Acceptance evidence |
|---|---|
| Upload | Deny gallery access, then retry with permission. Interrupt the upload and retry. Exactly one new dress and one private photo persist, with no false success. |
| Plan | Web displays the same dress. Assign it only to Dinner at 20:30. After relaunch the second phone shows all three events. Dinner contains the dress and remains unworn. Office at 09:00 remains worn with pieces 0, 4, 6. Café at 17:30 retains pieces 3, 1, 6 and remains unworn. |
| Preserve data | Saved office look, favourites, packed status and local times survive. No duplicate events. A stale concurrent update is rejected or reconciled without silently losing a change. |
| Privacy | Sign out and sign in as a different tester. No access to the first wardrobe or photo through cached screens, history or direct requests. |
| Review | Record revision, devices, OS versions, browser, failed steps and anonymized evidence. Compare web at 375, 768 and 1280 px and both physical phones. Confirm accessible controls and safe areas. Review operating cost before expanding scope. |

Product owner approval requires both directions to pass in staging. Keep existing clients and data authoritative until the separate migration rehearsal and recovery checks pass.

### Milestone 1 engineering checkpoint

Three Node migration tests passed locally. The new TypeScript client exercised the existing Python WSGI and SQLite stack through three simulated sessions. Office and Café were unchanged after assigning Dinner. The suite covers stale writes, an interruption, invalid input, removed slots and logout. These tests use synthetic photo bytes. No live data was transferred.

**Still open** — dependency resolution and lockfile review, FastAPI tests, Next and Expo builds, real authentication cookies on both mobile platforms, physical photo tests, visual comparison and cost review. The private application remains on the original code until the product owner signs off.
