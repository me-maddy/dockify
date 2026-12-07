import { DEFAULT_DOCK_CONFIG } from "../config/defaults";
import { DockDirection, DockNodeType } from "../enums/model";
import { DockConfig } from "../types/config";
import { Model, ModelNode, ModelNodePanel } from "../types/model";

/**
 * Returns a panel's constant minimum width from its config (or configured default).
 */
export function getPanelMinWidth(
  panel: ModelNodePanel,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  return panel.minWidth > 0
    ? panel.minWidth
    : config.constraints.defaultPanelMinWidth;
}

/**
 * Returns a panel's constant minimum height in px from its config (or configured default).
 */
export function getPanelMinHeight(
  panel: ModelNodePanel,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  return panel.minHeight && panel.minHeight > 0
    ? panel.minHeight
    : config.constraints.defaultPanelMinHeight;
}

/**
 * Recursively derives a node's minimum width:
 * - Container: max of its panels' minWidth (or default if empty)
 * - Row group: sum of children's minWidth + gutters
 * - Column group: max of children's minWidth
 */
export function getNodeMinWidth(
  node: ModelNode,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  if (node.type === DockNodeType.CONTAINER) {
    const panels = node.panels || [];
    if (panels.length === 0) {
      return node.minWidth > 0
        ? node.minWidth
        : config.constraints.defaultContainerMinWidth;
    }

    let maxPanelMin = 0;
    for (const panel of panels) {
      const pMin = getPanelMinWidth(panel, config);
      if (pMin > maxPanelMin) {
        maxPanelMin = pMin;
      }
    }
    return maxPanelMin || config.constraints.defaultContainerMinWidth;
  }

  const children = node.children || [];
  if (children.length === 0) {
    return node.minWidth > 0
      ? node.minWidth
      : config.constraints.defaultColumnMinWidth;
  }

  if (node.direction === DockDirection.ROW) {
    const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
    let sumMin = 0;
    for (const child of children) {
      sumMin += getNodeMinWidth(child, config);
    }
    return sumMin + gutterTotal;
  }

  let maxChildMin = 0;
  for (const child of children) {
    const cMin = getNodeMinWidth(child, config);
    if (cMin > maxChildMin) {
      maxChildMin = cMin;
    }
  }
  return maxChildMin || config.constraints.defaultColumnMinWidth;
}

/**
 * Recursively derives a node's maximum width (undefined when unconstrained).
 */
