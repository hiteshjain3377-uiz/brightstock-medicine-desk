# Local desktop boundary
- Desktop runs the shared web app (hash routes, cloud sign-in only) and gates Local dashboards behind LocalDesktopGate; non-Local stores are refused so Starter/Pro never run natively.
- Keep arbitrary SQL out of webview commands; the existing Local adapters keep business rules and every committed IndexedDB write is mirrored atomically into local-core via local_mirror, with the file authoritative on unlock.
- Read and write the selected data folder through pharmacy-bound local-core APIs, retaining original files on import/relocation; app configuration only points to the folder and must never become a competing database.
- Windows installers are built by the GitHub workflow, not this sandbox; signed licensing, code signing and printer acceptance remain release gates before customer distribution.
- Gate desktop-only plugin APIs (folder picker, updater, process) behind non-mobile cfg, and detect phones via the native local_platform command; on first phone run the user picks private app storage or the app's own phone-storage folder (both permission-free, per-store subfolder), remembered by the location file so later opens skip setup.
- Sign every Android APK with the fixed MEDICO_ANDROID_KEYSTORE GitHub secret; a changing signature blocks installing updates over the old app and would force an uninstall that deletes phone data.
