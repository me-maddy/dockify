import { DEFAULT_DOCK_CONFIG } from "../config/defaults";
import { DockZone } from "../enums/dock";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";
import { DockDirection, DockNodeType } from "../enums/model";
import { DockConfig } from "../types/config";
import { Model, ModelNode, ModelNodePanel } from "../types/model";
import {
  getColumnActualWidth,
  getNodeMaxHeight,
  getNodeMaxWidth,
  getNodeMinHeight,
  getNodeMinWidth,
  getPanelMinHeight,
  getPanelMinWidth,
} from "./geometry";

function generateUuid(prefix: string = "d"): string {
  return (
    prefix +
    "_" +
    Math.random().toString(36).substring(2, 9) +
    "_" +
    Date.now().toString(36)
  );
}

function cloneNode(node: ModelNode): ModelNode {
  return {
    ...node,
    children: node.children ? node.children.map(cloneNode) : undefined,
    panels: node.panels ? node.panels.map((p) => ({ ...p })) : undefined,
  };
}

/**
 * Deep clones a Model structure while preserving ReactNode renderTitle fields.
 */
export function cloneModel(model: Model): Model {
  return {
    columns: (model.columns || []).map(cloneNode),
  };
}

/**
 * Checks whether a container ID exists anywhere inside a node subtree.
 */
export function nodeContainsContainer(
  node: ModelNode,
  containerId: string,
): boolean {
  if (node.type === DockNodeType.CONTAINER) {
    return node.id === containerId;
  }
  return (node.children || []).some((child) =>
    nodeContainsContainer(child, containerId),
  );
}

/**
 * Finds a container node anywhere in the model tree along with its parent group and top-level column.
 */
export function findContainer(
  model: Model,
  containerId: string,
): {
  container: ModelNode;
  parentGroup: ModelNode;
  indexInParent: number;
  column: ModelNode;
  columnIndex: number;
} | null {
  if (!model?.columns) return null;

  const search = (
    group: ModelNode,
    column: ModelNode,
    columnIndex: number,
  ): {
    container: ModelNode;
    parentGroup: ModelNode;
    indexInParent: number;
    column: ModelNode;
    columnIndex: number;
  } | null => {
    const children = group.children || [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.type === DockNodeType.CONTAINER && child.id === containerId) {
        return {
          container: child,
          parentGroup: group,
          indexInParent: i,
          column,
          columnIndex,
        };
      }
      if (child.type === DockNodeType.GROUP) {
        const nested = search(child, column, columnIndex);
        if (nested) return nested;
      }
    }
    return null;
  };

  for (let cIdx = 0; cIdx < model.columns.length; cIdx++) {
    const col = model.columns[cIdx];
    const result = search(col, col, cIdx);
    if (result) return result;
  }
  return null;
}

/**
 * Finds a panel by ID anywhere in the model tree.
 */
export function findPanel(
  model: Model,
  panelId: string,
): {
  panel: ModelNodePanel;
  container: ModelNode;
  parentGroup: ModelNode;
  column: ModelNode;
  columnIndex: number;
  panelIndex: number;
} | null {
  if (!model?.columns) return null;

  const search = (
    group: ModelNode,
    column: ModelNode,
    columnIndex: number,
  ): {
    panel: ModelNodePanel;
    container: ModelNode;
    parentGroup: ModelNode;
    column: ModelNode;
    columnIndex: number;
    panelIndex: number;
  } | null => {
    for (const child of group.children || []) {
      if (child.type === DockNodeType.CONTAINER) {
        const panels = child.panels || [];
        const pIdx = panels.findIndex((p) => p.id === panelId);
        if (pIdx !== -1) {
          return {
            panel: panels[pIdx],
            container: child,
            parentGroup: group,
            column,
            columnIndex,
            panelIndex: pIdx,
          };
        }
      } else if (child.type === DockNodeType.GROUP) {
        const nested = search(child, column, columnIndex);
        if (nested) return nested;
      }
    }
    return null;
  };

  for (let cIdx = 0; cIdx < model.columns.length; cIdx++) {
    const col = model.columns[cIdx];
    const result = search(col, col, cIdx);
    if (result) return result;
  }
  return null;
}

