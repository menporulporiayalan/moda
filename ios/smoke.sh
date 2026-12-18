#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
build=$(mktemp -d)
bundle=com.menporulporiayalan.moda.smoke
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
pairs=[(int(r.split("iOS-")[1].split("-")[0]),r,d["deviceTypeIdentifier"]) for r,devices in json.load(sys.stdin)["devices"].items() if "iOS-" in r for d in devices if "iPhone" in d["name"]]
v,r,t=max(pairs)
assert v>=17
print(t,r)')
read -r type runtime <<<"$device"
udid=$(xcrun simctl create "moda-ci-$$" "$type" "$runtime")
trap 'xcrun simctl delete "$udid"; rm -rf "$build"' EXIT
xcrun simctl boot "$udid"
xcodebuild -project Moda.xcodeproj -scheme Moda -configuration Debug -derivedDataPath "$build" \
  -destination "platform=iOS Simulator,id=$udid" PRODUCT_BUNDLE_IDENTIFIER="$bundle" build
app="$build/Build/Products/Debug-iphonesimulator/Moda.app"
test -s "$app/preview.html"
for phase in save restore; do
  xcrun simctl install "$udid" "$app"
  SIMCTL_CHILD_MODA_SMOKE="$phase" xcrun simctl launch "$udid" "$bundle"
  data=$(xcrun simctl get_app_container "$udid" "$bundle" data)
  result="$data/Documents/smoke-$phase"
  for i in {1..45}; do
    [[ -s "$result" ]] && break
    sleep 1
  done
  cat "$result"
  grep -qx ok "$result"
  test -s "$data/Library/Application Support/wardrobe.json"
  xcrun simctl terminate "$udid" "$bundle"
done
