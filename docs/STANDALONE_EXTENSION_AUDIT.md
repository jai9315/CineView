# Standalone extension dependency audit (work in progress)

This is the pre-migration audit and describes the extension at the time of the audit. The implementation has since changed; see `STANDALONE_EXTENSION_TESTING.md` for its current status. No Chrome Web Store or installed-Chrome standalone acceptance is claimed.

## Current runtime

- `extension/manifest.json` registers the BookMyShow MAIN-world hooks, content scripts and styles for supported BookMyShow and District pages, as well as HTTP loopback fixtures. It declares storage, active-tab and scripting permissions. It does not currently declare the resources needed to embed an extension-owned viewer.
- `background.js` initializes a localhost viewer preference, injects the BookMyShow hooks on request and relays the popup open command to the active tab.
- `popup.html`, `popup.css` and `popup.js` show onboarding, classify the active route, save a configurable viewer URL and open snapshot JSON in that viewer's URL fragment. Both live and snapshot preview therefore depend on the configured Next.js viewer.
- `routes.js` limits supported booking routes; `metadata.js`, `seatParser.js`, `bmsMapperEngine.js`, `bmsParser.js`, `bmsCanvasHook.js` and `bmsMapperHook.js` extract or interpret the page and bridge into its MAIN world. `content.js`, `content.css` and `styles.css` own the floating button, extraction/rescan lifecycle, modal overlay, iframe and selection synchronization. `layoutCache.js` exists in the package but is not a manifest content script. These are integration code, not an independent viewer.
- `content.js` loads the saved viewer URL, defaulting to `http://localhost:3000/embed`, and posts seat-map data to its iframe. The exact frame and origin are checked. A remote viewer consequently receives the captured layout. The page-world capture bridge is forgeable by page scripts; origin checking does not make extracted data authentic.
- `src/app/embed/page.tsx` obtains an origin allowlist from server configuration; `src/components/embed/EmbedApp.tsx` validates payloads, adapts layouts, handles readiness/rescan/selection messages, and renders the shared UI and scene. A local snapshot is also processed by this component. When opened top-level without a snapshot, its labelled sample fallback is synthetic.
- The viewer's `useBookingStore` contains an automatic `/api/trailer` fetch, and `Screen3D.tsx` attempts a local trailer then a public video and supports a YouTube iframe. These need an explicit offline/MV3-compliant product decision and implementation; a local extension viewer must not silently fetch a CineView API or execute remote scripts. Viewer layout and scoring must remain based on the existing engine, with unknown data labeled accordingly.
- Viewer styles use `src/app/globals.css`, Tailwind utilities and local IBM Plex WOFF2 fonts under `public/fonts/`. `next/dynamic` supplies the client-only scene boundary. A production extension build must provide equivalent local assets and resolve this boundary without requiring a Next.js runtime.

## Static dependency experiment

A temporary browser-target esbuild experiment bundled the real `EmbedApp` with a temporary `next/dynamic` compatibility shim. The graph had 738 inputs, no Next.js package imports after that substitution, and an approximately 4 MB unminified temporary JavaScript output. This only establishes that bundling is plausible: it did not create an installable extension, test CSP, test parent messaging, remove network activity, or validate behavior.

The application source files included transitively in that experiment were:

