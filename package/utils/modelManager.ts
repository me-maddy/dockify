import { DockZone } from "../enums/dock";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";
import { Model, ModelNodeColumn, ModelNodeContainer, ModelNodePanel } from "../types/model";
import { getColumnActualWidth, getColumnMinWidth } from "./geometry";

function generateUuid(): string {
  return (
    "d_" +
    Math.random().toString(36).substring(2, 9) +
    "_" +
    Date.now().toString(36)
  );
}

/**
 * Deep clones a DockModel structure to ensure pure immutability.
 */
export function cloneModel(model: Model): Model {
  return JSON.parse(JSON.stringify(model));
}

/**
 * Finds a container by columnID and containerID anywhere in the layout tree.
 */
export function findContainer(
  model: Model,
  containerId: string,
): {
  container: ModelNodeContainer;
  column: ModelNodeColumn;
  columnIndex: number;
  containerIndex: number;
} | null {
  if (!model?.columns) return null;

  for (let cIdx = 0; cIdx < model.columns.length; cIdx++) {
    const col = model.columns[cIdx];
    if (!col.containers) return null;
    for (let ctIdx = 0; ctIdx < col.containers.length; ctIdx++) {
      const container = col.containers[ctIdx];
      if (container.id === containerId) {
        return {
          container,
          column: col,
          columnIndex: cIdx,
          containerIndex: ctIdx,
        };
      }
    }
  }
  return null;
}

/**
 * Finds a panel by ID anywhere in the layout tree.
 */
export function findPanel(
  model: Model,
  panelId: string,
): { panel: ModelNodePanel; container: ModelNodeContainer; column: ModelNodeColumn; columnIndex: number; containerIndex: number; panelIndex: number } | null {
  if (!model?.columns) return null;

  for (let cIdx = 0; cIdx < model.columns.length; cIdx++) {
    const col = model.columns[cIdx];
    if (!col.containers) continue;

    for (let ctIdx = 0; ctIdx < col.containers.length; ctIdx++) {
      const container = col.containers[ctIdx];
      if (!container.panels) continue;

      for (let pIdx = 0; pIdx < container.panels.length; pIdx++) {
        const panel = container.panels[pIdx];
        if (panel.id === panelId) {
          return {
            panel,
            container,
            column: col,
            columnIndex: cIdx,
            containerIndex: ctIdx,
            panelIndex: pIdx,
          };
        }
      }
    }
  }

  return null;
}

/**
 * Adds a new panel to the layout according to the specified target and dock zone.
 */
export function addPanelToModel(
  model: Model,
  panel: ModelNodePanel,
  target?: { columnId?: string; containerId?: string; zone?: DockZone },
): Model {
  const next = cloneModel(model);
  const prefWidth = panel.width;

  // Case 1: Empty layout or no target specified -> append new column
  if (!next.columns || next.columns.length === 0 || !target || (!target.columnId && !target.containerId)) {
    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: panel.width || prefWidth,
      minWidth: panel.minWidth || 280,
      containers: [
        {
          id: generateUuid(),
          activePanelId: panel.id,
          panels: [panel],
          width: panel.width,
          minWidth: panel.minWidth,
          maxWidth: panel.maxWidth,
          heightPercentage: panel.heightPercentage,
          minHeightPercentage: panel.minHeightPercentage
        },
      ],
    };
    next.columns = [...(next.columns || []), newCol];
    return next;
  }

  const zone = target.zone || DockZone.Right;
  const targetColIdx = next.columns.findIndex((c) => c.id === target.columnId);

  // Case 2: Docking to the left or right of a column -> insert new column
  if (zone === DockZone.Left || zone === DockZone.Right) {
    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: panel.width || prefWidth,
      minWidth: panel.minWidth,
      containers: [
        {
          id: generateUuid(),
          activePanelId: panel.id,
          panels: [panel],
          width: panel.width,
          minWidth: panel.minWidth,
          maxWidth: panel.maxWidth,
          heightPercentage: panel.heightPercentage,
          minHeightPercentage: panel.minHeightPercentage,
        },
      ],
    };

    const insertIdx = targetColIdx === -1
      ? next.columns.length
      : zone === DockZone.Left ? targetColIdx : targetColIdx + 1;

    next.columns.splice(insertIdx, 0, newCol);
    return next;
  }

  // Case 3: Docking inside an existing column (center = tab, top/bottom = vertical split)
  if (targetColIdx !== -1) {
    const col = next.columns[targetColIdx];
    let targetContainer = col.containers.find((ct) => ct.id === target.containerId) || col.containers[0];

    if (zone === DockZone.Center && targetContainer) {
      // Add as a tab
      targetContainer.panels.push(panel);
      targetContainer.activePanelId = panel.id;
      return next;
    }

    if ((zone === DockZone.Top || zone === DockZone.Bottom) && targetContainer) {
      // Split column vertically
      const newContainer: ModelNodeContainer = {
        id: generateUuid(),
        activePanelId: panel.id,
        panels: [panel],
        heightPercentage: 50,
        width: targetContainer.width,
        maxWidth: targetContainer.maxWidth,
        minWidth: targetContainer.minWidth,
        minHeightPercentage: panel.minHeightPercentage
      };
      targetContainer.heightPercentage = 50;

      const ctIdx = col.containers.indexOf(targetContainer);
      if (zone === DockZone.Top) {
        col.containers.splice(ctIdx, 0, newContainer);
      } else {
        col.containers.splice(ctIdx + 1, 0, newContainer);
      }
      return next;
    }
  }

  // Fallback: append as new column
  const fallbackCol: ModelNodeColumn = {
    id: generateUuid(),
    width: prefWidth,
    minWidth: panel.minWidth,
    containers: [
      {
        id: generateUuid(),
        activePanelId: panel.id,
        panels: [panel],
        heightPercentage: panel.heightPercentage,
        width: panel.width,
        maxWidth: panel.maxWidth,
        minWidth: panel.minWidth,
        minHeightPercentage: panel.minHeightPercentage
      },
    ],
  };
  next.columns.push(fallbackCol);
  return next;
}

