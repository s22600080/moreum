#!/usr/bin/env bash
# A foreground Activity alone is not proof that the release WebView rendered.
# Require a fresh accessibility hierarchy with both our package and home copy.
set -u
OUT=$1
mkdir -p "$OUT"
: > "$OUT/release-ui.xml"
: > "$OUT/release-dump.txt"
adb shell input keyevent WAKEUP >/dev/null 2>&1 || true
adb shell wm dismiss-keyguard >/dev/null 2>&1 || true
for attempt in $(seq 1 12); do
    echo "release hierarchy attempt $attempt/12" | tee -a "$OUT/release-dump.txt"
    adb shell rm -f /sdcard/moreum-release.xml >/dev/null 2>&1 || true
    # Alternate full and compressed trees: some API 36 cold starts only expose
    # their WebView after the first accessibility connection has settled.
    if (( attempt % 2 == 0 )); then
        timeout 20s adb shell uiautomator dump --compressed /sdcard/moreum-release.xml >> "$OUT/release-dump.txt" 2>&1 || true
    else
        timeout 20s adb shell uiautomator dump /sdcard/moreum-release.xml >> "$OUT/release-dump.txt" 2>&1 || true
    fi
    adb exec-out cat /sdcard/moreum-release.xml > "$OUT/release-ui.xml" 2>/dev/null || true
    if grep -q '<hierarchy' "$OUT/release-ui.xml" && grep -q 'app.moreum.note' "$OUT/release-ui.xml" && grep -q '몰라도 괜찮아요' "$OUT/release-ui.xml"; then
        exit 0
    fi
    # Keep window diagnostics, but NEVER accept window focus as a UI pass.
    adb shell dumpsys window > "$OUT/release-window.txt" 2>&1 || true
    if (( attempt == 4 || attempt == 8 )); then
        timeout 20s adb shell am start -W -n app.moreum.note/.MainActivity >> "$OUT/release-dump.txt" 2>&1 || true
    fi
    sleep 2
done
exit 1
