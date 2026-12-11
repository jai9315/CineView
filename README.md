# CineView 3D — Milestone 1 Prototype

Turn a 2D cinema seating map into a real-time 3D auditorium: sit in any seat,
look around, watch a trailer on the screen, and compare seat quality before
booking.

> Scope: Milestone 1. No auth, payments, multi-city, or database yet. A single
> hardcoded theatre ("Screen 1 — IMAX / Dolby") is driven entirely by
> `src/config/theatreConfig.ts`.

## Stack
- Next.js (App Router) + TypeScript + Tailwind CSS
- Three.js + React Three Fiber (`@react-three/fiber`, `@react-three/drei`)
- Zustand for shared 2D ⇄ 3D state

## Run it locally
```bash
npm install
npm run dev
# open http://localhost:3000
```
Other scripts: `npm run build`, `npm run start`, `npm run typecheck`.

## Custom trailer
Drop an MP4 named `trailer.mp4` into the `public/` folder:

```
public/trailer.mp4
```

It is mapped onto the screen mesh via `THREE.VideoTexture`. If the file is
absent or blocked, the screen falls back to an animated canvas so the app
always works offline. Use the HUD Play/Pause + Mute controls.

## What's implemented
- **Parametric config** (`src/config/theatreConfig.ts`) — dimensions, screen,
  rows A–L, seat categories (Normal / Executive / Premium / Recliner), aisle
  gaps, rake, and seeded ~30% booked statuses. Drives BOTH 2D and 3D.
- **2D seat map** (`src/components/SeatMap2D.tsx`) — dark cinema UI, curved
  screen, color-coded seats, best-seat gold ring, click-to-inspect + "Experience
  in 3D".
- **3D auditorium** (`src/components/CinemaScene3D` group — `SceneCanvas`,
  `CinemaEnvironment`, `Seats3D`) — procedural tiered floor, side walls, step
  lighting, screen glow, `InstancedMesh` seats + booked human silhouettes (60
  FPS), and raycast seat picking.
- **Camera rig** (`src/components/CameraRig.tsx`) — smooth `lerp` between
  Aerial, Side-profile, and First-Person (eye-level, drag to look around,
  clamped angles), with gliding seat-to-seat transitions.
- **Live trailer** (`src/components/Screen3D.tsx`) — `VideoTexture` + animated
  canvas fallback + screen glow; HUD play/pause/mute.
- **Geometry seat score** (`src/utils/seatScoring.ts`) — 0–100 from horizontal
  FOV (SMPTE/THX 36–45°), vertical neck-tilt, center alignment, and
  front-seat obstruction check, with a live HUD breakdown + "Recommend Best
  Available Seat".

## Project layout
```
src/
  app/                     layout.tsx, page.tsx, globals.css
  config/theatreConfig.ts  parametric auditorium + seat layout generator
  types/index.ts           Seat, SeatScore, CameraMode
  store/useTheatreStore.ts Zustand shared state
  utils/seatScoring.ts     geometry-based quality score
  components/
    CineViewApp.tsx        composition (2D panel + 3D + HUD)
    SeatMap2D.tsx          2D seat map
    SceneCanvas.tsx        R3F <Canvas> (client-only)
    CinemaEnvironment.tsx  floor/risers, walls, lighting, step lights
    Screen3D.tsx           trailer + glow
    Seats3D.tsx            instanced seats + silhouettes + picking
    CameraRig.tsx          camera modes & transitions
    HUD.tsx                overlay: modes, trailer, score card
```