/**
 * Removes a container from the layout by columnID and containerID.
 */
export function removeContainerFromLayout(
  model: Model,
  columnId: string,
  containerId: string,
): Model {
  const next = cloneModel(model);

  for (const col of next.columns) {
    if (col.id === columnId) {
      const ctIdx = col.containers.findIndex((ct) => ct.id === containerId);
      if (ctIdx !== -1) {
        col.containers.splice(ctIdx, 1);
        // if container is removed, remove the column
        if (col.containers.length === 0) {
          next.columns = next.columns.filter((c) => c.id !== col.id);
        }

        col.width = getColumnActualWidth(col);
        col.minWidth = getColumnMinWidth(col);
      }
    }
  }

  return next;
}

/**
 * Removes a container from the model by ID.
 */
export function removeContainerFromModel(
  model: Model,
  containerId: string,
): Model {
  const next = cloneModel(model);
  for (const col of next.columns) {
    const ctIdx = col.containers.findIndex((ct) => ct.id === containerId);
    if (ctIdx !== -1) {
      col.containers.splice(ctIdx, 1);
      // if container is removed, remove the column
      if (col.containers.length === 0) {
        next.columns = next.columns.filter((c) => c.id !== col.id);
      }
    }
  }
  return next;
}

/**
 * remove a panel from the model by column Id, container Id, and panel Id.
 */
export function removePanelFromModel(
  model: Model,
  columnId: string,
  containerId: string,
  panelId: string,
): Model {
  const next = cloneModel(model);
  for (const col of next.columns) {
    if (col.id === columnId) {
      const ctIdx = col.containers.findIndex((ct) => ct.id === containerId);
      if (ctIdx !== -1) {
        const panelIdx = col.containers[ctIdx].panels.findIndex(
          (p) => p.id === panelId,
        );
        if (panelIdx !== -1) {
          col.containers[ctIdx].panels.splice(panelIdx, 1);
          if (col.containers[ctIdx].activePanelId === panelId) {
            // if the active panel is being removed, set the active panel to the another panel in the container
            col.containers[ctIdx].activePanelId =
              col.containers[ctIdx].panels.length > 0
                ? col.containers[ctIdx].panels[panelIdx]?.id
                : "";
          }
        }
      }
    }
  }
  return next;
}

/**
 * Select a panel in the model by column Id, container Id, and panel Id.
 */
export function selectPanelInModel(
  model: Model,
  columnId: string,
  containerId: string,
  panelId: string,
): Model {
  const next = cloneModel(model);
  for (const col of next.columns) {
    if (col.id === columnId) {
      const ctIdx = col.containers.findIndex((ct) => ct.id === containerId);
      if (ctIdx !== -1) {
        if (col.containers[ctIdx].panels.some((p) => p.id === panelId)) {
          col.containers[ctIdx].activePanelId = panelId;
        }
      }
    }
  }
  return next;
}

/**
 * dock an entire container into a target container or canvas end
 */