export function getNodeMaxWidth(
  node: ModelNode,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number | undefined {
  if (node.type === DockNodeType.CONTAINER) {
    const panels = node.panels || [];
    if (panels.length === 0) {
      return node.maxWidth && node.maxWidth > 0 ? node.maxWidth : undefined;
    }

    let tightestMax: number | undefined;
    for (const panel of panels) {
      if (panel.maxWidth && panel.maxWidth > 0) {
        tightestMax =
          tightestMax === undefined
            ? panel.maxWidth
            : Math.min(tightestMax, panel.maxWidth);
      }
    }
    return tightestMax;
  }

  const children = node.children || [];
  if (children.length === 0) {
    return node.maxWidth && node.maxWidth > 0 ? node.maxWidth : undefined;
  }

  if (node.direction === DockDirection.ROW) {
    const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
    let sumMax = 0;
    for (const child of children) {
      const cMax = getNodeMaxWidth(child, config);
      if (cMax === undefined) return undefined;
      sumMax += cMax;
    }
    return sumMax + gutterTotal;
  }

  let tightestMax: number | undefined;
  for (const child of children) {
    const cMax = getNodeMaxWidth(child, config);
    if (cMax !== undefined) {
      tightestMax =
        tightestMax === undefined ? cMax : Math.min(tightestMax, cMax);
    }
  }
  return tightestMax;
}

/**
 * Recursively derives a node's minimum height in px:
 * - Container: max of its panels' minHeight (or default if empty)
 * - Column group: sum of children's minHeight + gutters
 * - Row group: max of children's minHeight
 */
export function getNodeMinHeight(
  node: ModelNode,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  if (node.type === DockNodeType.CONTAINER) {
    const panels = node.panels || [];
    if (panels.length === 0) {
      return node.minHeight && node.minHeight > 0
        ? node.minHeight
        : config.constraints.defaultContainerMinHeight;
    }

    let maxPanelMinHeight = 0;
    for (const panel of panels) {
      const pMinH = getPanelMinHeight(panel, config);
      if (pMinH > maxPanelMinHeight) {
        maxPanelMinHeight = pMinH;
      }
    }
    return maxPanelMinHeight || config.constraints.defaultContainerMinHeight;
  }

  const children = node.children || [];
  if (children.length === 0) {
    return node.minHeight && node.minHeight > 0
      ? node.minHeight
      : config.constraints.defaultContainerMinHeight;
  }

  if (node.direction === DockDirection.ROW) {
    let maxChildMinH = 0;
    for (const child of children) {
      const cMinH = getNodeMinHeight(child, config);
      if (cMinH > maxChildMinH) {
        maxChildMinH = cMinH;
      }
    }
    return maxChildMinH || config.constraints.defaultContainerMinHeight;
  }

  const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
  let sumMinH = 0;
  for (const child of children) {
    sumMinH += getNodeMinHeight(child, config);
  }
  return sumMinH + gutterTotal;
}

/**
 * Recursively derives a node's maximum height in px (undefined when unconstrained).
 */
export function getNodeMaxHeight(
  node: ModelNode,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number | undefined {
  if (node.type === DockNodeType.CONTAINER) {
    const panels = node.panels || [];
    if (panels.length === 0) {
      return node.maxHeight && node.maxHeight > 0 ? node.maxHeight : undefined;
    }

    let tightestMax: number | undefined;
    for (const panel of panels) {
      if (panel.maxHeight && panel.maxHeight > 0) {
        tightestMax =
          tightestMax === undefined
            ? panel.maxHeight
            : Math.min(tightestMax, panel.maxHeight);
      }
    }
    return tightestMax;
  }

  const children = node.children || [];
  if (children.length === 0) {
    return node.maxHeight && node.maxHeight > 0 ? node.maxHeight : undefined;
  }

  if (node.direction === DockDirection.ROW) {
    let tightestMax: number | undefined;
    for (const child of children) {
      const cMax = getNodeMaxHeight(child, config);
      if (cMax !== undefined) {
        tightestMax =
          tightestMax === undefined ? cMax : Math.min(tightestMax, cMax);
      }
    }
    return tightestMax;
  }

  const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;
  let sumMax = 0;
  for (const child of children) {
    const cMax = getNodeMaxHeight(child, config);
    if (cMax === undefined) return undefined;
    sumMax += cMax;
  }
  return sumMax + gutterTotal;
}

/**
 * Computes the effective pixel width of a top-level column, respecting derived minWidth & maxWidth.
 */
export function getColumnActualWidth(
  column: ModelNode,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  const derivedMin = getNodeMinWidth(column, config);
  const derivedMax = getNodeMaxWidth(column, config);
  const targetWidth =
    column.width && column.width > 0
      ? column.width
      : config.constraints.defaultPanelWidth;

  let clamped = Math.max(targetWidth, derivedMin);
  if (derivedMax !== undefined) {
    clamped = Math.min(clamped, Math.max(derivedMin, derivedMax));
  }
  return clamped;
}

/**
 * Calculates the total minimum width across all top-level columns and gutters.
 */
export function calculateCanvasMinWidth(
  model: Model,
  splitterSize?: number,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  if (!model?.columns || model.columns.length === 0) {
    return 0;
  }

  const gap = splitterSize ?? config.splitterSize;
  let total = 0;
  for (const col of model.columns) {
    total += getNodeMinWidth(col, config);
  }

  const splitterTotal = Math.max(0, model.columns.length - 1) * gap;
  return total + splitterTotal;
}

/**
 * Calculates the total rendered width across all top-level columns and gutters.
 */
export function calculateCanvasActualWidth(
  model: Model,
  splitterSize?: number,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): number {
  if (!model?.columns || model.columns.length === 0) {
    return 0;
  }

  const gap = splitterSize ?? config.splitterSize;
  let total = 0;
  for (const col of model.columns) {
    total += getColumnActualWidth(col, config);
  }

  const splitterTotal = Math.max(0, model.columns.length - 1) * gap;
  return total + splitterTotal;
}
