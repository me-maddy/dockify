import { DEFAULT_DOCK_CONFIG } from "../config/defaults";
import { DockDirection, DockNodeType } from "../enums/model";
import { DockConfig } from "../types/config";
import { Model, ModelNode } from "../types/model";
import {
  ActiveResizeState,
  ContainerResizeCapability,
  ResizeAxisTarget,
  ResizeEdge,
} from "../types/resize";
import {
  getColumnActualWidth,
  getNodeMaxHeight,
  getNodeMaxWidth,
  getNodeMinHeight,
  getNodeMinWidth,
} from "./geometry";
import { cloneModel, normalizeColumnGeometry } from "./modelManager";

interface AncestorStep {
  group: ModelNode;
  childIndex: number;
}

interface ContainerPath {
  column: ModelNode;
  columnIndex: number;
  container: ModelNode;
  ancestors: AncestorStep[];
}

function findContainerPath(
  model: Model,
  containerId: string,
): ContainerPath | null {
  for (let cIdx = 0; cIdx < (model.columns || []).length; cIdx++) {
    const column = model.columns[cIdx];

    const walk = (
      group: ModelNode,
      ancestors: AncestorStep[],
    ): ContainerPath | null => {
      const children = group.children || [];
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const nextAncestors = [...ancestors, { group, childIndex: i }];

        if (
          child.type === DockNodeType.CONTAINER &&
          child.id === containerId
        ) {
          return {
            column,
            columnIndex: cIdx,
            container: child,
            ancestors: nextAncestors,
          };
        }

        if (child.type === DockNodeType.GROUP) {
          const found = walk(child, nextAncestors);
          if (found) return found;
        }
      }
      return null;
    };

    const match = walk(column, []);
    if (match) return match;
  }

  return null;
}

function findAncestorSplit(
  ancestors: AncestorStep[],
  direction: DockDirection,
  side: "before" | "after",
): AncestorStep | null {
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const step = ancestors[i];
    if (step.group.direction !== direction) continue;
    const count = (step.group.children || []).length;
    if (side === "before" && step.childIndex > 0) return step;
    if (side === "after" && step.childIndex < count - 1) return step;
  }
  return null;
}

function computeContainerHeightFromAncestorSplit(
  ancestors: AncestorStep[],
  splitStep: AncestorStep,
  splitChildNewHeight: number,
  config: DockConfig,
): number {
  const splitIdx = ancestors.indexOf(splitStep);
  if (splitIdx === -1) return splitChildNewHeight;

  let currentHeight = splitChildNewHeight;
  for (let i = splitIdx + 1; i < ancestors.length; i++) {
    const step = ancestors[i];
    if (step.group.direction === DockDirection.COLUMN) {
      const children = step.group.children || [];
      const gutters = Math.max(0, children.length - 1) * config.splitterSize;
      const usableH = Math.max(0, currentHeight - gutters);
      const child = children[step.childIndex];
      currentHeight = usableH * ((child?.sizePercentage ?? 100) / 100);
    }
  }
  return currentHeight;
}

/**
 * Determines which borders of a container can actually be resized based on its position
 * in the column/row tree.
 */
export function getContainerResizeCapability(
  model: Model,
  containerId: string,
): ContainerResizeCapability {
  const none: ResizeAxisTarget = { canResize: false, mode: "none" };
  const path = findContainerPath(model, containerId);
  if (!path) {
    return { left: none, right: none, top: none, bottom: none };
  }

  const rowLeft = findAncestorSplit(path.ancestors, DockDirection.ROW, "before");
  const rowRight = findAncestorSplit(path.ancestors, DockDirection.ROW, "after");
  const colTop = findAncestorSplit(path.ancestors, DockDirection.COLUMN, "before");
  const colBottom = findAncestorSplit(path.ancestors, DockDirection.COLUMN, "after");

  const left: ResizeAxisTarget = rowLeft
    ? { canResize: true, mode: "sibling-split" }
    : path.columnIndex > 0
      ? { canResize: true, mode: "column-edge" }
      : none;

  const right: ResizeAxisTarget = rowRight
    ? { canResize: true, mode: "sibling-split" }
    : { canResize: true, mode: "column-edge" };

  const top: ResizeAxisTarget = colTop
    ? { canResize: true, mode: "sibling-split" }
    : none;

  const bottom: ResizeAxisTarget = colBottom
    ? { canResize: true, mode: "sibling-split" }
    : none;

  return { left, right, top, bottom };
}