function scalePercentagesTo100(nodes: ModelNode[]): void {
  if (nodes.length === 0) return;
  if (nodes.length === 1) {
    nodes[0].sizePercentage = 100;
    return;
  }

  const total = nodes.reduce((sum, n) => sum + (n.sizePercentage ?? 0), 0);
  if (total <= 0) {
    const even = Number((100 / nodes.length).toFixed(2));
    nodes.forEach((n) => {
      n.sizePercentage = even;
    });
    return;
  }

  if (Math.abs(total - 100) > 0.5) {
    nodes.forEach((n) => {
      n.sizePercentage = Number(
        (((n.sizePercentage ?? 0) / total) * 100).toFixed(2),
      );
    });
  }
}

/**
 * Unwraps single-child nested groups and flattens same-direction nested groups.
 */
function simplifyGroupTree(node: ModelNode, isTopLevelColumn: boolean): void {
  if (node.type !== DockNodeType.GROUP) return;

  const rawChildren = node.children || [];
  const nextChildren: ModelNode[] = [];

  for (const child of rawChildren) {
    if (child.type === DockNodeType.GROUP) {
      simplifyGroupTree(child, false);
      const grandChildren = child.children || [];

      if (grandChildren.length === 0) {
        continue;
      }

      if (grandChildren.length === 1) {
        const single = grandChildren[0];
        single.sizePercentage = child.sizePercentage ?? single.sizePercentage;
        nextChildren.push(single);
        continue;
      }

      // Flatten same-direction nested group into parent
      if (child.direction === node.direction) {
        const parentShare = child.sizePercentage ?? 100;
        scalePercentagesTo100(grandChildren);
        for (const gc of grandChildren) {
          gc.sizePercentage = Number(
            (((gc.sizePercentage ?? 100) * parentShare) / 100).toFixed(2),
          );
          nextChildren.push(gc);
        }
        continue;
      }
    }
    nextChildren.push(child);
  }

  node.children = nextChildren;
  scalePercentagesTo100(node.children);

  if (isTopLevelColumn && !node.direction) {
    node.direction = DockDirection.COLUMN;
  }
}

function computeBoundedRowWidths(
  children: ModelNode[],
  usableWidth: number,
  config: DockConfig,
): { widths: number[]; wasClamped: boolean } {
  const n = children.length;
  if (n === 0) return { widths: [], wasClamped: false };

  const mins = children.map((c) => getNodeMinWidth(c, config));
  const maxs = children.map((c) => getNodeMaxWidth(c, config) ?? Infinity);
  const shares = children.map((c) => Math.max(0, c.sizePercentage ?? 100));
  const widths = new Array<number>(n).fill(0);
  const locked = new Array<boolean>(n).fill(false);
  let wasClamped = false;

  for (let pass = 0; pass <= n; pass++) {
    let lockedSum = 0;
    let unlockedShareSum = 0;
    let unlockedCount = 0;

    for (let i = 0; i < n; i++) {
      if (locked[i]) {
        lockedSum += widths[i];
      } else {
        unlockedShareSum += shares[i];
        unlockedCount++;
      }
    }

    if (unlockedCount === 0) break;

    const remaining = Math.max(0, usableWidth - lockedSum);
    let newlyLocked = false;

    for (let i = 0; i < n; i++) {
      if (locked[i]) continue;
      const weight =
        unlockedShareSum > 0 ? shares[i] / unlockedShareSum : 1 / unlockedCount;
      const target = remaining * weight;

      if (target < mins[i]) {
        widths[i] = mins[i];
        locked[i] = true;
        newlyLocked = true;
        wasClamped = true;
      } else if (target > maxs[i]) {
        widths[i] = maxs[i];
        locked[i] = true;
        newlyLocked = true;
        wasClamped = true;
      } else {
        widths[i] = target;
      }
    }

    if (!newlyLocked) break;
  }

  return {
    widths: widths.map((w, i) =>
      Math.min(maxs[i], Math.max(mins[i], Math.round(w))),
    ),
    wasClamped,
  };
}

