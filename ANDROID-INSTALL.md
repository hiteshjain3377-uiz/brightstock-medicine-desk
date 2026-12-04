# Install MEDIco Local on an Android phone

1. On GitHub, open the repository, go to **Actions → MEDIco Local Android APK → Run workflow**.
2. When the run finishes (about 15–30 minutes), open the run and download the **MEDIco-Local-Android** artifact. It is a ZIP; extract the `.apk` file.
3. Copy the APK to the phone (or open the download link on the phone) and tap it.
4. Android will ask to allow installs from this source (browser or file manager). Allow it once, then tap **Install**.
5. Open **MEDIco Local** from the app drawer and sign in to your MEDIco account.

Build commands for developers:

- `npm run android:init` – create the Android project (first time only, needs Android Studio / SDK / NDK)
- `npm run android:dev` – run on a connected phone or emulator
- `npm run android:apk` – build a debug APK locally
