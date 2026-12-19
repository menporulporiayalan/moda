# móda migration plan

**Status — Proposed for review.** Baseline commit `bbcc494`. No migration, data transfer or release is authorized by this document.

## Decision

Build one workflow across web, iPhone and Android before committing to the full rewrite. Keep the existing app usable and retain its export format. The first milestone succeeds when a person adds a dress on a phone, sees it on the web, plans it for dinner without changing the office outfit, and sees the same day on the other phone.

The reason to migrate is to make device integration, testing and data growth easier to manage. GitHub counts the image-heavy generated `preview.html` as HTML. Marking that file as generated is a separate optional housekeeping change. The language chart is not a success metric.

If a small household beta is the only goal, first verify the existing hosted app on real devices. A full rewrite adds operational work. Continue with the proposed stack if native interaction, maintainability and a larger user base justify that cost. Do not hold a working private beta for a rewrite, but keep the [existing release gates](../QUALITY.md).

## Current baseline and target

| Area | Current implementation | Proposed owner and destination |
|---|---|---|
| Web | Shared `drape.html`, generated preview, local web server and separate hosted shell | Web agent · Next.js, React and TypeScript in `apps/web` |
| iOS and Android | SwiftUI/WKWebView and Java/WebView loading the local file or hosted site | Mobile agents · one Expo/React Native app in `apps/mobile`. iOS leads shared screens, Android leads device adapters and parity. Both review shared changes. |
| Business logic | Inline JavaScript, numeric catalogue positions and browser storage keys | Web and mobile · pure TypeScript in `packages/domain`, typed API client in `packages/api-client` |
| Design | Lavender and plum styling, serif headings, product photography, compact mobile navigation | Product owner and web · shared tokens and assets in `packages/design`, accessible platform-specific components |
| Service | Python WSGI, invitation-only accounts, versioned JSON snapshots in SQLite | Integration lead · FastAPI in `services/api`, PostgreSQL and private image storage |
| Quality | Python, Node, Playwright and device harnesses | Product owner · common acceptance fixtures and release evidence in `QUALITY.md` |

Maintain a single repository. Keep the existing app at its current paths until cutover. Use one shared API for all clients. Start with a modular service, one database and one private bucket. Do not add a separate Next.js business backend. Select supported runtime versions, lock dependencies and validate a clean build in the first technical spike.

## Delivery sequence

The effort bands below are preliminary engineering days, not elapsed-time promises. They assume build access, a staging host and an available tester. Re-estimate after the first workflow. Store review, provisioning and unforeseen migration repairs are excluded.

| Stage | Estimate | Work and acceptance gate |
|---|---:|---|
| 0 · Establish evidence | 2–4 days | Product owner records which builds and data stores actually exist. Run baseline CI, capture desktop and phone screenshots, exercise backup and restore on disposable data, and identify any existing users. Record failures separately from desired behaviour. |
| 1 · Prove the architecture | 4–7 days | Integration lead establishes workspaces, API contract, test database and image storage. Build the first workflow above on all three clients using test accounts. Include an interrupted upload, conflicting edits, denied gallery access and signed-out state. Review UI and cost before proceeding. |
| 2 · Migrate data safely | 5–9 days | Implement and rehearse the conversion below. Verify account boundaries, restore, photo integrity and version conflicts. Keep the existing service authoritative. |
| 3 · Complete feature parity | 10–18 days | Web and mobile agents work in parallel from the same fixtures. Deliver wardrobe management, studio, planning, Home and reports in that order. Require product-owner sign-off for each workflow on all platforms. |
| 4 · Private pilot | 4–8 days | Run isolation, recovery, accessibility, device and upgrade checks. Invite the owner first, then one consenting household tester. Observe one full week with the old version recoverable. |
| 5 · Release | 2–5 days | Rehearse final migration and rollback, build signed clients, verify deployment, monitor errors and approve each target independently. Remove legacy code only after acceptance and the agreed rollback window. |

Estimated total **27–51 engineering days**. The pilot observation week may overlap fixes. Stop after stage 1 if the architecture offers too little benefit. Preserve any useful contracts, tests and design assets.

## One design and feature contract

Keep the móda wordmark, purple palette, typography hierarchy, imagery treatment, spacing, icon meanings and familiar screen order. Record token values from the current CSS before refining them. Use native pickers, safe areas, back gestures and keyboard handling. Compare the same data at 375, 768 and 1280 px and on physical iOS and Android phones. Check text scaling, reduced motion, keyboard operation and accessible names. Avoid three independent design systems.