- `src/components/CameraRig.tsx`
- `src/components/CinemaEnvironment.tsx`
- `src/components/HUD.tsx`
- `src/components/ImportModelPanel.tsx`
- `src/components/ImportedModel.tsx`
- `src/components/Intelligence3D.tsx`
- `src/components/Proscenium.tsx`
- `src/components/SceneCanvas.tsx`
- `src/components/Screen3D.tsx`
- `src/components/Seats3D.tsx`
- `src/components/SpecEnvironment.tsx`
- `src/components/booking/SeatMatrix.tsx`
- `src/components/embed/EmbedApp.tsx`
- `src/components/ui/icons.tsx`
- `src/components/ui/skeletons.tsx`
- `src/components/viewer/ExperienceIntelligence.tsx`
- `src/components/viewer/ViewerShell.tsx`
- `src/components/viewer/ViewingControls.tsx`
- `src/components/viewer/surfaceMaps.ts`
- `src/config/theatreConfig.ts`
- `src/config/theatreGeometry.ts`
- `src/config/trailerRegistry.ts`
- `src/data/vijayawadaData.ts`
- `src/embed/bridge.ts`
- `src/embed/embedScreening.ts`
- `src/embed/payloadToGrid.ts`
- `src/embed/security.ts`
- `src/engine/accessibility/routes.ts`
- `src/engine/acoustics/estimator.ts`
- `src/engine/auditorium/flagship.json`
- `src/engine/auditorium/generator.ts`
- `src/engine/auditorium/geometry.ts`
- `src/engine/auditorium/geometryValidation.ts`
- `src/engine/auditorium/map.ts`
- `src/engine/auditorium/modeledWalkways.ts`
- `src/engine/auditorium/presets.ts`
- `src/engine/auditorium/renderGeometry.ts`
- `src/engine/auditorium/schema.ts`
- `src/engine/auditorium/screenStage.ts`
- `src/engine/auditorium/validator.ts`
- `src/engine/grouping/optimizer.ts`
- `src/engine/importers/geometry.ts`
- `src/engine/importers/loader.ts`
- `src/engine/intelligence/viewModels.ts`
- `src/engine/occupancy/simulator.ts`
- `src/engine/viewing/chairGeometry.ts`
- `src/engine/viewing/context.ts`
- `src/engine/viewing/optics.ts`
- `src/engine/viewing/recommender.ts`
- `src/hooks/useGraphicsMode.ts`
- `src/lib/authEpoch.ts`
- `src/lib/reconciliationTrace.ts`
- `src/lib/seatApi.ts`
- `src/store/useAuthStore.ts`
- `src/store/useBookingStore.ts`
- `src/utils/gridScene.ts`
- `src/utils/proceduralGeometry.ts`
- `src/utils/seatLook.ts`
- `src/utils/seatScoring.ts`
- `src/utils/trailerResolver.ts`
- `src/utils/youtubeScreen.ts`

Third-party modules included React, React DOM, Three.js, React Three Fiber, Drei, Zustand and their transitive dependencies; the metadata graph also includes existing catalogue, authentication and API helper modules pulled in by the shared store. Inclusion in a JavaScript bundle does not itself establish which runtime branches execute. No project file was replaced by the experiment.

## Required implementation and verification

1. Build an extension-owned HTML/CSS/JS viewer from the existing shared components and engine, using locally packaged fonts and libraries and a stable, explicit build dependency. Avoid emitting remote executable code and dynamic evaluation forbidden by MV3.
2. Replace the configurable network iframe and snapshot target with an extension-owned resource. Add narrowly scoped web-accessible-resource rules. Design and test origin/source validation and the host-page trust boundary; do not rely on a user-supplied origin alone as authentication. Preserve the current scan, acknowledgment, rescan and selection semantics.
3. Eliminate or explicitly replace the `/api/trailer`, sample-video and external iframe behavior for the extension build without changing the separate website's behavior. Do not silently fabricate video, prices, seats or availability.
4. Preserve supported/unsupported route behavior, onboarding and snapshots; update extension tests and installation instructions. Ensure a fresh install or upgrade cannot fall back to a previously stored network viewer preference.
5. Test a real installed extension with the CineView servers stopped, including after a full browser restart, synthetic extraction and selection, supported/unsupported pages, network requests, packaged resources and MV3 CSP. Test both booking integrations; fixtures cannot prove live-site compatibility.
6. Build and inspect a reproducible minimal package. Validate its manifest, dependency licenses and privacy/store disclosures before describing it as store-ready.

## Current environment limitation

No Google Chrome binary or graphical display was found in this sandbox. A temporary Chromium binary is present, but it is not evidence of a real Google Chrome installed-extension journey; earlier headless extension discovery was unsuccessful. A standalone acceptance run therefore remains blocked until an appropriate Chrome environment is available. Existing CineView server processes have not been stopped because the extension has not yet been migrated and there is not yet a standalone build to test.
