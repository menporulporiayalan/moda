# móda on Android

Use JDK 17, Gradle 8.11.1, Android SDK 35 and an updated Android System WebView. Set ANDROID_HOME to the SDK directory. From the repository root run

```sh
python3 build.py
gradle -p android assembleDebug
adb install -r android/build/outputs/apk/debug/*-debug.apk
```

The APK filename may follow the Gradle root name. Check the debug directory for the generated APK. The build packages the same preview as iOS and web. The system picker grants access to selected images. Network loading is disabled in the offline build. See the deployment guide for hosted builds. Product links open in the system browser and product entry uses manual review. The local Python importer is separate. Browser storage belongs to this installation and clearing app data removes saved pieces.

Test on a phone with Android 8 or later and a current WebView. Try selecting and cancelling a photo, saving a crop, rotating, relaunching offline, opening a saved retailer link and styling the imported piece. Verify the top and bottom controls clear system bars on Android 15.

## Device checks

With an emulator or device attached, run `bash android/check-device.sh` from the repository root. It rebuilds the shared page and runs the AndroidX instrumentation test for offline startup, photo import screen, native back, durable browser storage across recreation, and navigation. Results are in `android/build/reports/androidTests/connected/`. Verify the real system picker separately by cancelling and then selecting a photo.
