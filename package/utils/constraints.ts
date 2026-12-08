import { DEFAULT_DOCK_CONFIG } from "../config/defaults";
import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { DockConfig } from "../types/config";
import {
  ActiveDragEntity,
  ActiveDropTargetEntity,
  DropValidationFailureReason,
  DropValidationResult,
} from "../types/docking";
import { Model, ModelNode } from "../types/model";
import {
  getNodeMinHeight,
  getNodeMinWidth,
  getPanelMinHeight,
  getPanelMinWidth,
} from "./geometry";
import { findContainer } from "./modelManager";

export interface DragEntityRequirements {
  minWidth: number;
  minHeight: number;
  preferredWidth: number;
}

/**
 * Extracts the constant/derived minimum width & height required by a dragged panel or container.
 */
export function getDraggedEntityRequirements(
  dragEntity: ActiveDragEntity,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): DragEntityRequirements {
  if (
    dragEntity.type === ActiveDragEntityType.CONTAINER &&
    dragEntity.container
  ) {
    return {
      minWidth: getNodeMinWidth(dragEntity.container, config),
      minHeight: getNodeMinHeight(dragEntity.container, config),
      preferredWidth:
        dragEntity.container.width || config.constraints.defaultPanelWidth,
    };
  }

  if (dragEntity.panel) {
    return {
      minWidth: getPanelMinWidth(dragEntity.panel, config),
      minHeight: getPanelMinHeight(dragEntity.panel, config),
      preferredWidth:
        dragEntity.panel.width || config.constraints.defaultPanelWidth,
    };
  }

  return {
    minWidth: config.constraints.defaultPanelMinWidth,
    minHeight: config.constraints.defaultPanelMinHeight,
    preferredWidth: config.constraints.defaultPanelWidth,
  };
}

function buildFailure(
  reason: DropValidationFailureReason,
  requiredMinWidth: number,
  requiredMinHeight: number,
  availableWidth: number,
  availableHeight: number,
  config: DockConfig,
): DropValidationResult {
  const message =
    reason === "too-small"
      ? config.labels.tooSmallAlert
      : reason === "too-narrow"
        ? config.labels.tooNarrowAlert
        : config.labels.tooShortAlert;

  return {
    isValid: false,
    reason,
    message,
    requiredMinWidth,
    requiredMinHeight,
    availableWidth,
    availableHeight,
  };
}

function checkDimensions(
  requiredMinWidth: number,
  requiredMinHeight: number,
  availableWidth: number,
  availableHeight: number,
  config: DockConfig,
): DropValidationResult {
  const widthTooSmall = requiredMinWidth > Math.round(availableWidth);
  const heightTooSmall = requiredMinHeight > Math.round(availableHeight);

  if (widthTooSmall && heightTooSmall) {
    return buildFailure(
      "too-small",
      requiredMinWidth,
      requiredMinHeight,
      availableWidth,
      availableHeight,
      config,
    );
  }
  if (widthTooSmall) {
    return buildFailure(
      "too-narrow",
      requiredMinWidth,
      requiredMinHeight,
      availableWidth,
      availableHeight,
      config,
    );
  }
  if (heightTooSmall) {
    return buildFailure(
      "too-short",
      requiredMinWidth,
      requiredMinHeight,
      availableWidth,
      availableHeight,
      config,
    );
  }

  return {
    isValid: true,
    requiredMinWidth,
    requiredMinHeight,
    availableWidth,
    availableHeight,
  };
}

/**
 * Checks whether a dragged container or panel fits inside the targeted droppable entity
 * using a 50/50 split check for vertical (Top/Bottom) and horizontal (Left/Right) splits.
 */