export function dockContainerInModel(
  model: Model,
  sourceColumnId: string,
  sourceContainerId: string,
  targetType: ActiveDropTargetEntityType,
  targetContainerId: string,
  zone?: DockZone,
): Model {
  // Cannot drop on itself
  if (sourceContainerId === targetContainerId) return model;

  const sourceFound = findContainer(model, sourceContainerId);
  if (!sourceFound) return model;

  const sourceContainer = sourceFound.container;
  const sourceCol = sourceFound.column;

  // Case A: Dropped at canvas end -> extract from source and append as new column at the end
  if (targetType === ActiveDropTargetEntityType.CANVAS_END) {
    const withoutSource = removeContainerFromLayout(
      model,
      sourceColumnId,
      sourceContainerId,
    );

    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: sourceCol.width,
      minWidth: sourceCol.minWidth,
      containers: [{ ...sourceContainer, heightPercentage: 100 }],
    };
    withoutSource.columns.push(newCol);
    return withoutSource;
  }

  // Case B: Same column vertical reordering (Top / Bottom)
  if (
    (zone === DockZone.Top || zone === DockZone.Bottom) &&
    sourceCol.containers.some(ct => ct.id === targetContainerId)
  ) {
    const next = cloneModel(model);
    const col = next.columns.find((c) => c.id === sourceColumnId);
    if (!col || col.containers.length < 2) return model;

    const sourceIdx = col.containers.findIndex(
      (c) => c.id === sourceContainerId,
    );
    const targetIdx = col.containers.findIndex(
      (c) => c.id === targetContainerId,
    );
    if (sourceIdx === -1 || targetIdx === -1) return model;

    // Remove source container
    const [source] = col.containers.splice(sourceIdx, 1);

    // Insert source at target's original position
    col.containers.splice(targetIdx, 0, source);

    return next;
  }

  // Case C: Cross-column or cross-container movement
  // Step 1: Remove source container from layout
  const withoutSource = removeContainerFromLayout(
    model,
    sourceColumnId,
    sourceContainerId,
  );

  // Step 2: Locate target container in updated layout
  const targetFound = findContainer(
    withoutSource,
    targetContainerId,
  );
  if (!targetFound) {
    // Fallback: append to canvas end
    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: sourceCol.width,
      minWidth: sourceCol.minWidth,
      containers: [{ ...sourceContainer, heightPercentage: 100 }],
    };
    withoutSource.columns.push(newCol);
    return withoutSource;
  }

  const {
    container: targetContainer,
    column: targetCol,
    columnIndex: targetColIdx,
  } = targetFound;

  // Step 3: Apply docking
  if (zone === DockZone.Center) {
    // Tab merging: append all panels from source container to target container
    const existingPanelIds = new Set(targetContainer.panels.map((p) => p.id));
    for (const p of sourceContainer.panels) {
      if (!existingPanelIds.has(p.id)) {
        targetContainer.panels.push(p);
      }
    }
    if (sourceContainer.activePanelId) {
      targetContainer.activePanelId = sourceContainer.activePanelId;
    }
    return withoutSource;
  }

  if (zone === DockZone.Top || zone === DockZone.Bottom) {
    // Vertical split inside target column

    const insertedContainer: ModelNodeContainer = { ...sourceContainer }
    const ctIdx = targetCol.containers.indexOf(targetContainer);
    if (zone === DockZone.Top) {
      targetCol.containers.splice(ctIdx, 0, insertedContainer);
    } else {
      targetCol.containers.splice(ctIdx + 1, 0, insertedContainer);
    }
    return withoutSource;
  }

  if (zone === DockZone.Left || zone === DockZone.Right) {
    // Column insertion
    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: sourceCol.width,
      minWidth: sourceCol.minWidth,
      containers: [
        {
          ...sourceContainer,
        },
      ],
    };

    const insertIdx = zone === DockZone.Left ? targetColIdx : targetColIdx + 1;
    withoutSource.columns.splice(insertIdx, 0, newCol);
    return withoutSource;
  }

  return withoutSource;
}

/**
 * Moves a panel from its source container and docks it into a target container with a specific DockZone.
 * Supports intra-container tab reordering, cross-container tab moving, vertical splitting,
 * column insertion, and canvas-end column appending.
 */
