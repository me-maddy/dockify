export { DockProvider } from "./components/DockProvider";
export type { DockProviderProps, DockingContextValue } from "./components/DockProvider";
export { DockCanvas, default as DockCanvasDefault } from "./components/DockCanvas";
export type { DockCanvasProps } from "./components/DockCanvas";
export { default as EmptyContainerState } from "./components/EmptyContainerState";
export { default as EmptyColumnState } from "./components/EmptyColumnState";

export { useDocking } from "./hooks/useDocking";
export type { UseDockingProps, UseDockingReturn } from "./hooks/useDocking";

export { DockZone } from "./enums/dock";
export { DockNodeType, DockDirection } from "./enums/model";
export { ResizeEdge } from "./types/resize";
export {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "./enums/dragEntityType";
export { DockingTheme, DockingOverflow } from "./types/style";

export type {
  Model,
  ModelNode,
  ModelNodePanel,
} from "./types/model";
export type {
  ActiveDragEntity,
  ActiveDropTargetEntity,
  DropValidationResult,
  DropValidationFailureReason,
} from "./types/docking";
export type {
  ActiveResizeState,
  ContainerResizeCapability,
  ResizeAxisTarget,
} from "./types/resize";
export type {
  DockConfig,
  DockConfigInput,
  DockZoneOptions,
  DockConstraintOptions,
  DockDragOptions,
  DockResizeOptions,
  DockBehaviorOptions,
  DockTabOptions,
  AddPanelOptions,
  TabStripSlotContext,
  TabStripSlotRenderer,
  DockLabels,
  DockWidgetTemplate,
  EmptyContainerContext,
} from "./types/config";
export type { DockFactory } from "./types/factory";
export type {
  ClosePanelHandlerProps,
  SelectedPanelHandlerProps,
  AddPanelToContainerHandlerProps,
} from "./types/handlers";

export { DEFAULT_DOCK_CONFIG, resolveDockConfig } from "./config/defaults";
export * from "./utils/geometry";
export * from "./utils/constraints";
export * from "./utils/modelManager";
export * from "./utils/resizeManager";
