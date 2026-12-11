# Test fixtures

`district-seatmap.html` is a static page that mimics a District seat layout:
legend rows (`3D GOLD : ₹330`), spacer gaps that create real aisles, asymmetric
left wings, a deterministic booked pattern and a "screen this way" marker below
the grid.

The **served** copy lives at `public/test/district-seatmap.html` so it is
reachable at `http://localhost:3000/test/district-seatmap.html` — content scripts
do not run on `file://`. Edit this file, then copy it over:

```bash
cp test/fixtures/district-seatmap.html public/test/district-seatmap.html
```
