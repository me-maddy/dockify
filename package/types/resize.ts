export enum ResizeEdge {
  LEFT = "left",
  RIGHT = "right",
  TOP = "top",
  BOTTOM = "bottom",
  TOP_LEFT = "top-left",
  TOP_RIGHT = "top-right",
  BOTTOM_LEFT = "bottom-left",
  BOTTOM_RIGHT = "bottom-right",
}

export interface ResizeAxisTarget {
  /** Whether this edge can resize */
  canResize: boolean;
  /** Group node containing the boundary, or column node when resizing column width directly */
  mode: "sibling-split" | "column-edge" | "none";
}

export interface ContainerResizeCapability {
  left: ResizeAxisTarget;
  right: ResizeAxisTarget;
  top: ResizeAxisTarget;
  bottom: ResizeAxisTarget;
}

export interface ActiveResizeState {
  containerId: string;
  edge: ResizeEdge;
  cursor: string;
  width: number;
  height: number;
  isAtMinWidth: boolean;
  isAtMaxWidth: boolean;
  isAtMinHeight: boolean;
  isAtMaxHeight: boolean;
  isLimitReached?: boolean;
}
