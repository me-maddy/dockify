"use client";

import React, { useCallback, useRef } from "react";
import { useDroppable } from "@dnd-kit/core";
import { ModelNode } from "../types/model";
import { useDocking } from "../hooks";
import styles from "../styles/DockContainer.module.css";
import commonStyles from "../styles/Common.module.css";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { DockDropOverlay } from "./DockDropOverlay";
import DockTabStrip from "./DockTabStrip";
import EmptyContainerState from "./EmptyContainerState";
import { ContainerResizeHandles } from "./ContainerResizeHandles";
import { getNodeMinWidth } from "../utils/geometry";

interface DockContainerViewProps {
  column: ModelNode;
  container: ModelNode;
  hasMaximizedContainer: boolean;
}

const DockContainerView: React.FC<DockContainerViewProps> = ({
  column,
  container,
  hasMaximizedContainer,
}) => {
  const {
    maximizedContainerId,
    activeDragEntity,
    activeDropTargetEntity,
    factory,
    config,
  } = useDocking();

  const containerRef = useRef<HTMLDivElement | null>(null);

  const isMaximized = maximizedContainerId === container.id;
  const panels = container.panels || [];
  const isEmpty = panels.length === 0;
  const activePanelId = container.activePanelId || panels[0]?.id || "";

  const { setNodeRef } = useDroppable({
    id: container.id,
    data: {
      type: ActiveDropTargetEntityType.CONTAINER,
      columnId: column.id,
      containerId: container.id,
      isEmpty,
    },
  });

  const setCombinedRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      setNodeRef(node);
    },
    [setNodeRef],
  );

  if (hasMaximizedContainer && !isMaximized) {
    return <div className={commonStyles.hidden} aria-hidden="true" />;
  }

  const isThisContainerTarget =
    activeDropTargetEntity?.containerId === container.id;
  const validation = isThisContainerTarget
    ? activeDropTargetEntity?.validation
    : undefined;

  const isDraggingSelfContainer =
    activeDragEntity?.type === ActiveDragEntityType.CONTAINER &&
    activeDragEntity.containerId === container.id;
  const isDraggingSoleSelfPanel =
    activeDragEntity?.type === ActiveDragEntityType.PANEL &&
    activeDragEntity.containerId === container.id &&
    panels.length <= 1;

  const isInvalidDrop = Boolean(
    isThisContainerTarget &&
      !isDraggingSelfContainer &&
      !isDraggingSoleSelfPanel &&
      validation &&
      !validation.isValid,
  );

  const isTabBarTarget =
    isThisContainerTarget &&
    (activeDropTargetEntity?.type === ActiveDropTargetEntityType.TAB ||
      activeDropTargetEntity?.type === ActiveDropTargetEntityType.TABSET);

  // Only show the container overlay for container-body targets, empty containers, or invalid-size alerts
  const showDropOverlay =
    isThisContainerTarget &&
    !isDraggingSelfContainer &&
    !isDraggingSoleSelfPanel &&
    (isInvalidDrop ||
      ((!isTabBarTarget || isEmpty) && Boolean(activeDropTargetEntity?.zone)));

  const derivedMinWidth = getNodeMinWidth(container, config);

  const style: React.CSSProperties = isMaximized
    ? { height: "100%", width: "100%", flex: "1 1 0%" }
    : {
        flex: `${container.sizePercentage ?? 100} 1 0%`,
        minWidth: `${derivedMinWidth}px`,
        minHeight: 0,
        maxWidth: container.maxWidth ? `${container.maxWidth}px` : undefined,
      };

  return (
    <div
      ref={setCombinedRef}
      data-dockify-node-id={container.id}
      className={`${styles.container} ${isInvalidDrop ? styles.invalidTarget : ""} ${
        isDraggingSelfContainer ? styles.dragSource : ""
      }`}
      style={style}
    >
      <ContainerResizeHandles
        containerId={container.id}
        containerRef={containerRef}
        disabled={isMaximized || Boolean(activeDragEntity)}
      />

      {showDropOverlay && (
        <DockDropOverlay
          zone={activeDropTargetEntity?.zone}
          validation={validation}
        />
      )}

      <DockTabStrip
        panels={panels}
        activePanelId={activePanelId}
        columnId={column.id}
        containerId={container.id}
        isMaximized={isMaximized}
        container={container}
      />

      <div className={styles.panelBody}>
        {isEmpty ? (
          <EmptyContainerState
            columnId={column.id}
            containerId={container.id}
          />
        ) : (
          panels.map((panel) => {
            const isActive = panel.id === activePanelId;

            return (
              <div
                key={panel.id}
                className={isActive ? styles.panelActive : styles.panelHidden}
              >
                {factory(panel.component, panel)}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default DockContainerView;
