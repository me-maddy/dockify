import { DockZone } from "../enums/dock";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";
import { Model, ModelNodeColumn, ModelNodeContainer } from "../types/model";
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
  columnId: string,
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
    if (col.id === columnId) {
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
  }
  return null;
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
export function dockContainerInLayout(
  model: Model,
  sourceColumnId: string,
  sourceContainerId: string,
  targetType: ActiveDropTargetEntityType,
  targetColumnId: string,
  targetContainerId: string,
  zone: DockZone,
): Model {
  // Cannot drop on itself
  if (sourceContainerId === targetContainerId) return model;

  const sourceFound = findContainer(model, sourceColumnId, sourceContainerId);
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
    sourceColumnId === targetColumnId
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
    targetColumnId,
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

  if(zone === DockZone.Top || zone === DockZone.Bottom){
    // Vertical split inside target column

    const insertedContainer: ModelNodeContainer = {...sourceContainer}
  }

  return model;
}
