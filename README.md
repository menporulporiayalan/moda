<p align="center"><img src="assets/moda.svg" width="104" alt="móda logo"></p>

# móda

A personal digital wardrobe for phones and desktops. Catalogue clothes from a photo or shopping link, try combinations, and plan what to wear for each event in your day.

![Wardrobe design preview with four dresses](wardrobe.png)

## Migration in progress

The [migration plan](docs/migration-plan.md) and [first milestone](docs/staging.md) describe the parallel Next.js, Expo and FastAPI clients. They are for disposable staging accounts only. The existing apps below remain authoritative.

## Private hosted edition

Use the [HTTPS deployment guide](deploy/README.md) for invitation-only accounts. Each account begins with an empty wardrobe. A single server stores wardrobe data, including photos, in SQLite. The web client saves edits in the background. Reload to fetch changes from another device. When two edits conflict, the older revision is rejected. Export pending edits before reloading.

The hosted edition requires a connection. Configure the same HTTPS hostname in the iOS and Android builds to use the same account. Unconfigured mobile builds and the portable file run the independent offline demo. The hosted edition has not yet passed deployment and device acceptance. See the [release checklist](QUALITY.md).

## Try the demo

Download [preview.html](preview.html) and open it in a modern browser. The demo includes 18 sample pieces. Choose **Outfits → Refresh** to see a new combination, then swap individual pieces, save the look or assign it to an event.

- **Wardrobe** separates items photographed on a plain background. Review the proposed crops and categories before saving.
- **Calendar** supports multiple outfits per day. Compare changes between events and build a packing list.
- **Reports** show planned outfits, logged wears and monthly wardrobe use.

## Shopping links

The standalone demo accepts links and manual details. To try automatic imports, run the local server with Python 3.10 or newer. No third-party packages are needed.

```sh
python3 server.py
```

Open [the local app](http://127.0.0.1:8765/) and choose **Wardrobe → Add from link**. The server requests public product metadata and photos from supported retailers including AJIO, Amazon, Myntra and Flipkart. Results depend on what the store exposes. Live retailer compatibility is unverified. Check the details before saving.

## Development

Edit `drape.html` and the files in `assets/`, then rebuild the portable demo and run the importer tests.

```sh
python3 build.py
python3 -m unittest -v
```

## Offline demo status

Login and weather are simulated. Use sample credentials only. Saved data stays in browser storage and is separate for the standalone file and local server. There is no account isolation or cloud sync. The local server is intended for personal testing. The fashion imagery is AI-generated.

## One app across three platforms

The web, [iOS](ios/README.md) and [Android](android/README.md) builds share the same screen code, icons, styling, data model and outfit logic. Both mobile projects bundle the generated preview. Rebuild it before compiling either project. Each installation keeps its own data.

| Platform | How to try it |
| --- | --- |
| Web | Run `python3 server.py`, open the local app and install from a supported browser. Restart the server after rebuilding. Close existing tabs to activate an updated offline version. |
| iOS | Open `ios/Moda.xcodeproj` in Xcode and run the Moda target. |
| Android | Use JDK 17 and Gradle 8.11.1 to run `gradle -p android assembleDebug`. |

The installed mobile previews accept links with manually reviewed details. Automatic store metadata requires the local Python service in the web preview.

## Team and release checks

The [project instructions](AGENTS.md) assign ownership to four Codex roles in `.codex/agents/`. The product owner records the [release decision](QUALITY.md). The platform workflow checks the generated preview, runs tests, captures desktop and phone browser views and attempts both mobile builds. Native device verification is separate.

Run `node tests/smoke.cjs` alongside the Python tests. With Playwright and Chromium installed, run `node tests/browser.cjs` while the local server is running.
Append `#preview` to the desktop URL to enable the Web and Mobile size controls during design review.

## Move a wardrobe between devices

Open **Backup** and save the JSON file or select and copy its contents. Keep it private. Photos, links and event names are unencrypted. On the destination, open **Backup**, load the file or paste the text, then choose **Restore backup**. Save a copy of the destination first. Restore replaces its wardrobe, favourites, looks, events and packing lists. The export includes today's packing checklist only. File handling depends on the host app. Use copy and paste if downloads are unavailable.

Run the full local suite with `python3 -m unittest -v` and `node --test tests/smoke.cjs tests/backup.cjs tests/mirror.cjs`. The device checks use `bash android/check-device.sh` with a running emulator and `bash ios/smoke.sh` on macOS.