function normalizeNodeGeometry(
  node: ModelNode,
  availableWidth: number,
  effectiveHeightPercent: number,
  config: DockConfig,
): void {
  if (node.type === DockNodeType.CONTAINER) {
    node.minWidth = getNodeMinWidth(node, config);
    node.minHeight = getNodeMinHeight(node, config);
    node.maxWidth = getNodeMaxWidth(node, config);
    node.maxHeight = getNodeMaxHeight(node, config);
    const boundedW = Math.max(Math.round(availableWidth), node.minWidth);
    node.width =
      node.maxWidth !== undefined ? Math.min(boundedW, node.maxWidth) : boundedW;

    const panels = node.panels || [];
    for (const panel of panels) {
      panel.minWidth = getPanelMinWidth(panel, config);
      panel.minHeight = getPanelMinHeight(panel, config);
      panel.width = node.width;
      panel.heightPercentage = effectiveHeightPercent;
    }
    return;
  }

  const children = node.children || [];
  scalePercentagesTo100(children);
  const gutterTotal = Math.max(0, children.length - 1) * config.splitterSize;

  if (node.direction === DockDirection.ROW) {
    const usableWidth = Math.max(0, availableWidth - gutterTotal);
    const { widths, wasClamped } = computeBoundedRowWidths(
      children,
      usableWidth,
      config,
    );
    const totalDistributed = widths.reduce((sum, w) => sum + w, 0);

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (wasClamped && totalDistributed > 0) {
        child.sizePercentage = Number(
          ((widths[i] / totalDistributed) * 100).toFixed(2),
        );
      }
      normalizeNodeGeometry(
        child,
        widths[i],
        effectiveHeightPercent,
        config,
      );
    }
  } else {
    for (const child of children) {
      const childHeightPercent = Number(
        ((effectiveHeightPercent * (child.sizePercentage ?? 100)) / 100).toFixed(
          2,
        ),
      );
      normalizeNodeGeometry(
        child,
        availableWidth,
        childHeightPercent,
        config,
      );
    }
  }

  node.minWidth = getNodeMinWidth(node, config);
  node.minHeight = getNodeMinHeight(node, config);
  node.maxWidth = getNodeMaxWidth(node, config);
  node.maxHeight = getNodeMaxHeight(node, config);
  const boundedW = Math.max(Math.round(availableWidth), node.minWidth);
  node.width =
    node.maxWidth !== undefined ? Math.min(boundedW, node.maxWidth) : boundedW;
}

/**
 * Simplifies tree structure, recalculates derived minWidth/minHeight,
 * and updates container & panel dimensions across a column.
 */
export function normalizeColumnGeometry(
  column: ModelNode,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): ModelNode {
  simplifyGroupTree(column, true);
  const actualWidth = getColumnActualWidth(column, config);
  normalizeNodeGeometry(column, actualWidth, 100, config);
  return column;
}

function createContainerForPanel(
  panel: ModelNodePanel,
  width: number,
  sizePercentage: number,
  config: DockConfig,
): ModelNode {
  const panelMinW = getPanelMinWidth(panel, config);
  const panelMinH = getPanelMinHeight(panel, config);
  const resolvedWidth = Math.max(width, panelMinW);

  const resolvedPanel: ModelNodePanel = {
    ...panel,
    minWidth: panelMinW,
    minHeight: panelMinH,
    width: resolvedWidth,
    heightPercentage: sizePercentage,
  };

  return {
    id: generateUuid("ct"),
    type: DockNodeType.CONTAINER,
    activePanelId: resolvedPanel.id,
    panels: [resolvedPanel],
    width: resolvedWidth,
    minWidth: panelMinW,
    minHeight: panelMinH,
    maxWidth: panel.maxWidth,
    maxHeight: panel.maxHeight,
    sizePercentage,
  };
}

