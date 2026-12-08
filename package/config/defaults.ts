import { DockConfig, DockConfigInput } from "../types/config";
import { DockingOverflow, DockingTheme } from "../types/style";

export const DEFAULT_DOCK_ZONE_THRESHOLD = 0.25;
export const DEFAULT_SPLITTER_SIZE = 5;
export const DEFAULT_DRAG_ACTIVATION_DISTANCE = 6;

export const DEFAULT_PANEL_MIN_WIDTH = 280;
export const DEFAULT_PANEL_MIN_HEIGHT = 160;
export const DEFAULT_PANEL_WIDTH = 480;

export const DEFAULT_CONTAINER_MIN_WIDTH = 280;
export const DEFAULT_CONTAINER_MIN_HEIGHT = 160;

export const DEFAULT_COLUMN_MIN_WIDTH = 280;

export const DEFAULT_AUTO_SCROLL_THRESHOLD = { x: 0.1, y: 0.1 };
export const DEFAULT_AUTO_SCROLL_ACCELERATION = 10;

export const DEFAULT_MAX_DRAG_PREVIEW_WIDTH = 520;
export const DEFAULT_DRAG_PREVIEW_HEIGHT = 340;

export const DEFAULT_RESIZE_EDGE_HIT_SIZE = 5;
export const DEFAULT_RESIZE_CORNER_HIT_SIZE = 10;
export const DEFAULT_RESIZE_AUTO_SCROLL_THRESHOLD = 40;
export const DEFAULT_RESIZE_AUTO_SCROLL_SPEED = 14;
export const DEFAULT_TAB_SCROLL_STEP_PX = 140;

export const DEFAULT_DOCK_LABELS = {
  dropTop: "Split Above (Top)",
  dropBottom: "Split Below (Bottom)",
  dropLeft: "Split Left (Row)",
  dropRight: "Split Right (Row)",
  dropCenter: "Dock as Tab",
  dropCanvasStart: "New Column (Start)",
  dropCanvasEnd: "New Column (End)",
  canvasStartPrompt: "New column",
  canvasEndPrompt: "Drop to add new column",
  tooNarrowAlert: "Too narrow",
  tooShortAlert: "Too short",
  tooSmallAlert: "Too small",
  emptyCanvasTitle: "Nothing open yet",
  emptyCanvasDescription:
    "Open a panel to get started. Your workspace will appear here.",
  emptyContainerTitle: "Empty container",
  emptyContainerDescription:
    "Drag a panel here or add a new widget to this slot.",
  addWidgetLabel: "Add a widget",
} as const;

export const DEFAULT_DOCK_CONFIG: DockConfig = {
  theme: DockingTheme.LIGHT,
  overflowX: DockingOverflow.AUTO,
  overflowY: DockingOverflow.HIDDEN,
  splitterSize: DEFAULT_SPLITTER_SIZE,
  zones: {
    enableDropCenter: true,
    enableDropVertical: true,
    enableDropHorizontal: true,
    enableCanvasStart: true,
    enableCanvasEnd: true,
    dockZoneThreshold: DEFAULT_DOCK_ZONE_THRESHOLD,
  },
  constraints: {
    defaultPanelMinWidth: DEFAULT_PANEL_MIN_WIDTH,
    defaultPanelMinHeight: DEFAULT_PANEL_MIN_HEIGHT,
    defaultContainerMinWidth: DEFAULT_CONTAINER_MIN_WIDTH,
    defaultContainerMinHeight: DEFAULT_CONTAINER_MIN_HEIGHT,
    defaultColumnMinWidth: DEFAULT_COLUMN_MIN_WIDTH,
    defaultPanelWidth: DEFAULT_PANEL_WIDTH,
  },
  drag: {
    activationDistance: DEFAULT_DRAG_ACTIVATION_DISTANCE,
    autoScrollThreshold: DEFAULT_AUTO_SCROLL_THRESHOLD,
    autoScrollAcceleration: DEFAULT_AUTO_SCROLL_ACCELERATION,
    maxPreviewWidth: DEFAULT_MAX_DRAG_PREVIEW_WIDTH,
    previewHeight: DEFAULT_DRAG_PREVIEW_HEIGHT,
  },
  resize: {
    enableResize: true,
    edgeHitSize: DEFAULT_RESIZE_EDGE_HIT_SIZE,
    cornerHitSize: DEFAULT_RESIZE_CORNER_HIT_SIZE,
    showResizeDimensions: true,
    liveResize: true,
    enableAutoScroll: true,
    autoScrollEdgeThreshold: DEFAULT_RESIZE_AUTO_SCROLL_THRESHOLD,
    autoScrollSpeed: DEFAULT_RESIZE_AUTO_SCROLL_SPEED,
  },
  behavior: {
    keepEmptyContainerOnDragOut: true,
    removeEmptyContainerOnClose: true,
  },
  tabs: {
    showScrollButtons: true,
    showOverflowMenu: true,
    scrollStepPx: DEFAULT_TAB_SCROLL_STEP_PX,
  },
  labels: { ...DEFAULT_DOCK_LABELS },
};

export function resolveDockConfig(input?: DockConfigInput): DockConfig {
  if (!input) return DEFAULT_DOCK_CONFIG;

  return {
    theme: input.theme ?? DEFAULT_DOCK_CONFIG.theme,
    overflowX: input.overflowX ?? DEFAULT_DOCK_CONFIG.overflowX,
    overflowY: input.overflowY ?? DEFAULT_DOCK_CONFIG.overflowY,
    splitterSize: input.splitterSize ?? DEFAULT_DOCK_CONFIG.splitterSize,
    zones: {
      ...DEFAULT_DOCK_CONFIG.zones,
      ...input.zones,
    },
    constraints: {
      ...DEFAULT_DOCK_CONFIG.constraints,
      ...input.constraints,
    },
    drag: {
      ...DEFAULT_DOCK_CONFIG.drag,
      ...input.drag,
    },
    resize: {
      ...DEFAULT_DOCK_CONFIG.resize,
      ...input.resize,
    },
    behavior: {
      ...DEFAULT_DOCK_CONFIG.behavior,
      ...input.behavior,
    },
    tabs: {
      ...DEFAULT_DOCK_CONFIG.tabs,
      ...input.tabs,
    },
    labels: {
      ...DEFAULT_DOCK_CONFIG.labels,
      ...input.labels,
    },
  };
}
