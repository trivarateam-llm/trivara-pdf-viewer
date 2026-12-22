# Trivara PDF Viewer

An offline, ad-free PDF viewer for Android. The app has no internet permission, so it can't load ads or upload files.

**[Download the latest APK](https://github.com/vigneshkumars1916/trivara-pdf-viewer/releases/latest/download/trivara-pdf-viewer.apk)**

## Install

Open the downloaded APK on your phone. Android will ask you to allow installs from your browser or file manager the first time. Needs Android 7 or newer, with Android System WebView kept up to date.

## Develop

    npm install
    npm run dev      # try it in a browser
    npm run sync     # copy the built app into android/

Every push to `main` builds an APK, tests it on an emulator and publishes it under Releases.

Built with React, PDF.js and Capacitor 9. PDF storage lives in `PdfFilesPlugin.java`; the reading screen is `src/Viewer.tsx`.
