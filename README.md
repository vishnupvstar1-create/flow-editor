# Flow Editor — Interactive SVG Node-Based Flowchart

A library-free, interactive node-based flowchart editor built with **React, TypeScript, Tailwind CSS, and native SVG**. Designed to demonstrate custom coordinate geometry, horizontal and vertical cubic Bézier edge routing, history management, mobile responsiveness, and deterministic unit + E2E verification without relying on third-party diagramming libraries.

<!-- Replace with your deployed Vercel URL and a 20-second demo GIF -->
**[Live Demo](https://flow-editor-ten.vercel.app/)**

![Flow Editor Demo](./docs/demo.gif)

---

## Features

* **Infinite Pan & Cursor-Centred Zoom:** Smooth canvas panning and wheel-zooming anchored to the cursor position using a native non-passive `wheel` listener.
* **Draggable Nodes:** Pointer-captured node dragging (`setPointerCapture`) with `touch-action: none` for smooth desktop and mobile touch interactions.
* **Horizontal & Vertical Port Wiring:** Every node supports **Left/Top input ports** and **Right/Bottom output ports**, allowing both left-to-right and top-to-bottom flowcharts with live dashed Bézier preview curves.
* **Graph Validation:** Pure validation rules that prevent self-loops and duplicate edges between the same source and target.
* **Inline Node Renaming:** Double-click any node to edit its label directly inside the SVG via `<foreignObject>` (`Enter` to save, `Escape` to cancel).
* **Selection, Deletion & Undo/Redo:** Click nodes or edges (using widened invisible SVG hit targets) to select and delete. Full undo/redo history stack where each drag gesture commits as a single history step.
* **Responsive Auto-Fit Viewport:** Automatically scales and centres the graph to fit smaller screens (`< 640px`) on load, paired with a wrapping mobile toolbar and a **Reset / Fit View** control.

---

## Architecture & Technical Highlights

All coordinate math and graph rules are decoupled from React components so they remain pure, readable, and deterministically testable:

```text
src/
├── types/graph.ts               # Serialisable Node, Edge, PortSide, Viewport, and Selection types
├── utils/
│   ├── geometry.ts              # screenToCanvas(), zoomTowardsPoint(), getPortPosition(), getBezierPath(), getFitViewport()
│   └── graphValidation.ts       # canConnect() self-loop and duplicate-edge guards
├── hooks/
│   └── useHistory.ts            # Generic undo/redo stack with silent drag updates
├── components/
│   └── Canvas.tsx               # Pure SVG renderer, dot-grid pattern, 4-port wiring, pointer state machine
└── tests/
    ├── geometry.test.ts         # Vitest unit tests for coordinate math & Bézier paths
    ├── graphValidation.test.ts  # Vitest unit tests for edge validation rules
    └── editor.spec.ts           # Playwright E2E tests for drag geometry, wiring & undo