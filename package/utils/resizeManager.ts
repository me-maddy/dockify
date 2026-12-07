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
  };

  if (!path) {
    return { model: next, activeState: fallbackState };
  }

  const capability = getContainerResizeCapability(next, containerId);
  const cursor = getEdgeCursor(edge, capability);

  let isAtMinWidth = false;
  let isAtMaxWidth = false;
  let isAtMinHeight = false;
  let isAtMaxHeight = false;

  let finalWidth = snapshot.containerWidth;
  let finalHeight = snapshot.containerHeight;

  // 1. Horizontal resize
  const isLeft = edge.includes("left");
  const isRight = edge.includes("right");

  if (isLeft && capability.left.canResize) {
    const rowSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.ROW,
      "before",
    );

    if (rowSplit) {
      const group = rowSplit.group;
      const children = group.children || [];
      const leftNode = children[rowSplit.childIndex - 1];
      const rightNode = children[rowSplit.childIndex];

      const groupWidth =
        snapshot.groupWidths[group.id] ||
        getColumnActualWidth(path.column, config);
      const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
      const usableWidth = Math.max(1, groupWidth - gutterTotal);

      const leftStartPx = ((leftNode.sizePercentage ?? 50) / 100) * usableWidth;
      const rightStartPx =
        ((rightNode.sizePercentage ?? 50) / 100) * usableWidth;

      const leftMin = getNodeMinWidth(leftNode, config);
      const leftMax = getNodeMaxWidth(leftNode, config) ?? Infinity;
      const rightMin = getNodeMinWidth(rightNode, config);
      const rightMax = getNodeMaxWidth(rightNode, config) ?? Infinity;

      const minDelta = Math.max(leftMin - leftStartPx, rightStartPx - rightMax);
      const maxDelta = Math.min(leftMax - leftStartPx, rightStartPx - rightMin);
      const safeMin = Math.min(minDelta, maxDelta);
      const safeMax = Math.max(minDelta, maxDelta);

      const clampedDelta = clamp(deltaX, safeMin, safeMax);
      const newLeftPx = leftStartPx + clampedDelta;
      const newRightPx = rightStartPx - clampedDelta;

      leftNode.sizePercentage = Number(
        ((newLeftPx / usableWidth) * 100).toFixed(4),
      );
      rightNode.sizePercentage = Number(
        ((newRightPx / usableWidth) * 100).toFixed(4),
      );

      normalizeColumnGeometry(path.column, config);

      finalWidth =
        rightNode.id === containerId ? newRightPx : snapshot.containerWidth - clampedDelta;
      isAtMinWidth = clampedDelta >= safeMax - 0.5 && rightStartPx - rightMin <= leftMax - leftStartPx;
      isAtMaxWidth = clampedDelta <= safeMin + 0.5 && rightStartPx - rightMax >= leftMin - leftStartPx;
    } else if (path.columnIndex > 0) {
      // Boundary between previous top-level column and this column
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

      finalWidth = Math.round(snapshot.containerWidth - clampedDelta);
      isAtMinWidth = currCol.width <= currMin;
      isAtMaxWidth = currMax !== Infinity && currCol.width >= currMax;
    }
  } else if (isRight && capability.right.canResize) {
    const rowSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.ROW,
      "after",
    );

    if (rowSplit) {
      const group = rowSplit.group;
      const children = group.children || [];
      const leftNode = children[rowSplit.childIndex];
      const rightNode = children[rowSplit.childIndex + 1];

      const groupWidth =
        snapshot.groupWidths[group.id] ||
        getColumnActualWidth(path.column, config);
      const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
      const usableWidth = Math.max(1, groupWidth - gutterTotal);

      const leftStartPx = ((leftNode.sizePercentage ?? 50) / 100) * usableWidth;
      const rightStartPx =
        ((rightNode.sizePercentage ?? 50) / 100) * usableWidth;

      const leftMin = getNodeMinWidth(leftNode, config);
      const leftMax = getNodeMaxWidth(leftNode, config) ?? Infinity;
      const rightMin = getNodeMinWidth(rightNode, config);
      const rightMax = getNodeMaxWidth(rightNode, config) ?? Infinity;

      const minDelta = Math.max(leftMin - leftStartPx, rightStartPx - rightMax);
      const maxDelta = Math.min(leftMax - leftStartPx, rightStartPx - rightMin);
      const safeMin = Math.min(minDelta, maxDelta);
      const safeMax = Math.max(minDelta, maxDelta);

      const clampedDelta = clamp(deltaX, safeMin, safeMax);
      const newLeftPx = leftStartPx + clampedDelta;
      const newRightPx = rightStartPx - clampedDelta;

      leftNode.sizePercentage = Number(
        ((newLeftPx / usableWidth) * 100).toFixed(4),
      );
      rightNode.sizePercentage = Number(
        ((newRightPx / usableWidth) * 100).toFixed(4),
      );

      normalizeColumnGeometry(path.column, config);

      finalWidth =
        leftNode.id === containerId ? newLeftPx : snapshot.containerWidth + clampedDelta;
      isAtMinWidth = clampedDelta <= safeMin + 0.5 && leftStartPx - leftMin <= rightMax - rightStartPx;
      isAtMaxWidth = clampedDelta >= safeMax - 0.5 && leftMax - leftStartPx <= rightStartPx - rightMin;
    } else {
      // Outer right edge of top-level column -> expands/shrinks column directly
      const colStart = getColumnActualWidth(path.column, config);
      const colMin = getNodeMinWidth(path.column, config);
      const colMax = getNodeMaxWidth(path.column, config) ?? Infinity;

      const clampedWidth = clamp(colStart + deltaX, colMin, colMax);
      path.column.width = Math.round(clampedWidth);
      normalizeColumnGeometry(path.column, config);

      finalWidth = path.column.width;
      isAtMinWidth = path.column.width <= colMin;
      isAtMaxWidth = colMax !== Infinity && path.column.width >= colMax;
    }
  }

  // 2. Vertical resize
  const isTop = edge.includes("top");
  const isBottom = edge.includes("bottom");

  if (isTop && capability.top.canResize) {
    const colSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.COLUMN,
      "before",
    );

    if (colSplit) {
      const group = colSplit.group;
      const children = group.children || [];
      const topNode = children[colSplit.childIndex - 1];
      const bottomNode = children[colSplit.childIndex];

      const groupHeight =
        snapshot.groupHeights[group.id] || snapshot.containerHeight * 2;
      const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
      const usableHeight = Math.max(1, groupHeight - gutterTotal);

      const topStartPx = ((topNode.sizePercentage ?? 50) / 100) * usableHeight;
      const bottomStartPx =
        ((bottomNode.sizePercentage ?? 50) / 100) * usableHeight;

      const topMin = getNodeMinHeight(topNode, config);
      const topMax = getNodeMaxHeight(topNode, config) ?? Infinity;
      const bottomMin = getNodeMinHeight(bottomNode, config);
      const bottomMax = getNodeMaxHeight(bottomNode, config) ?? Infinity;

      const minDelta = Math.max(topMin - topStartPx, bottomStartPx - bottomMax);
      const maxDelta = Math.min(topMax - topStartPx, bottomStartPx - bottomMin);
      const safeMin = Math.min(minDelta, maxDelta);
      const safeMax = Math.max(minDelta, maxDelta);

      const clampedDelta = clamp(deltaY, safeMin, safeMax);
      const newTopPx = topStartPx + clampedDelta;
      const newBottomPx = bottomStartPx - clampedDelta;

      topNode.sizePercentage = Number(
        ((newTopPx / usableHeight) * 100).toFixed(4),
      );
      bottomNode.sizePercentage = Number(
        ((newBottomPx / usableHeight) * 100).toFixed(4),
      );

      normalizeColumnGeometry(path.column, config);

      finalHeight =
        bottomNode.id === containerId ? newBottomPx : snapshot.containerHeight - clampedDelta;
      isAtMinHeight = clampedDelta >= safeMax - 0.5;
      isAtMaxHeight = clampedDelta <= safeMin + 0.5 && bottomMax !== Infinity;
    }
  } else if (isBottom && capability.bottom.canResize) {
    const colSplit = findAncestorSplit(
      path.ancestors,
      DockDirection.COLUMN,
      "after",
    );

    if (colSplit) {
      const group = colSplit.group;
      const children = group.children || [];
      const topNode = children[colSplit.childIndex];
      const bottomNode = children[colSplit.childIndex + 1];

      const groupHeight =
        snapshot.groupHeights[group.id] || snapshot.containerHeight * 2;
      const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
      const usableHeight = Math.max(1, groupHeight - gutterTotal);

      const topStartPx = ((topNode.sizePercentage ?? 50) / 100) * usableHeight;
      const bottomStartPx =
        ((bottomNode.sizePercentage ?? 50) / 100) * usableHeight;

      const topMin = getNodeMinHeight(topNode, config);
      const topMax = getNodeMaxHeight(topNode, config) ?? Infinity;
      const bottomMin = getNodeMinHeight(bottomNode, config);
      const bottomMax = getNodeMaxHeight(bottomNode, config) ?? Infinity;

      const minDelta = Math.max(topMin - topStartPx, bottomStartPx - bottomMax);
      const maxDelta = Math.min(topMax - topStartPx, bottomStartPx - bottomMin);
      const safeMin = Math.min(minDelta, maxDelta);
      const safeMax = Math.max(minDelta, maxDelta);

      const clampedDelta = clamp(deltaY, safeMin, safeMax);
      const newTopPx = topStartPx + clampedDelta;
      const newBottomPx = bottomStartPx - clampedDelta;

      topNode.sizePercentage = Number(
        ((newTopPx / usableHeight) * 100).toFixed(4),
      );
      bottomNode.sizePercentage = Number(
        ((newBottomPx / usableHeight) * 100).toFixed(4),
      );

      normalizeColumnGeometry(path.column, config);

      finalHeight =
        topNode.id === containerId ? newTopPx : snapshot.containerHeight + clampedDelta;
      isAtMinHeight = clampedDelta <= safeMin + 0.5;
      isAtMaxHeight = clampedDelta >= safeMax - 0.5 && topMax !== Infinity;
    }
  }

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
    },
  };
}