export function dockPanelInModel(
  model: Model,
  sourceColumnId: string,
  sourceContainerId: string,
  sourcePanelId: string,
  targetType: ActiveDropTargetEntityType,
  targetContainerId: string,
  zone: DockZone,
  targetIndex?: number,
): Model {
  const found = findPanel(model, sourcePanelId);
  if (!found) return model;

  const panel = found.panel;

  // Case A: Dropped at canvas end -> extract from source and append as new column at the end
  if (targetType === ActiveDropTargetEntityType.CANVAS_END) {
    const withoutPanel = removePanelFromModel(model, found.column.id, found.container.id, panel.id);
    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: panel.width,
      minWidth: panel.minWidth,
      containers: [
        {
          id: generateUuid(),
          activePanelId: panel.id,
          panels: [panel],
          width: panel.width,
          minWidth: panel.minWidth,
          maxWidth: panel.maxWidth,
          heightPercentage: panel.heightPercentage,
          minHeightPercentage: panel.minHeightPercentage,
        },
      ],
    };
    withoutPanel.columns.push(newCol);
    return withoutPanel;
  }

  // Case B: Intra-container Tab Reordering (same container, center dock)
  if (found.container.id === targetContainerId && zone === DockZone.Center) {
    const next = cloneModel(model);
    const ctFound = findPanel(next, sourcePanelId);
    if (!ctFound) return model;

    const currentPanels = ctFound.container.panels;
    const curIdx = currentPanels.findIndex((p) => p.id === sourcePanelId);
    if (curIdx === -1) return model;

    if (targetType === ActiveDropTargetEntityType.TABSET) {
      const [movedPanel] = currentPanels.splice(curIdx, 1);
      currentPanels.push(movedPanel);
      ctFound.container.activePanelId = sourcePanelId;
      return next;
    }

    // If no targetIndex or same index, just select it
    if (typeof targetIndex !== "number" || targetIndex === curIdx) {
      ctFound.container.activePanelId = sourcePanelId;
      return next;
    }

    const [movedPanel] = currentPanels.splice(curIdx, 1);
    const adjustedTargetIndex = curIdx < targetIndex ? targetIndex - 1 : targetIndex;
    const boundedIndex = Math.max(0, Math.min(currentPanels.length, adjustedTargetIndex));
    currentPanels.splice(boundedIndex, 0, movedPanel);
    ctFound.container.activePanelId = sourcePanelId;
    return next;
  }

  // Case C: Cross-container movement or splitting
  // Step 1: Remove panel from source
  const withoutPanel = removePanelFromModel(model, found.column.id, found.container.id, panel.id);

  // Step 2: Locate target container in updated layout
  let targetCol: ModelNodeColumn | null = null;
  let targetContainer: ModelNodeContainer | null = null;
  let targetColIdx = -1;

  for (let cIdx = 0; cIdx < withoutPanel.columns.length; cIdx++) {
    const col = withoutPanel.columns[cIdx];
    const ct = col.containers.find((c) => c.id === targetContainerId);
    if (ct) {
      targetCol = col;
      targetContainer = ct;
      targetColIdx = cIdx;
      break;
    }
  }

  // If target not found (e.g. was cleaned up), append to right
  if (!targetCol || !targetContainer || targetColIdx === -1) {
    return addPanelToModel(withoutPanel, panel);
  }

  // Step 3: Apply docking
  if (zone === DockZone.Center) {
    // Tab grouping into destination container
    if (typeof targetIndex === "number" && targetIndex >= 0) {
      const boundedIndex = Math.max(0, Math.min(targetContainer.panels.length, targetIndex));
      targetContainer.panels.splice(boundedIndex, 0, panel);
    } else {
      targetContainer.panels.push(panel);
    }
    targetContainer.activePanelId = panel.id;
    return withoutPanel;
  }

  if (zone === DockZone.Top || zone === DockZone.Bottom) {
    // Vertical split inside column
    const newCt: ModelNodeContainer = {
      id: generateUuid(),
      activePanelId: panel.id,
      panels: [panel],
      heightPercentage: 50,
      width: targetContainer.width,
      maxWidth: targetContainer.maxWidth,
      minWidth: targetContainer.minWidth,
      minHeightPercentage: panel.minHeightPercentage,
    };
    targetContainer.heightPercentage = 50;

    const ctIdx = targetCol.containers.indexOf(targetContainer);
    if (zone === DockZone.Top) {
      targetCol.containers.splice(ctIdx, 0, newCt);
    } else {
      targetCol.containers.splice(ctIdx + 1, 0, newCt);
    }
    return withoutPanel;
  }

  if (zone === DockZone.Left || zone === DockZone.Right) {
    // Column insertion
    const newCol: ModelNodeColumn = {
      id: generateUuid(),
      width: panel.width,
      minWidth: panel.minWidth,
      containers: [
        {
          id: generateUuid(),
          activePanelId: panel.id,
          panels: [panel],
          heightPercentage: panel.heightPercentage,
          width: panel.width,
          maxWidth: panel.maxWidth,
          minWidth: panel.minWidth,
          minHeightPercentage: panel.minHeightPercentage,
        },
      ],
    };

    const insertIdx = zone === DockZone.Left ? targetColIdx : targetColIdx + 1;
    withoutPanel.columns.splice(insertIdx, 0, newCol);
    return withoutPanel;
  }

  return withoutPanel;
}
