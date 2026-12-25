# CineView 3D extension

This Manifest V3 build packages the existing CineView seat viewer and modeled 3D auditorium locally. It does not require a CineView web server, booking API, database, or hosted viewer. The extension integrations are experimental: verify every selection, availability and price on the booking site, where booking and payment remain. Unknown data is not proof of availability; geometry, viewing scores and accessibility estimates are modeled, not venue surveys.

## Build and install

From the project root, install the locked Node dependencies (`npm ci`) and run `npm run extension:build`. This creates `build/extension/` for **Load unpacked** and `build/CineView-3D-2.1.0.zip` as a store-submission candidate. Node is required to build, not to use the built extension. The build checks the MV3 version and referenced files, includes local fonts, bundled libraries and dependency notices, and packages an explicit file list. It refuses to silently delete unexpected files in its output directory.

See `docs/STANDALONE_EXTENSION_TESTING.md` in the project for the complete Windows restart and synthetic-fixture procedure. The development `extension/` source folder by itself does not include the compiled viewer; load `build/extension/`, not `extension/`.

## Use and limitations

On a supported BookMyShow or HTTPS District seat-layout page, wait for the map and select the extension's **Open 3D viewer** or **View in 3D**. The local viewer communicates with the host page to rescan and synchronize choices. Some sites may block extension frames through their own policies, change their markup, reject synthetic clicks, or expose incomplete data; if so the integration may not work. The host is authoritative. Existing saved network-viewer preferences from earlier versions are ignored.

The popup can open a validated CineView layout snapshot locally. It is not live inventory and the JSON is placed in a URL fragment, which may remain in browser history; do not include personal information. The embedded renderer is offline: trailer lookup and remote video are disabled in the extension and do not affect the separate website. A neutral screen is shown instead.

The BookMyShow MAIN-world canvas/Konva capture bridge shares a trust boundary with page scripts: the host can observe or forge messages, so origin checks do not authenticate extracted seat data. Content scripts run only on declared hosts; localhost/127.0.0.1 permissions exist solely for the optional synthetic test fixtures. No layout is intentionally persisted by the extension; onboarding preference is stored locally. Older versions may have stored a viewer preference or `savedScreens` in extension storage.

## Release status

Do not treat the ZIP as an approved Chrome Web Store release. Installed-Chrome restart, actual booking-site behavior, host CSP compatibility, privacy disclosures, and dependency/license review still require verification. The build includes a notices file; some installed dependencies do not supply license texts and are explicitly flagged there for review. No real payment integration or physical auditorium survey is claimed.
