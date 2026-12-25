# Standalone playback and layout checks

## Test environment

Headless Chromium 158.0.8127.0, ANGLE/SwiftShader, no hardware GPU. The packaged viewer was served from a static-only test server, not Next.js. Its extension-page CSP was applied as an HTTP response header; this approximates but does not exercise an installed extension origin. An attempt to load the unpacked extension in this headless Chromium exposed no extension service worker. Installed Google Chrome, real provider data, and hardware rendering were not verified.

## Trailer failure

The previous test generated a WebM via MediaRecorder while the software-rendered scene was active, then asserted only that it was nonempty. The failing file had 110 bytes and an EBML/WebM header, but no playable video frames; Chromium reported `DEMUXER_ERROR_COULD_NOT_OPEN`. Recording the same way independently of the loaded viewer yielded a 1,306-byte VP8/WebM with 12 frames, and Chromium played it; FFmpeg decoded it successfully. This isolates the observed failure to the timing-dependent test clip, not evidence of a CSP, object-URL, or codec defect. It does not establish why the recorder produced no frames under load.

The replacement test-only synthetic pattern is `test/fixtures/media/synthetic-vp8.webm` (VP8, WebM, 96×54, 10 fps, 2 seconds, no audio). FFmpeg decoded it and headless Chromium independently played it. The packaged viewer test verifies a progressing video currentTime, invalid WebM fallback, unavailable state, and no external requests. The viewer permits only user-selected blob video in standalone mode; it makes no claim to have found a provider trailer. Browser autoplay, codec support and CSP on a real extension origin remain to be tested in installed Chrome.

## Layouts

- [Matched 112-seat before](standalone-auditorium-before.png) and [after](standalone-auditorium-after-matched.png): no audience; modeled layout. The corrected mesh has a vertical span above the pan and matches the optical headrest top in geometry tests. At this aerial angle foreshortening still makes the closest chairs look tilted; these images do not prove photorealism or physical dimensions.
- [32-seat aerial before camera fix](standalone-small-aerial.png) and [after](standalone-small-aerial-fixed.png): the six-metre minimum camera radius placed the camera behind the rear wall of the short hall. The lower minimum keeps the tested camera positions inside the back wall. Some screen and near seats are cropped in the small hall.
- [192-seat aerial](standalone-large-verified.png): center aisle, cross aisle, stepped rows and dim lighting visible. These are modeled features, not a physical survey. Narrow step lights are subtle and not individually distinguishable in every image.
- Default embed audience is hidden. The optional [32-seat audience capture](standalone-small-audience.png) shows a head and torso from seat view, but does not establish that all figures fit all seat types, nor that they never obstruct sightlines. No claim of confirmed occupancy or full collision verification is made.

Synthetic 32-seat and 192-seat layouts each allowed an available seat to be selected and returned a Finder explanation after Best Overall was clicked. The packaged viewer smoke also checks WebGL, seat selection, recommendation, playback, and a synthetic parent bridge. The 32- and 192-seat interaction checks were browser scripts, not installed-extension integration tests. An earlier capture named `standalone-large-default.png` actually showed the preceding small layout because changing only the URL hash did not reload the app; do not use it as large-layout evidence.
