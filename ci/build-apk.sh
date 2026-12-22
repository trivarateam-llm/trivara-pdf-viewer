#!/usr/bin/env bash
# Builds the APK. Retries only when a download failed, so real code errors show up straight away.
set -uo pipefail
cd "$(dirname "$0")/../android"
log=$(mktemp)
for attempt in 1 2 3; do
  options=(--init-script ../ci/maven-mirror.init.gradle)
  if [ "$attempt" = 3 ]; then options=(); fi # last try: Maven Central itself
  if bash ./gradlew assembleRelease --no-daemon "${options[@]}" 2>&1 | tee "$log"; then
    cp app/build/outputs/apk/release/app-release.apk ../trivara-pdf-viewer.apk
    exit
  fi
  grep -qE "Could not (GET|HEAD|resolve|download)|timed out|Connection reset" "$log" || exit 1
  if [ "$attempt" -lt 3 ]; then
    echo "Download problem on attempt $attempt. Waiting before trying again."
    sleep $((attempt * 45))
  fi
done
exit 1
