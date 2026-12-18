# móda for iOS

The SwiftUI app bundles the shared preview in WKWebView. Requires Xcode 15+ and iOS 17+. From the repository root on macOS, rebuild the shared page after web changes, then build for Simulator.

```sh
python3 build.py
xcodebuild -project ios/Moda.xcodeproj -scheme Moda -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
open ios/Moda.xcodeproj
```

Choose the Moda target and run on an iPhone simulator. For a physical device choose your signing team and an available bundle identifier.

## Device checks

1. Launch offline. Confirm sample images load and bottom navigation clears the home indicator.
2. Select Add photo. Test cancellation, Files, Photos and camera on a physical phone. WKWebView handles file inputs. Review crops and save a piece.
3. Save a look, terminate and relaunch. Check that the item and look persist. Test Cancel and Delete in the confirmation dialog.
4. Add a shopping link manually. Verify HTTPS product links open outside the app and other protocols are blocked.

The default persistent WebKit store is device-local. Test file-origin storage across updates before shipping. Clearing app data removes the wardrobe. Account and weather screens remain simulations. The bundled page has no retailer backend or cloud sync.
