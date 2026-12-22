#!/usr/bin/env bash
# Installs the APK, opens a 300-page PDF the way another app would, and checks it is shown.
set -euo pipefail
app=com.trivara.pdfviewer
mkdir -p test/out

screen_has() { # waits up to 60s for text on screen
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
    if adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q "$1"; then echo "OK: found '$1'"; return; fi
    sleep 3
  done
  echo "FAILED: '$1' not on screen"
  adb shell cat /sdcard/ui.xml || true
  adb logcat -d | grep -iE "capacitor|chromium|AndroidRuntime|$app" | tail -80 || true
  adb exec-out screencap -p > test/out/failure.png
  exit 1
}

adb install trivara-pdf-viewer.apk
if adb shell dumpsys package $app | grep -q android.permission.INTERNET; then echo "FAILED: app has internet permission"; exit 1; fi

adb shell am start -n $app/.MainActivity
screen_has "Open your first PDF"
adb exec-out screencap -p > test/out/home.png

adb push test/sample.pdf /sdcard/Download/sample.pdf
adb shell content call --uri content://media --method scan_file --arg /sdcard/Download/sample.pdf
sleep 3
id=$(adb shell "content query --uri content://media/external/file --projection _id --where \"_display_name='sample.pdf'\"" | grep -o '_id=[0-9]*' | head -1 | cut -d= -f2)
view() { adb shell am start -a android.intent.action.VIEW -t application/pdf -d "content://media/external/file/$id" --grant-read-uri-permission -n $app/.MainActivity; }

view # app already running
screen_has "Page 1 of 300"
screen_has "quick brown fox"
adb exec-out screencap -p > test/out/viewer.png

adb shell input keyevent BACK
screen_has "sample.pdf"
adb exec-out screencap -p > test/out/recents.png

adb shell am force-stop $app
view # app not running
screen_has "Page 1 of 300"
