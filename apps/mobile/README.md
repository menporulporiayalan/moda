# móda mobile milestone

From the monorepo root install dependencies with npm, then run:

```sh
npm run typecheck -w @moda/mobile
cd apps/mobile
npx expo install --check
EXPO_PUBLIC_API_URL=https://your-staging-host.example npm start
```

Use an HTTPS origin without a path, reachable from both devices. Never include credentials in this public variable. Use an SDK 55 compatible Expo build. The separate app identifier protects the previous prototype during migration.

## Device acceptance

1. Confirm missing configuration blocks sign-in. With staging configured, create an invited test account on iOS and log into the same account on Android and web.
2. Cancel photo selection. Then select a dress, disconnect, try to save, and verify that the draft stays available. Reconnect, refresh first to check whether the save completed, and retry only if absent.
3. Refresh the other clients. Check the same dress and photo. On web plan Office and Dinner on the same date. On each phone refresh Calendar and enter that date. Confirm both event times and dress images.
4. On mobile select a dress and save another look with a distinct event time. Check that the earlier events are unchanged. Make a conflicting web change before saving a second mobile draft. Check the conflict notice, refresh, review and explicitly retry.
5. Log out. Verify account-specific photos disappear before signing into a separate account. Test expired sessions, keyboard handling, large text, VoiceOver and TalkBack.

Drafts are held in memory. A killed app can lose an unsaved draft. This milestone does not replace the existing platform apps.