export function validateDropTarget(
  model: Model,
  dragEntity: ActiveDragEntity | null,
  dropTarget: ActiveDropTargetEntity | null,
  config: DockConfig = DEFAULT_DOCK_CONFIG,
): DropValidationResult | null {
  if (!dragEntity || !dropTarget) return null;

  const { minWidth: reqMinWidth, minHeight: reqMinHeight } =
    getDraggedEntityRequirements(dragEntity, config);

  const rectWidth = dropTarget.rect?.width ?? 0;
  const rectHeight = dropTarget.rect?.height ?? 0;

  // Canvas-start and Canvas-end create a new full-height top-level column.
  if (
    dropTarget.type === ActiveDropTargetEntityType.CANVAS_START ||
    dropTarget.type === ActiveDropTargetEntityType.CANVAS_END
  ) {
    if (rectHeight > 0 && reqMinHeight > Math.round(rectHeight)) {
      return buildFailure(
        "too-short",
        reqMinWidth,
        reqMinHeight,
        rectWidth || reqMinWidth,
        rectHeight,
        config,
      );
    }

    return {
      isValid: true,
      requiredMinWidth: reqMinWidth,
      requiredMinHeight: reqMinHeight,
      availableWidth: rectWidth || reqMinWidth,
      availableHeight: rectHeight || reqMinHeight,
    };
  }

  const targetFound = dropTarget.containerId
    ? findContainer(model, dropTarget.containerId)
    : null;
  const targetContainer: ModelNode | undefined = targetFound?.container;

  const availWidth =
    rectWidth > 0 ? rectWidth : (targetContainer?.width ?? reqMinWidth);
  const availHeight = rectHeight > 0 ? rectHeight : reqMinHeight;

  // Intra-container center tab reorder or 1-panel self-drop (no-op) is valid.
  if (
    dragEntity.type === ActiveDragEntityType.PANEL &&
    dragEntity.containerId === dropTarget.containerId &&
    (dropTarget.zone === DockZone.Center ||
      (targetContainer?.panels?.length ?? 0) <= 1)
  ) {
    return {
      isValid: true,
      requiredMinWidth: reqMinWidth,
      requiredMinHeight: reqMinHeight,
      availableWidth: availWidth,
      availableHeight: availHeight,
    };
  }

  // Dropping a container onto itself is ignored.
  if (
    dragEntity.type === ActiveDragEntityType.CONTAINER &&
    dragEntity.containerId === dropTarget.containerId
  ) {
    return {
      isValid: true,
      requiredMinWidth: reqMinWidth,
      requiredMinHeight: reqMinHeight,
      availableWidth: availWidth,
      availableHeight: availHeight,
    };
  }

  const zone = dropTarget.zone ?? DockZone.Center;
  const gutter = config.splitterSize;
  const hasExistingPanels = Boolean(
    targetContainer?.panels && targetContainer.panels.length > 0,
  );

  // Left / Right splits ONLY the target container horizontally into a 50/50 row.
  if (zone === DockZone.Left || zone === DockZone.Right) {
    const splitWidth = Math.max(0, (availWidth - gutter) / 2);

    const dragCheck = checkDimensions(
      reqMinWidth,
      reqMinHeight,
      splitWidth,
      availHeight,
      config,
    );
    if (!dragCheck.isValid) {
      return dragCheck;
    }

    if (targetContainer && hasExistingPanels) {
      const existingMinW = getNodeMinWidth(targetContainer, config);
      const existingMinH = getNodeMinHeight(targetContainer, config);
      const existingCheck = checkDimensions(
        existingMinW,
        existingMinH,
        splitWidth,
        availHeight,
        config,
      );
      if (!existingCheck.isValid) {
        return existingCheck;
      }
    }

    return dragCheck;
  }

  // Top / Bottom splits the target container vertically into a 50/50 column.
  if (zone === DockZone.Top || zone === DockZone.Bottom) {
    const splitHeight = Math.max(0, (availHeight - gutter) / 2);

    const dragCheck = checkDimensions(
      reqMinWidth,
      reqMinHeight,
      availWidth,
      splitHeight,
      config,
    );
    if (!dragCheck.isValid) {
      return dragCheck;
    }

    if (targetContainer && hasExistingPanels) {
      const existingMinW = getNodeMinWidth(targetContainer, config);
      const existingMinH = getNodeMinHeight(targetContainer, config);
      const existingCheck = checkDimensions(
        existingMinW,
        existingMinH,
        availWidth,
        splitHeight,
        config,
      );
      if (!existingCheck.isValid) {
        return existingCheck;
      }
    }

    return dragCheck;
  }

  // Center / TAB / TABSET: dragged entity shares the target container's dimensions.
  return checkDimensions(
    reqMinWidth,
    reqMinHeight,
    availWidth,
    availHeight,
    config,
  );
}
