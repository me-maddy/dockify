"use client";

import { useCallback, useRef, useState } from "react";
import {
  DockCanvas,
  DockDirection,
  DockingTheme,
  DockNodeType,
  DockProvider,
  DockWidgetTemplate,
  Model,
  TabStripSlotContext,
} from "react-dockify";
import "react-dockify/styles.css";

const starterModel: Model = {
  columns: [
    {
      id: "column-left",
      type: DockNodeType.GROUP,
      direction: DockDirection.COLUMN,
      width: 580,
      minWidth: 380,
      children: [
        {
          id: "container-workspace",
          type: DockNodeType.CONTAINER,
          width: 580,
          minWidth: 380,
          sizePercentage: 100,
          activePanelId: "panel-ladder",
          panels: [
            {
              id: "panel-ladder",
              title: "DOM Ladder (380–720 × 240–520)",
              component: "ladder",
              width: 580,
              minWidth: 380,
              maxWidth: 720,
              minHeight: 240,
              maxHeight: 520,
              closable: true,
            },
            {
              id: "panel-activity",
              title: "Activity (min 240×160)",
              component: "activity",
              width: 580,
              minWidth: 240,
              minHeight: 160,
              closable: true,
            },
          ],
        },
      ],
    },
    {
      id: "column-details",
      type: DockNodeType.GROUP,
      direction: DockDirection.COLUMN,
      width: 520,
      minWidth: 240,
      children: [
        {
          id: "container-details",
          type: DockNodeType.CONTAINER,
          width: 520,
          minWidth: 240,
          sizePercentage: 50,
          activePanelId: "panel-details",
          panels: [
            {
              id: "panel-details",
              title: "Details (min 240×160)",
              component: "details",
              width: 520,
              minWidth: 240,
              minHeight: 160,
              maxHeight: 460,
              closable: true,
            },
          ],
        },
        {
          id: "container-positions",
          type: DockNodeType.CONTAINER,
          width: 520,
          minWidth: 240,
          sizePercentage: 50,
          activePanelId: "panel-positions",
          panels: [
            {
              id: "panel-positions",
              title: "Positions (min 240×160)",
              component: "positions",
              width: 520,
              minWidth: 240,
              minHeight: 160,
              closable: true,
            },
          ],
        },
      ],
    },
  ],
};

const availableWidgets: DockWidgetTemplate[] = [
  {
    id: "widget-ladder",
    title: "DOM Ladder",
    component: "ladder",
    description: "Order ladder & depth",
    width: 480,
    minWidth: 380,
    minHeight: 260,
  },
  {
    id: "widget-activity",
    title: "Activity Feed",
    component: "activity",
    description: "Recent fills & events",
    width: 360,
    minWidth: 240,
    minHeight: 160,
  },
  {
    id: "widget-details",
    title: "Contract Inspector",
    component: "details",
    description: "Greeks & contract specs",
    width: 340,
    minWidth: 240,
    minHeight: 160,
  },
];

function DemoPanel({ kind }: { kind: string }) {
  const content = {
    ladder: {
      eyebrow: "EXECUTION · MIN 380×260",
      title: "DOM Ladder",
      copy: "Try dragging this tab onto Left/Right of the 520px right column to see the 50/50 constraint alert, or drag Activity onto Details Left/Right to create an inline row split.",
    },
    activity: {
      eyebrow: "RECENT ACTIVITY · MIN 240×160",
      title: "Everything in one place",
      copy: "Drag onto the Left/Right of Details (520px wide) to split ONLY Details into a side-by-side row while Positions stays stacked below.",
    },
    details: {
      eyebrow: "INSPECTOR · MIN 240×160",
      title: "Drop zones respond to position",
      copy: "Top/Bottom splits vertically. Left/Right creates an inline row split inside the column. Drag to the canvas start/end rails for a new column.",
    },
    positions: {
      eyebrow: "PORTFOLIO · MIN 240×160",
      title: "Live Positions",
      copy: "Drag this sole tab out to see the empty container state with the 'Add a widget' card picker.",
    },
  }[kind] ?? {
    eyebrow: "WIDGET",
    title: kind,
    copy: "This panel was rendered by the demo factory.",
  };

  return (
    <div className="demo-panel">
      <span>{content.eyebrow}</span>
      <h2>{content.title}</h2>
      <p>{content.copy}</p>
    </div>
  );
}

export default function Home() {
  const [model, setModel] = useState<Model>(starterModel);
  const [theme, setTheme] = useState<DockingTheme>(DockingTheme.LIGHT);
  const [enableAutoScroll, setEnableAutoScroll] = useState(true);
  const nextTabIndexRef = useRef(1);

  const factory = useCallback(
    (component: string) => <DemoPanel kind={component} />,
    [],
  );

  const renderBeforeActions = useCallback(
    (containerId: string, { addPanel }: TabStripSlotContext) => (
      <button
        type="button"
        className="demo-tabstrip-btn"
        title={`Add tab to ${containerId}`}
        aria-label="Add tab"
        onClick={(e) => {
          e.stopPropagation();
          const idx = nextTabIndexRef.current++;
          const template = availableWidgets[(idx - 1) % availableWidgets.length];
          addPanel({
            id: `${template.component}-custom-${idx}`,
            title: `${template.title} #${idx}`,
            component: template.component,
            width: template.width ?? 360,
            minWidth: 240,
            minHeight: 160,
            closable: true,
          });
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 3.25v9.5M3.25 8h9.5" />
        </svg>
      </button>
    ),
    [],
  );

  const isDark = theme === DockingTheme.DARK;

  return (
    <main className="demo-page" data-demo-theme={theme}>
      <header className="demo-toolbar">
        <div className="demo-brand">
          <span className="demo-badge">Dockify</span>
          <span className="demo-hint">
            Drag tabs or container handles to dock, split rows/columns, or test 50/50 size alerts
          </span>
        </div>
        <div className="demo-actions">
          <button
            type="button"
            className="demo-btn"
            onClick={() => setEnableAutoScroll((prev) => !prev)}
          >
            Resize Scroll: {enableAutoScroll ? "On" : "Off"}
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() =>
              setTheme((prev) =>
                prev === DockingTheme.LIGHT
                  ? DockingTheme.DARK
                  : DockingTheme.LIGHT,
              )
            }
          >
            {isDark ? "Light Mode" : "Dark Mode"}
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => setModel(starterModel)}
          >
            Reset Layout
          </button>
        </div>
      </header>

      <div className="demo-workspace">
        <DockProvider
          initialModel={model}
          factory={factory}
          onModelChange={setModel}
          availableWidgets={availableWidgets}
          config={{
            theme,
            splitterSize: 6,
            zones: {
              dockZoneThreshold: 0.25,
              enableCanvasStart: true,
              enableCanvasEnd: true,
            },
            tabs: {
              showScrollButtons: true,
              showOverflowMenu: true,
              renderBeforeActions,
            },
            resize: {
              enableResize: true,
              edgeHitSize: 5,
              cornerHitSize: 10,
              showResizeDimensions: true,
              liveResize: true,
              enableAutoScroll,
              autoScrollEdgeThreshold: 40,
              autoScrollSpeed: 14,
            },
          }}
        >
          <DockCanvas />
        </DockProvider>
      </div>
    </main>
  );
}