function createColumnWithNode(
  childNode: ModelNode,
  width: number,
  config: DockConfig,
): ModelNode {
  const col: ModelNode = {
    id: generateUuid("col"),
    type: DockNodeType.GROUP,
    direction: DockDirection.COLUMN,
    width,
    minWidth: childNode.minWidth,
    children: [{ ...childNode, sizePercentage: 100 }],
  };
  return normalizeColumnGeometry(col, config);
}

function insertNodeRelativeToTarget(
  targetContainer: ModelNode,
  parentGroup: ModelNode,
  newNode: ModelNode,
  zone: DockZone,
): void {
  const children = parentGroup.children || [];
  const idx = children.indexOf(targetContainer);
  if (idx === -1) return;

  const desiredDirection =
    zone === DockZone.Left || zone === DockZone.Right
      ? DockDirection.ROW
      : DockDirection.COLUMN;
  const insertBefore = zone === DockZone.Left || zone === DockZone.Top;

  if (parentGroup.direction === desiredDirection) {
    const targetShare =
      targetContainer.sizePercentage ?? 100 / Math.max(1, children.length);
    const halfShare = Number((targetShare / 2).toFixed(2));
    targetContainer.sizePercentage = halfShare;
    newNode.sizePercentage = halfShare;
    children.splice(insertBefore ? idx : idx + 1, 0, newNode);
    return;
  }

  // Different axis: wrap targetContainer + newNode inside a nested group of desiredDirection
  const originalShare = targetContainer.sizePercentage ?? 100;
  targetContainer.sizePercentage = 50;
  newNode.sizePercentage = 50;

  const wrapperGroup: ModelNode = {
    id: generateUuid("grp"),
    type: DockNodeType.GROUP,
    direction: desiredDirection,
    width: targetContainer.width,
    minWidth: targetContainer.minWidth,
    minHeight: targetContainer.minHeight,
    sizePercentage: originalShare,
    children: insertBefore
      ? [newNode, targetContainer]
      : [targetContainer, newNode],
  };

  children[idx] = wrapperGroup;
}

/**
 * Adds a new panel directly into a specific container or layout target.
 */
export function addPanelToModel(
  model: Model,
  panel: ModelNodePanel,
  target?: {
    columnId?: string;
    containerId?: string;
    zone?: DockZone;
    index?: number;
    activate?: boolean;
  },
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): Model {
  const next = cloneModel(model);

  // Guard against duplicate panel IDs anywhere in the model tree
  const existingInModel = findPanel(next, panel.id);
  if (existingInModel) {
    if (target?.activate !== false) {
      existingInModel.container.activePanelId = existingInModel.panel.id;
    }
    return next;
  }

  const panelMinW = getPanelMinWidth(panel, config);
  const prefWidth = Math.max(
    panel.width || config.constraints.defaultPanelWidth,
    panelMinW,
  );

  // Empty layout or no target specified -> append new top-level column
  if (
    !next.columns ||
    next.columns.length === 0 ||
    !target ||
    (!target.columnId && !target.containerId)
  ) {
    const newContainer = createContainerForPanel(panel, prefWidth, 100, config);
    next.columns = [
      ...(next.columns || []),
      createColumnWithNode(newContainer, newContainer.width, config),
    ];
    return next;
  }

  const zone = target.zone || DockZone.Center;
  const targetFound = target.containerId
    ? findContainer(next, target.containerId)
    : null;

  if (targetFound) {
    const { container: targetContainer, parentGroup, column } = targetFound;

    if (zone === DockZone.Center) {
      const existingPanels = targetContainer.panels || [];
      const duplicatePanel = existingPanels.find((p) => p.id === panel.id);
      if (duplicatePanel) {
        if (target.activate !== false) {
          targetContainer.activePanelId = duplicatePanel.id;
        }
        return next;
      }

      const updatedPanel: ModelNodePanel = {
        ...panel,
        minWidth: panelMinW,
        minHeight: getPanelMinHeight(panel, config),
        width: targetContainer.width,
      };
      const nextPanels = [...existingPanels];
      if (
        typeof target.index === "number" &&
        target.index >= 0 &&
        target.index <= nextPanels.length
      ) {
        nextPanels.splice(target.index, 0, updatedPanel);
      } else {
        nextPanels.push(updatedPanel);
      }

      targetContainer.panels = nextPanels;
      if (target.activate !== false || !targetContainer.activePanelId) {
        targetContainer.activePanelId = updatedPanel.id;
      }
      normalizeColumnGeometry(column, config);
      return next;
    }

    const newContainer = createContainerForPanel(
      panel,
      targetContainer.width,
      50,
      config,
    );
    insertNodeRelativeToTarget(
      targetContainer,
      parentGroup,
      newContainer,
      zone,
    );
    normalizeColumnGeometry(column, config);
    return next;
  }

  // Fallback: append as new column
  const fallbackContainer = createContainerForPanel(
    panel,
    prefWidth,
    100,
    config,
  );
  next.columns.push(
    createColumnWithNode(fallbackContainer, fallbackContainer.width, config),
  );
  return next;
}

