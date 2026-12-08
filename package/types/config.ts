import type React from "react";
import { DockingOverflow, DockingTheme } from "./style";
import { ModelNode, ModelNodePanel } from "./model";

export interface DockZoneOptions {
  enableDropCenter: boolean;
  enableDropVertical: boolean;
  enableDropHorizontal: boolean;
  enableCanvasStart: boolean;
  enableCanvasEnd: boolean;
  dockZoneThreshold: number;
}

export interface DockConstraintOptions {
  defaultPanelMinWidth: number;
  defaultPanelMinHeight: number;
  defaultContainerMinWidth: number;
  defaultContainerMinHeight: number;
  defaultColumnMinWidth: number;
  defaultPanelWidth: number;
}

export interface DockDragOptions {
  activationDistance: number;
  autoScrollThreshold: { x: number; y: number };
  autoScrollAcceleration: number;
  maxPreviewWidth: number;
  previewHeight: number;
}

export interface DockResizeOptions {
  enableResize: boolean;
  edgeHitSize: number;
  cornerHitSize: number;
  showResizeDimensions: boolean;
  liveResize: boolean;
  enableAutoScroll: boolean;
  autoScrollEdgeThreshold: number;
  autoScrollSpeed: number;
}

export interface DockBehaviorOptions {
  keepEmptyContainerOnDragOut: boolean;
  removeEmptyContainerOnClose: boolean;
}

export interface AddPanelOptions {
  index?: number;
  activate?: boolean;
}

export interface TabStripSlotContext {
  containerId: string;
  columnId: string;
  container: ModelNode;
  isMaximized: boolean;
  addPanel: (panel: ModelNodePanel, options?: AddPanelOptions) => void;
}

export type TabStripSlotRenderer = (
  containerId: string,
  context: TabStripSlotContext,
) => React.ReactNode;

export interface DockTabOptions {
  showScrollButtons: boolean;
  showOverflowMenu: boolean;
  scrollStepPx: number;
  renderAfterTabs?: TabStripSlotRenderer;
  renderBeforeActions?: TabStripSlotRenderer;
}

export interface DockLabels {
  dropTop: string;
  dropBottom: string;
  dropLeft: string;
  dropRight: string;
  dropCenter: string;
  dropCanvasStart: string;
  dropCanvasEnd: string;
  canvasStartPrompt: string;
  canvasEndPrompt: string;
  tooNarrowAlert: string;
  tooShortAlert: string;
  tooSmallAlert: string;
  emptyCanvasTitle: string;
  emptyCanvasDescription: string;
  emptyContainerTitle: string;
  emptyContainerDescription: string;
  addWidgetLabel: string;
}

export interface DockConfig {
  theme: DockingTheme;
  overflowX: DockingOverflow;
  overflowY: DockingOverflow;
  splitterSize: number;
  zones: DockZoneOptions;
  constraints: DockConstraintOptions;
  drag: DockDragOptions;
  resize: DockResizeOptions;
  behavior: DockBehaviorOptions;
  tabs: DockTabOptions;
  labels: DockLabels;
}

export interface DockConfigInput {
  theme?: DockingTheme;
  overflowX?: DockingOverflow;
  overflowY?: DockingOverflow;
  splitterSize?: number;
  zones?: Partial<DockZoneOptions>;
  constraints?: Partial<DockConstraintOptions>;
  drag?: Partial<DockDragOptions>;
  resize?: Partial<DockResizeOptions>;
  behavior?: Partial<DockBehaviorOptions>;
  tabs?: Partial<DockTabOptions>;
  labels?: Partial<DockLabels>;
}

export interface DockWidgetTemplate<TData = unknown> {
  id?: string;
  title: string;
  component: string;
  description?: string;
  width?: number;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  closable?: boolean;
  data?: TData;
}

export interface EmptyContainerContext {
  columnId: string;
  containerId: string;
  addPanel: (panel: ModelNodePanel) => void;
}
