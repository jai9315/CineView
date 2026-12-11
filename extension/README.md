# CineView 3D — Chrome Extension (Manifest V3)

Adds a **View in 3D** button to live seat-layout pages (District, and anything
with a scrapeable seat map) and opens *that exact auditorium* in a real-time 3D
viewer.

```
┌──────────────────────────────┐        ┌───────────────────────────┐
│ district.in seat layout      │        │ /embed  (Next.js route)   │
│                              │        │                           │
│  [seat][seat][seat] ...      │ scrape │   AuditoriumGrid          │
│         View in 3D  ─────────┼───────▶│   buildGridLayout()       │
│                              │  post  │   R3F 3D hall             │
│  real seat buttons ◀─────────┼────────│   selection mirror         │
└──────────────────────────────┘        └───────────────────────────┘
```

## Install (unpacked)

1. Start the viewer:

   ```bash
   npm run dev          # http://localhost:3000
   ```

2. Open `chrome://extensions`, enable **Developer mode**.
3. **Load unpacked** → select this `extension/` directory.
4. Visit a seat-layout page. A red **View in 3D** button appears bottom-right;
   the toolbar popup can also open it.

Set the viewer origin in the popup (defaults to `http://localhost:3000/embed`).
For a deployed viewer, use e.g. `https://cineview.vercel.app/embed` and add that
origin to `host_permissions` + `web_accessible_resources` in `manifest.json`.

## How a live map reaches the 3D engine

`seatParser.js` reads the page in three layers, each falling back to the next:

| Layer | Signal | Why |
| ----- | ------ | --- |
| 1 | Seat **ids / aria labels** (`"H-12"`, `"Row H Seat 12"`) | Most reliable: gives the real printed row label and number |
| 2 | **`colIndex` from on-screen X** | Reconstructs aisles and asymmetric cut-outs as *missing* grid columns |
| 3 | **Row containers** (or `getBoundingClientRect` bucketing) | Works even when the markup is one flat list |

Tier names and prices come from `data-price` / `data-tier` attributes, a legend
row printed above each block (`3D GOLD ₹330`), or the nearest preceding sibling
that names a class — in that order.

Every seat element is stamped with `data-cineview-seat="cv-…"` so a click in 3D
can find and click the **real** DOM node afterwards.

## Message contract

The viewer (`src/embed/bridge.ts`) and the content script share one contract:

```ts
// host page  →  /embed
{ type: "CINEVIEW_LOAD_LAYOUT", payload: { …see below } }

// /embed  →  host page
{ type: "CINEVIEW_SEATS_CHANGED",
  payload: { selected: [{seatId, domKey}], deselected: [{seatId, domKey}] } }

// /embed  →  host page  (handshake; repeated on request)
{ type: "CINEVIEW_EMBED_READY" }
```

Because the content script may attach *after* the iframe loads, `/embed`
announces readiness three times (0 ms / 400 ms / 1200 ms) and also answers a
`CINEVIEW_PING`. The content script stores the layout until the handshake
completes, so the map is never dropped.

### Payload

```ts
{
  type: "CINEVIEW_LOAD_LAYOUT",
  payload: {
    movieTitle: string,
    theatreInfo: string,            // "17 Dec, 08:10 AM at Capital Cinemas Trendset Mall, Vijayawada"
    screenPosition: "bottom" | "top",
    tiers: Array<{ name: string; price: number; rowLabels: string[] }>,
    rows: Array<{
      rowLabel: string,
      rowIndex: number,             // physical order, 0 = closest to the screen
      hasCrossAisleBefore: boolean,
      tierName: string,
      price: number,
      seats: Array<{
        id: string,                 // "F-10"
        label: string,              // "10"
        colIndex: number,           // 0-based; gaps ARE the aisles
        status: "available" | "booked" | "selected",
        domKey: string              // maps back to the page's real DOM node
      }>
    }>
  }
}
```

Two details the converter handles so the 3D hall matches the page:

- **`colIndex` gaps are preserved.** `gridCols` is the maximum column seen, not
  `seats.length`, so a 3-seat wing + a 2-column aisle + a 14-seat block stays
  exactly that in 3D.
- **`rowIndex` is physical, front→back**, while `AuditoriumGrid` is authored
  back→front the way a booking page prints. The converter reverses on the way in
  and declares `rowOrder: "backToFront"`.

`hasCrossAisleBefore` means the walkway is **in front of** that row (closer to
the screen), so it is emitted between it and the row below it.

## Testing without a real District account

No headless browser is available in this environment, so the repo ships a static
page that mimics a District seat layout — legend rows, spacer gaps, asymmetric
wings, a booked pattern and a "screen this way" marker:

```
public/test/district-seatmap.html     # served at http://localhost:3000/test/district-seatmap.html
test/fixtures/district-seatmap.html   # the source copy
```

Start the app, load the extension, open
`http://localhost:3000/test/district-seatmap.html` and press **View in 3D**.
(It must be served over **http** — content scripts do not run on `file://`.)

Clicking a seat on that page toggles it red; clicking a seat in the 3D hall
clicks the matching button back on the page, which is the round-trip the
`domKey` mapping exists for.

## Files

| File | Role |
| ---- | ---- |
| `manifest.json` | MV3 declaration: permissions, content script, popup, icons |
| `seatParser.js` | Scrapes rows/seats/tiers → the payload above |
| `content.js` | Injects the CTA, hosts the overlay iframe, mirrors selection |
| `content.css` | Scoped, high-specificity styling for the CTA + overlay |
| `background.js` | Stateless service worker; routes popup → content script |
| `popup.html/js` | Viewer URL + auto-open setting, manual launch |
| `icons/` | Generated 16/48/128 px badge icons |

## Privacy

The extension reads only the page it is running on, sends the seat map to the
viewer URL you configure, and stores two settings in `chrome.storage.sync`.
No analytics, no third-party requests, no credentials.