/**
 * Removes a container from the model by ID, unwraps single-child groups,
 * and rebalances remaining sibling percentages & dimensions.
 */
export function removeContainerFromModel(
  model: Model,
  containerId: string,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): Model {
  const next = cloneModel(model);
  const found = findContainer(next, containerId);
  if (!found) return next;

  const { parentGroup, indexInParent, column } = found;
  const children = parentGroup.children || [];
  children.splice(indexInParent, 1);
  scalePercentagesTo100(children);

  simplifyGroupTree(column, true);

  if (!column.children || column.children.length === 0) {
    next.columns = next.columns.filter((c) => c.id !== column.id);
    return next;
  }

  normalizeColumnGeometry(column, config);
  return next;
}

/**
 * Removes a panel from the model. When `removeEmptyContainer` is false,
 * preserves the container with `panels: []` so EmptyContainerState can render.
 */
export function removePanelFromModel(
  model: Model,
  columnId: string,
  containerId: string,
  panelId: string,
  options?: {
    removeEmptyContainer?: boolean;
    config?: DockConfig;
  },
): Model {
  const config = options?.config ?? DEFAULT_DOCK_CONFIG;
  const removeEmptyContainer =
    options?.removeEmptyContainer ?? config.behavior.removeEmptyContainerOnClose;

  const next = cloneModel(model);
  const found = findContainer(next, containerId);
  if (!found || found.column.id !== columnId) return next;

  const { container, parentGroup, indexInParent, column } = found;
  const panels = container.panels || [];
  const panelIdx = panels.findIndex((p) => p.id === panelId);
  if (panelIdx === -1) return next;

  panels.splice(panelIdx, 1);

  if (container.activePanelId === panelId) {
    container.activePanelId = panels[panelIdx]?.id ?? panels[0]?.id ?? "";
  }

  if (panels.length === 0) {
    if (removeEmptyContainer) {
      const siblings = parentGroup.children || [];
      siblings.splice(indexInParent, 1);
      scalePercentagesTo100(siblings);
      simplifyGroupTree(column, true);

      if (!column.children || column.children.length === 0) {
        next.columns = next.columns.filter((c) => c.id !== column.id);
        return next;
      }
    } else {
      container.minWidth = config.constraints.defaultContainerMinWidth;
      container.minHeight = config.constraints.defaultContainerMinHeight;
      container.maxWidth = undefined;
      container.maxHeight = undefined;
    }
  }

  normalizeColumnGeometry(column, config);
  return next;
}

/**
 * Selects the active panel tab inside a container.
 */
