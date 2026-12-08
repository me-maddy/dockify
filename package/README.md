# dockify

A customizable, constraint-aware drag-and-drop docking, split-pane, and tabbed workspace layout library for **React** and **Next.js**.

## Features

- **Unified Recursive Tree Model (`ModelNode`)**: Compose top-level columns, inline `row` / `column` splits, and tabbed containers cleanly.
- **Drag & Drop Docking**: Reorder tabs, dock containers or panels as tabs, split top/bottom vertically, split left/right horizontally, or drop onto `CANVAS_START` / `CANVAS_END` edge rails.
- **50/50 Split & Size Constraints**: Enforces `minWidth`, `maxWidth`, `minHeight`, and `maxHeight` during drops and interactive container border/corner resizing (with optional canvas edge auto-scroll).
- **Multi-Tab Overflow**: Untruncated tabs with `<` / `>` scroll arrows, horizontal wheel scrolling, and a pinned searchable overflow dropdown menu.
- **Custom Tab Strip Slots**: Render pinned controls via `renderAfterTabs` and `renderBeforeActions` with exposed `addPanel` and `addPanelToContainer` APIs.
- **Next.js App Router & React 18/19 Ready**: Pre-built ESM + CJS bundles with `"use client"` directives, TypeScript declarations, and scoped `dockify/styles.css`.

## Installation

```bash
npm install dockify @dnd-kit/core
```

> Peer dependencies: `react` (`^18 || ^19`) and `react-dom` (`^18 || ^19`).

## Quick Start (React & Next.js)

Import the stylesheet once in your app entry (e.g. `app/layout.tsx` or `app/globals.css` in Next.js, or `main.tsx` in Vite/React):

```tsx
import "dockify/styles.css";
```

Then render `<DockProvider>` and `<DockCanvas />` inside a client component:

```tsx
"use client";

import { useState } from "react";
import {
  DockCanvas,
  DockDirection,
  DockingTheme,
  DockNodeType,
  DockProvider,
  type Model,
} from "dockify";
import "dockify/styles.css";

const initialModel: Model = {
  columns: [
    {
      id: "col-1",
      type: DockNodeType.GROUP,
      direction: DockDirection.COLUMN,
      width: 520,
      minWidth: 280,
      children: [
        {
          id: "ct-1",
          type: DockNodeType.CONTAINER,
          width: 520,
          minWidth: 280,
          sizePercentage: 100,
          activePanelId: "panel-1",
          panels: [
            {
              id: "panel-1",
              title: "Overview",
              component: "overview",
              width: 520,
              minWidth: 280,
              minHeight: 160,
              closable: true,
            },
          ],
        },
      ],
    },
  ],
};

export function Workspace() {
  const [model, setModel] = useState<Model>(initialModel);

  return (
    <div style={{ width: "100%", height: "100vh" }}>
      <DockProvider
        initialModel={model}
        onModelChange={setModel}
        factory={(component, panel) => <div>{panel.title} ({component})</div>}
        config={{
          theme: DockingTheme.LIGHT,
          tabs: {
            showScrollButtons: true,
            showOverflowMenu: true,
            renderAfterTabs: (_containerId, { addPanel }) => (
              <button
                type="button"
                onClick={() =>
                  addPanel({
                    id: `panel-${Date.now()}`,
                    title: "New Tab",
                    component: "overview",
                    minWidth: 280,
                    minHeight: 160,
                  })
                }
              >
                +
              </button>
            ),
          },
        }}
      >
        <DockCanvas />
      </DockProvider>
    </div>
  );
}
```

## Configuration Highlights (`config`)

- `theme`: `DockingTheme.LIGHT` | `DockingTheme.DARK`
- `zones`: `enableDropCenter`, `enableDropVertical`, `enableDropHorizontal`, `enableCanvasStart`, `enableCanvasEnd`, `dockZoneThreshold`
- `resize`: `enableResize`, `liveResize`, `showResizeDimensions`, `enableAutoScroll`, `edgeHitSize`, `cornerHitSize`, `autoScrollEdgeThreshold`, `autoScrollSpeed`
- `tabs`: `showScrollButtons`, `showOverflowMenu`, `scrollStepPx`, `renderAfterTabs`, `renderBeforeActions`
- `behavior`: `keepEmptyContainerOnDragOut`, `removeEmptyContainerOnClose`
- `constraints`: `defaultPanelMinWidth`, `defaultPanelMinHeight`, `defaultContainerMinWidth`, `defaultContainerMinHeight`, `defaultColumnMinWidth`, `defaultPanelWidth`
- `labels`: customizable drop-zone and alert strings

## Hooks & Utilities

- `useDocking()` exposes `addPanelToContainer(containerId, panel, options?)`, `handleOnAddPanelToContainer`, `handleOnSelectPanel`, `handleOnClosePanel`, `handleOnCloseContainer`, `toggleMaximizedContainer`, and `config`.
- Pure model/geometry utilities exported directly: `addPanelToModel`, `dockPanelInModel`, `dockContainerInModel`, `removePanelFromModel`, `removeContainerFromModel`, `selectPanelInModel`, `findContainer`, `findPanel`, `normalizeColumnGeometry`, `applyContainerBorderResize`, `validateDropTarget`.