| Journey | Required behaviour on all three clients |
|---|---|
| Accounts | Invitation, signup, login, logout, session expiry, account recovery and deletion. Preserve the existing age and sex fields during migration. Review necessity and retention before expanding signup. No demo credentials or sample events in real accounts. |
| Wardrobe | Batch photo import with crop and category correction, editable retailer links with manual fallback, favourites, editing, removal and undo. Include shoes, watches and sunglasses. Treat automated recognition as a suggestion. |
| Studio | Select or swap by category, refresh without immediate repeats when alternatives exist, save and reopen a look, assign it to one event. Handle an empty wardrobe. |
| Calendar | Office, café and dinner remain separate on the same date. Preserve each time and outfit. Keep event creation simple. Protect worn records when applying transitions. Verify remove and undo. |
| Home | With events, show the selected outfit and a deduplicated packing list. Without events, show inspiration and favourites or guide the first upload. Hide unavailable weather. |
| Reports | Charts and clothing images match planned and worn counts, date changes and empty months. Provide accessible values. |
| Sync | After a confirmed save, other clients see the same data on refresh. Show unsaved, retry and conflict states. No silent overwrite. Retain export and restore. |

Do not add virtual try-on, a new recommendation service, live weather or payments during this migration. They can be estimated independently.

## Service and data migration

1. **Inventory before copying.** Identify hosted SQLite records, browser-local data, native local data and JSON backups separately. Use synthetic fixtures for development. A clean installation with no users needs no production backfill. Never upload local wardrobes without the user's explicit import.
2. **Preserve behaviour before changing storage.** Put FastAPI in front of a compatibility adapter for the existing account, wardrobe and import endpoints. Run current tests against both services. Preserve invitation rules, password verification, origin checks, logout and conflict responses. Use the existing web session model. Prove native session persistence, revocation and account switching before deciding whether separate mobile tokens are necessary.
3. **Move SQLite to PostgreSQL first.** Rehearse a snapshot-preserving import on a copy. Preserve password salts, verifiers and revision numbers. Revoke sessions and issue fresh invitations as needed at cutover. Never copy raw credentials to logs. Verify login after migration. Avoid changing the database and client protocol in the same release.
4. **Normalize behind a versioned API.** Model accounts, garments, media, favourites, looks and their pieces, events and their assigned pieces, wear records and packing progress. Every record belongs to its owner. Preserve the original local calendar date and time. Do not invent a timezone. Keep event outfits independent of future edits to a saved look.
5. **Preserve references.** Maintain an owner-scoped mapping from old numeric IDs to stable IDs, including the 18 sample positions and uploaded slots. Retain null slots as removed records. Never renumber by filtering first. Detect orphan references, duplicates, escaped names, legacy keys and link-only items. Quarantine unexpected input and report it before import. Re-running the importer must not duplicate data.
6. **Separate photos.** Validate image bytes, dimensions and size, remove location metadata, generate thumbnails and store private objects with owner checks. Verify photo checksums before deleting embedded copies. Do not expose permanent public URLs. Clean up failed uploads. Test deletion across originals, thumbnails and backup retention.
7. **Verify each rehearsal.** Compare counts per owner, active IDs, relationships, time and worn status, monthly totals and packing lists. Restore a legacy backup into a clean account. Reject stale writes and cross-account access. Keep an audit report without personal data.
8. **Introduce the new clients gradually.** Keep a single write authority. Until older clients are retired, support their snapshot format and enforce its 32 MiB request ceiling or explicitly require an upgrade. Later use per-record versions, idempotent writes, paged reads and separate media transfers. For the initial hosted release require connectivity for confirmed writes. Preserve local-only access until users have exported or migrated their data.

## Cutover and recovery

- Deploy staging separately from the demo, including a separate origin to avoid old offline caches. Test on disposable accounts first. Require HTTPS, restricted secrets, encrypted storage, tested backups, redacted errors and release monitoring.
- Freeze writes briefly, capture an encrypted database and media snapshot, record the final revision and run the verified importer. Keep new writes disabled until reconciliation and login checks pass. Reopen the old service immediately on mismatch.
- After writes resume, roll back the UI to the compatibility client against the current database. Do not restore a stale SQLite copy over new activity. If database rollback is required, pause writes, export the post-cutover changes and reconcile a tested reverse migration before reopening. If that cannot be done safely, stay read-only and repair forward.
- Stop rollout on any privacy breach, missing photo, incorrect owner, broken login, repeatable crash or lost edit. The product owner records the result and the responsible agent retests the fix. Keep reversible releases through at least the pilot and one subsequent release, subject to deletion and retention requirements.

## First planning checkpoint

Before implementation, confirm whether the priority is a household beta or a public product, which existing wardrobes must be preserved, and the available hosting budget. Default to an invitation-only household pilot and retain every existing wardrobe. No paid resources or external publishing are assumed.

The first implementation deliverables are a verified baseline, a staging architecture decision, a test fixture for the three-event day and the single working journey across all three clients. The product owner should update [team instructions](../AGENTS.md) when the new structure is approved and maintain the [release checklist](../QUALITY.md).