export function selectPanelInModel(
  model: Model,
  columnId: string,
  containerId: string,
  panelId: string,
): Model {
  const next = cloneModel(model);
  const found = findContainer(next, containerId);
  if (
    found &&
    found.column.id === columnId &&
    (found.container.panels || []).some((p) => p.id === panelId)
  ) {
    found.container.activePanelId = panelId;
  }
  return next;
}

/**
 * Docks an entire container into a target container or canvas start/end edge.
 */
export function dockContainerInModel(
  model: Model,
  sourceContainerId: string,
  targetType: ActiveDropTargetEntityType,
  targetContainerId: string,
  zone?: DockZone,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): Model {
  if (sourceContainerId === targetContainerId) return model;

  const sourceFound = findContainer(model, sourceContainerId);
  if (!sourceFound) return model;

  const sourceContainer = cloneNode(sourceFound.container);
  const sourceColWidth = sourceFound.container.width || sourceFound.column.width;

  // Case A: Dropped on Canvas Start or Canvas End -> new top-level column
  if (
    targetType === ActiveDropTargetEntityType.CANVAS_START ||
    targetType === ActiveDropTargetEntityType.CANVAS_END
  ) {
    const withoutSource = removeContainerFromModel(
      model,
      sourceContainerId,
      config,
    );
    const newCol = createColumnWithNode(sourceContainer, sourceColWidth, config);

    if (targetType === ActiveDropTargetEntityType.CANVAS_START) {
      withoutSource.columns.unshift(newCol);
    } else {
      withoutSource.columns.push(newCol);
    }
    return withoutSource;
  }

  // Case B: Remove source container first, then locate target in updated tree
  const withoutSource = removeContainerFromModel(
    model,
    sourceContainerId,
    config,
  );
  const targetFound = findContainer(withoutSource, targetContainerId);

  if (!targetFound) {
    withoutSource.columns.push(
      createColumnWithNode(sourceContainer, sourceColWidth, config),
    );
    return withoutSource;
  }

  const {
    container: targetContainer,
    parentGroup,
    column: targetColumn,
  } = targetFound;

  if (zone === DockZone.Center) {
    const targetPanels = targetContainer.panels || [];
    const existingPanelIds = new Set(targetPanels.map((p) => p.id));
    for (const p of sourceContainer.panels || []) {
      if (!existingPanelIds.has(p.id)) {
        targetPanels.push({
          ...p,
          minWidth: getPanelMinWidth(p, config),
          minHeight: getPanelMinHeight(p, config),
          width: targetContainer.width,
        });
      }
    }
    targetContainer.panels = targetPanels;
    if (sourceContainer.activePanelId) {
      targetContainer.activePanelId = sourceContainer.activePanelId;
    } else if (!targetContainer.activePanelId && targetPanels[0]) {
      targetContainer.activePanelId = targetPanels[0].id;
    }
    normalizeColumnGeometry(targetColumn, config);
    return withoutSource;
  }

  if (zone) {
    insertNodeRelativeToTarget(
      targetContainer,
      parentGroup,
      sourceContainer,
      zone,
    );
    normalizeColumnGeometry(targetColumn, config);
  }

  return withoutSource;
}

/**
 * Moves a single panel from its source container and docks it into a target container or canvas edge.
 */
