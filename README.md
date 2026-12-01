# Flow Editor — Full-Stack Interactive SVG Flowchart Builder

A library-free, interactive node-based flowchart editor built with **React, TypeScript, Tailwind CSS, native SVG, and a Node.js + Express TypeScript backend**. Designed to demonstrate custom coordinate geometry, horizontal and vertical cubic Bézier edge routing, mobile touch interactions, full-stack persistence, and deterministic unit + E2E testing without relying on third-party diagramming libraries.

<!-- Replace with your deployed Vercel URL -->
**[Live Demo](https://your-flow-editor.vercel.app)**

![Flow Editor Demo](./docs/demo.gif)

---

## Features

* **Infinite Pan & Cursor-Centred Zoom:** Smooth canvas panning and wheel-zooming anchored to the cursor position using a native non-passive `wheel` listener.
* **4-Port Horizontal & Vertical Wiring:** Every node supports **Left/Top input ports** and **Right/Bottom output ports**, enabling both left-to-right and top-to-bottom flowcharts with live dashed Bézier preview curves.
* **Mobile-First Touch Support:** Supports both **tap-to-connect** (tap an output port, then tap any input port) and **drag-to-connect** with a `24px` snap radius, `r={18}` invisible touch targets, and `touch-action: none` so dragging never triggers browser page scrolling.
* **Full-Stack Persistence (`Saved Flows`):** Name, save, reopen, and delete flowcharts via a **Node.js + Express + TypeScript** REST API, paired with a **New** blank canvas action.
* **Offline Auto-Save & JSON Export/Import:** Automatically persists the active canvas to `localStorage` across page reloads and supports downloading or importing `.json` flowchart backups with runtime schema validation.
* **Inline Node Renaming:** Double-click any node to edit its label directly inside the SVG via `<foreignObject>` (`Enter` to save, `Escape` to cancel).
* **Selection, Deletion & Single-Step Drag Undo/Redo:** Click nodes or edges (using widened invisible SVG hit targets) to select and delete. Full undo/redo history stack where each drag gesture commits as a single history step.
* **Responsive Auto-Fit Viewport:** Automatically computes the graph bounding box on load and on **Reset / Fit View** so all nodes scale and centre cleanly on mobile and desktop screens.

---

## Architecture & Project Structure

All coordinate math, graph validation rules, storage guards, and API clients are decoupled from React components so they remain pure and deterministically testable:

```text
flow-editor/
├── server/                          # Node.js + Express + TypeScript REST API
│   ├── src/
│   │   └── index.ts                 # CRUD endpoints (/api/flows) & JSON persistence
│   ├── package.json
│   └── tsconfig.json
└── src/                             # React 19 + TypeScript + SVG Frontend
    ├── types/graph.ts               # Serialisable Node, Edge, PortSide, Viewport & Selection types
    ├── utils/
    │   ├── geometry.ts              # screenToCanvas(), zoomTowardsPoint(), getBezierPath(), getFitViewport()
    │   ├── graphValidation.ts       # canConnect() self-loop and duplicate-edge guards
    │   ├── storage.ts               # localStorage auto-save, JSON download & runtime type guards
    │   └── api.ts                   # Typed fetch client for the Express backend
    ├── hooks/
    │   └── useHistory.ts            # Generic undo/redo stack with silent 60fps drag updates
    ├── components/
    │   ├── Canvas.tsx               # Pure SVG renderer, dot-grid pattern, 4-port touch/mouse wiring
    │   └── SavedFlowsModal.tsx      # Modal UI to save, open, and delete server-persisted diagrams
    └── tests/
        ├── geometry.test.ts         # Vitest unit tests for coordinate math & Bézier paths
        ├── graphValidation.test.ts  # Vitest unit tests for edge validation rules
        └── editor.spec.ts           # Playwright E2E tests for drag geometry, wiring & undo
```

---

## Backend REST API Endpoints

The Express TypeScript service (`server/src/index.ts`) exposes the following endpoints:

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Health-check status and available endpoints |
| `GET` | `/api/flows` | List metadata summaries (`id`, `name`, `updatedAt`, node/edge counts) for all saved flowcharts |
| `GET` | `/api/flows/:id` | Retrieve full `nodes` and `edges` payload for a saved flowchart |
| `POST` | `/api/flows` | Create a new saved flowchart or update an existing one by `id` |
| `DELETE` | `/api/flows/:id` | Permanently delete a saved flowchart by `id` |

---

## Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| Undo | `Ctrl + Z` / `Cmd + Z` |
| Redo | `Ctrl + Shift + Z` or `Ctrl + Y` |
| Delete selected node / edge | `Delete` or `Backspace` |
| Save / cancel inline rename | `Enter` / `Escape` |

---

## Local Setup (Frontend + Backend)

### 1. Clone and install dependencies
```bash
git clone [https://github.com/vishnupvstar1-create/flow-editor.git](https://github.com/vishnupvstar1-create/flow-editor.git)
cd flow-editor
npm install
npm --prefix server install
```

### 2. Run both servers in separate terminals
* **Terminal 1 — Start the TypeScript API (`http://localhost:4000`):**
  ```bash
  npm --prefix server run dev
  ```
* **Terminal 2 — Start the Vite Frontend (`http://localhost:5173`):**
  ```bash
  npm run dev
  ```

---

## Deployment

* **Backend (Render Web Service):**
  * **Root Directory:** `server`
  * **Branch:** `master`
  * **Build Command:** `npm install && npm run build`
  * **Start Command:** `npm start`
* **Frontend (Vercel):**
  * Set environment variable `VITE_API_URL` to your deployed Render service URL (e.g., `https://flow-editor-api.onrender.com`) and redeploy.

---

## Objective Verification & Tests

This project includes unit tests (Vitest) and browser E2E tests (Playwright) to verify geometry, validation, and DOM/SVG state deterministically.

### 1. Run Unit Tests (Vitest)
```bash
npm test
```
Verifies:
* `screenToCanvas` accuracy across non-zero SVG offsets, pan, and zoom levels.
* `zoomTowardsPoint` world-point invariance under the cursor and min/max zoom clamping.
* `getBezierPath` exact SVG `d` strings for standard, close, and reverse-positioned nodes.
* `canConnect` blocking self-loops and duplicate edges while permitting reverse-direction edges.

### 2. Run E2E Tests (Playwright)
```bash
npx playwright install chromium
npm run test:e2e
```
Verifies in headless Chromium:
* Dragging `node-1` by `(+100px, +50px)` updates `edge-1`'s SVG `d` attribute to the exact expected cubic Bézier coordinates.
* Dragging a node's output port onto its own input port renders the dashed preview line, then rejects the self-loop on release.
* Selecting a node and pressing `Delete` removes both the node and its attached edge, and pressing `Ctrl+Z` restores both.

---

## Tech Stack

* **Frontend:** React 19, TypeScript (strict + `verbatimModuleSyntax`), Tailwind CSS v4, Lucide React, Native SVG
* **Backend:** Node.js, Express, TypeScript
* **Build & Testing:** Vite, Vitest, Playwright