export function getEdgeCursor(
  edge: ResizeEdge,
  capability: ContainerResizeCapability,
): string {
  const hasH =
    (edge.includes("left") && capability.left.canResize) ||
    (edge.includes("right") && capability.right.canResize);
  const hasV =
    (edge.includes("top") && capability.top.canResize) ||
    (edge.includes("bottom") && capability.bottom.canResize);

  if (hasH && hasV) {
    return edge === ResizeEdge.TOP_LEFT || edge === ResizeEdge.BOTTOM_RIGHT
      ? "nwse-resize"
      : "nesw-resize";
  }
  if (hasH) return "ew-resize";
  if (hasV) return "ns-resize";
  return "default";
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface ResizeSnapshotDimensions {
  /** Pixel height of each ancestor group keyed by group id */
  groupHeights: Record<string, number>;
  /** Pixel width of each ancestor group keyed by group id */
  groupWidths: Record<string, number>;
  /** Initial pixel rect of the target container */
  containerWidth: number;
  containerHeight: number;
}

export interface ResizeResult {
  model: Model;
  activeState: ActiveResizeState;
}

interface SiblingResizeResult {
  newFirstPx: number;
  newSecondPx: number;
  wasClamped: boolean;
}

function resizeSiblingBoundary(
  group: ModelNode,
  firstIndex: number,
  groupPixelSize: number,
  delta: number,
  axis: "horizontal" | "vertical",
  config: DockConfig,
): SiblingResizeResult {
  const children = group.children || [];
  const firstNode = children[firstIndex];
  const secondNode = children[firstIndex + 1];

  const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
  const usableSize = Math.max(1, groupPixelSize - gutterTotal);

  const firstStartPx = ((firstNode.sizePercentage ?? 50) / 100) * usableSize;
  const secondStartPx = ((secondNode.sizePercentage ?? 50) / 100) * usableSize;

  const firstMin =
    axis === "horizontal"
      ? getNodeMinWidth(firstNode, config)
      : getNodeMinHeight(firstNode, config);
  const firstMax =
    (axis === "horizontal"
      ? getNodeMaxWidth(firstNode, config)
      : getNodeMaxHeight(firstNode, config)) ?? Infinity;
  const secondMin =
    axis === "horizontal"
      ? getNodeMinWidth(secondNode, config)
      : getNodeMinHeight(secondNode, config);
  const secondMax =
    (axis === "horizontal"
      ? getNodeMaxWidth(secondNode, config)
      : getNodeMaxHeight(secondNode, config)) ?? Infinity;

  const minDelta = Math.max(firstMin - firstStartPx, secondStartPx - secondMax);
  const maxDelta = Math.min(firstMax - firstStartPx, secondStartPx - secondMin);
  const safeMin = Math.min(minDelta, maxDelta);
  const safeMax = Math.max(minDelta, maxDelta);

  const clampedDelta = clamp(delta, safeMin, safeMax);
  const newFirstPx = firstStartPx + clampedDelta;
  const newSecondPx = secondStartPx - clampedDelta;

  firstNode.sizePercentage = Number(
    ((newFirstPx / usableSize) * 100).toFixed(4),
  );
  secondNode.sizePercentage = Number(
    ((newSecondPx / usableSize) * 100).toFixed(4),
  );

  return {
    newFirstPx,
    newSecondPx,
    wasClamped: Math.abs(clampedDelta - delta) > 0.5,
  };
}

/**
 * Computes an updated Model and live ActiveResizeState from a starting snapshot
 * and cumulative pointer delta (deltaX, deltaY), strictly respecting min/max constraints.
 */
export function applyContainerBorderResize(
  startModel: Model,
  containerId: string,
  edge: ResizeEdge,
  deltaX: number,
  deltaY: number,
  snapshot: ResizeSnapshotDimensions,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): ResizeResult {
  const next = cloneModel(startModel);
  const path = findContainerPath(next, containerId);

  const fallbackState: ActiveResizeState = {
    containerId,
    edge,
    cursor: "default",
    width: Math.round(snapshot.containerWidth),
    height: Math.round(snapshot.containerHeight),
    isAtMinWidth: false,
    isAtMaxWidth: false,
    isAtMinHeight: false,
    isAtMaxHeight: false,
    isLimitReached: false,
  };

  if (!path) {
    return { model: next, activeState: fallbackState };
  }

  const capability = getContainerResizeCapability(next, containerId);
  const cursor = getEdgeCursor(edge, capability);

  let horizontalClamped = false;
  let verticalClamped = false;
  let finalWidth = snapshot.containerWidth;
  let finalHeight = snapshot.containerHeight;

  const isLeft = edge.includes("left");
  const isRight = edge.includes("right");
  const isTop = edge.includes("top");
  const isBottom = edge.includes("bottom");

  // 1. Horizontal resize
  if (isLeft && capability.left.canResize) {
    const rowSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.ROW,
      "before",
    );

    if (rowSplit) {
      const groupWidth =
        snapshot.groupWidths[rowSplit.group.id] ||
        getColumnActualWidth(path.column, config);
      const res = resizeSiblingBoundary(
        rowSplit.group,
        rowSplit.childIndex - 1,
        groupWidth,
        deltaX,
        "horizontal",
        config,
      );
      normalizeColumnGeometry(path.column, config);
      finalWidth = path.container.width;
      horizontalClamped = res.wasClamped;
    } else if (path.columnIndex > 0) {
      const prevCol = next.columns[path.columnIndex - 1];
      const currCol = path.column;

      const prevStart = getColumnActualWidth(prevCol, config);
      const currStart = getColumnActualWidth(currCol, config);

      const prevMin = getNodeMinWidth(prevCol, config);
      const prevMax = getNodeMaxWidth(prevCol, config) ?? Infinity;
      const currMin = getNodeMinWidth(currCol, config);
      const currMax = getNodeMaxWidth(currCol, config) ?? Infinity;

      const minDelta = Math.max(prevMin - prevStart, currStart - currMax);
      const maxDelta = Math.min(prevMax - prevStart, currStart - currMin);
      const safeMin = Math.min(minDelta, maxDelta);
      const safeMax = Math.max(minDelta, maxDelta);

      const clampedDelta = clamp(deltaX, safeMin, safeMax);
      prevCol.width = Math.round(prevStart + clampedDelta);
      currCol.width = Math.round(currStart - clampedDelta);

      normalizeColumnGeometry(prevCol, config);
      normalizeColumnGeometry(currCol, config);

      finalWidth = path.container.width;
      horizontalClamped = Math.abs(clampedDelta - deltaX) > 0.5;
    }
  } else if (isRight && capability.right.canResize) {
    const rowSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.ROW,
      "after",
    );

    if (rowSplit) {
      const groupWidth =
        snapshot.groupWidths[rowSplit.group.id] ||
        getColumnActualWidth(path.column, config);
      const res = resizeSiblingBoundary(
        rowSplit.group,
        rowSplit.childIndex,
        groupWidth,
        deltaX,
        "horizontal",
        config,
      );
      normalizeColumnGeometry(path.column, config);
      finalWidth = path.container.width;
      horizontalClamped = res.wasClamped;
    } else {
      const colStart = getColumnActualWidth(path.column, config);
      const colMin = getNodeMinWidth(path.column, config);
      const colMax = getNodeMaxWidth(path.column, config) ?? Infinity;

      const clampedWidth = clamp(colStart + deltaX, colMin, colMax);
      path.column.width = Math.round(clampedWidth);
      normalizeColumnGeometry(path.column, config);

      finalWidth = path.container.width;
      horizontalClamped = Math.abs(clampedWidth - (colStart + deltaX)) > 0.5;
    }
  }

  // 2. Vertical resize
  if (isTop && capability.top.canResize) {
    const colSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.COLUMN,
      "before",
    );

    if (colSplit) {
      const groupHeight =
        snapshot.groupHeights[colSplit.group.id] || snapshot.containerHeight * 2;
      const res = resizeSiblingBoundary(
        colSplit.group,
        colSplit.childIndex - 1,
        groupHeight,
        deltaY,
        "vertical",
        config,
      );
      normalizeColumnGeometry(path.column, config);
      finalHeight = computeContainerHeightFromAncestorSplit(
        path.ancestors,
        colSplit,
        res.newSecondPx,
        config,
      );
      verticalClamped = res.wasClamped;
    }
  } else if (isBottom && capability.bottom.canResize) {
    const colSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.COLUMN,
      "after",
    );

    if (colSplit) {
      const groupHeight =
        snapshot.groupHeights[colSplit.group.id] || snapshot.containerHeight * 2;
      const res = resizeSiblingBoundary(
        colSplit.group,
        colSplit.childIndex,
        groupHeight,
        deltaY,
        "vertical",
        config,
      );
      normalizeColumnGeometry(path.column, config);
      finalHeight = computeContainerHeightFromAncestorSplit(
        path.ancestors,
        colSplit,
        res.newFirstPx,
        config,
      );
      verticalClamped = res.wasClamped;
    }
  }

  const containerMinW = getNodeMinWidth(path.container, config);
  const containerMaxW = getNodeMaxWidth(path.container, config);
  const containerMinH = getNodeMinHeight(path.container, config);
  const containerMaxH = getNodeMaxHeight(path.container, config);

  const isAtMinWidth = (isLeft || isRight) && finalWidth <= containerMinW + 0.5;
  const isAtMaxWidth =
    (isLeft || isRight) &&
    containerMaxW !== undefined &&
    finalWidth >= containerMaxW - 0.5;
  const isAtMinHeight =
    (isTop || isBottom) && finalHeight <= containerMinH + 0.5;
  const isAtMaxHeight =
    (isTop || isBottom) &&
    containerMaxH !== undefined &&
    finalHeight >= containerMaxH - 0.5;

  return {
    model: next,
    activeState: {
      containerId,
      edge,
      cursor,
      width: Math.round(finalWidth),
      height: Math.round(finalHeight),
      isAtMinWidth,
      isAtMaxWidth,
      isAtMinHeight,
      isAtMaxHeight,
      isLimitReached:
        horizontalClamped ||
        verticalClamped ||
        isAtMinWidth ||
        isAtMaxWidth ||
        isAtMinHeight ||
        isAtMaxHeight,
    },
  };
}