export function dockPanelInModel(
  model: Model,
  sourcePanelId: string,
  targetType: ActiveDropTargetEntityType,
  targetContainerId: string,
  zone: DockZone,
  targetIndex?: number,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): Model {
  const found = findPanel(model, sourcePanelId);
  if (!found) return model;

  const panel: ModelNodePanel = {
    ...found.panel,
    minWidth: getPanelMinWidth(found.panel, config),
    minHeight: getPanelMinHeight(found.panel, config),
  };

  const sourcePanelsCount = (found.container.panels || []).length;

  // Prevent splitting a 1-panel container out onto itself (no-op)
  if (
    found.container.id === targetContainerId &&
    sourcePanelsCount <= 1 &&
    targetType !== ActiveDropTargetEntityType.CANVAS_START &&
    targetType !== ActiveDropTargetEntityType.CANVAS_END
  ) {
    return model;
  }

  // Case A: Dropped on Canvas Start or Canvas End -> new top-level column
  if (
    targetType === ActiveDropTargetEntityType.CANVAS_START ||
    targetType === ActiveDropTargetEntityType.CANVAS_END
  ) {
    const withoutPanel = removePanelFromModel(
      model,
      found.column.id,
      found.container.id,
      panel.id,
      {
        removeEmptyContainer: !config.behavior.keepEmptyContainerOnDragOut,
        config,
      },
    );
    const newContainer = createContainerForPanel(
      panel,
      panel.width || config.constraints.defaultPanelWidth,
      100,
      config,
    );
    const newCol = createColumnWithNode(
      newContainer,
      newContainer.width,
      config,
    );

    if (targetType === ActiveDropTargetEntityType.CANVAS_START) {
      withoutPanel.columns.unshift(newCol);
    } else {
      withoutPanel.columns.push(newCol);
    }
    return withoutPanel;
  }

  // Case B: Intra-container Tab Reordering
  if (found.container.id === targetContainerId && zone === DockZone.Center) {
    const next = cloneModel(model);
    const ctFound = findPanel(next, sourcePanelId);
    if (!ctFound) return model;

    const currentPanels = ctFound.container.panels || [];
    const curIdx = currentPanels.findIndex((p) => p.id === sourcePanelId);
    if (curIdx === -1) return model;

    if (targetType === ActiveDropTargetEntityType.TABSET) {
      const [movedPanel] = currentPanels.splice(curIdx, 1);
      currentPanels.push(movedPanel);
      ctFound.container.activePanelId = sourcePanelId;
      return next;
    }

    if (typeof targetIndex !== "number" || targetIndex === curIdx) {
      ctFound.container.activePanelId = sourcePanelId;
      return next;
    }

    const [movedPanel] = currentPanels.splice(curIdx, 1);
    const adjustedTargetIndex =
      curIdx < targetIndex ? targetIndex - 1 : targetIndex;
    const boundedIndex = Math.max(
      0,
      Math.min(currentPanels.length, adjustedTargetIndex),
    );
    currentPanels.splice(boundedIndex, 0, movedPanel);
    ctFound.container.activePanelId = sourcePanelId;
    return next;
  }

  // Case C: Cross-container movement or splitting
  const withoutPanel = removePanelFromModel(
    model,
    found.column.id,
    found.container.id,
    panel.id,
    {
      removeEmptyContainer: !config.behavior.keepEmptyContainerOnDragOut,
      config,
    },
  );

  const targetFound = findContainer(withoutPanel, targetContainerId);
  if (!targetFound) {
    return addPanelToModel(withoutPanel, panel, undefined, config);
  }

  const {
    container: targetContainer,
    parentGroup,
    column: targetColumn,
  } = targetFound;

  if (zone === DockZone.Center) {
    const targetPanels = targetContainer.panels || [];
    const updatedPanel: ModelNodePanel = {
      ...panel,
      width: targetContainer.width,
    };

    if (typeof targetIndex === "number" && targetIndex >= 0) {
      const boundedIndex = Math.max(
        0,
        Math.min(targetPanels.length, targetIndex),
      );
      targetPanels.splice(boundedIndex, 0, updatedPanel);
    } else {
      targetPanels.push(updatedPanel);
    }
    targetContainer.panels = targetPanels;
    targetContainer.activePanelId = updatedPanel.id;
    normalizeColumnGeometry(targetColumn, config);
    return withoutPanel;
  }

  const newContainer = createContainerForPanel(
    panel,
    targetContainer.width,
    50,
    config,
  );
  insertNodeRelativeToTarget(
    targetContainer,
    parentGroup,
    newContainer,
    zone,
  );
  normalizeColumnGeometry(targetColumn, config);
  return withoutPanel;
}
