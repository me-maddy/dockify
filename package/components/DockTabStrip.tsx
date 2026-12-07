"use client";

import React, { useCallback } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ModelNode, ModelNodePanel } from "../types/model";
import { useDocking } from "../hooks";
import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import styles from "../styles/DockTabStrip.module.css";
import { ActiveDragEntity } from "../types/docking";
import { DraggableTab } from "./DraggableTab";

interface DockTabStripProps {
  panels: ModelNodePanel[];
  activePanelId: string;
  columnId: string;
  containerId: string;
  isMaximized: boolean;
  container: ModelNode;
}

const DockTabStrip: React.FC<DockTabStripProps> = ({
  panels,
  activePanelId,
  columnId,
  containerId,
  isMaximized,
  container,
}) => {
  const {
    activeDragEntity,
    activeDropTargetEntity,
    toggleMaximizedContainer,
    handleOnCloseContainer,
  } = useDocking();

  const isDraggingSelfContainer =
    activeDragEntity?.type === ActiveDragEntityType.CONTAINER &&
    activeDragEntity.containerId === containerId;
  const isDraggingSoleSelfPanel =
    activeDragEntity?.type === ActiveDragEntityType.PANEL &&
    activeDragEntity.containerId === containerId &&
    panels.length <= 1;

  const isTabBarDropActive =
    !isDraggingSelfContainer &&
    !isDraggingSoleSelfPanel &&
    activeDropTargetEntity?.containerId === containerId &&
    (activeDropTargetEntity?.type === ActiveDropTargetEntityType.TAB ||
      activeDropTargetEntity?.type === ActiveDropTargetEntityType.TABSET) &&
    activeDropTargetEntity?.zone === DockZone.Center &&
    activeDropTargetEntity?.validation?.isValid !== false;

  const targetIdx = isTabBarDropActive
    ? activeDropTargetEntity.type === ActiveDropTargetEntityType.TABSET
      ? panels.length
      : activeDropTargetEntity.index
    : undefined;

  const {
    attributes: containerDragAttributes,
    listeners: containerDragListeners,
    setNodeRef: setContainerDraggableRef,
    isDragging: isContainerDragging,
  } = useDraggable({
    id: `container-${containerId}`,
    data: {
      type: ActiveDragEntityType.CONTAINER,
      containerId,
      columnId,
      container,
    } satisfies ActiveDragEntity,
  });

  const { setNodeRef: setDroppableRef } = useDroppable({
    id: `tab-drop-${containerId}`,
    data: {
      type: ActiveDropTargetEntityType.TABSET,
      columnId,
      containerId,
    },
  });

  const setCombinedRef = useCallback(
    (node: HTMLElement | null) => {
      setContainerDraggableRef(node);
      setDroppableRef(node);
    },
    [setContainerDraggableRef, setDroppableRef],
  );

  return (
    <div
      className={`${styles.tabStrip} ${isContainerDragging ? styles.dragging : ""} ${
        isTabBarDropActive && panels.length > 0 ? styles.dropTargetStrip : ""
      }`}
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget && toggleMaximizedContainer) {
          toggleMaximizedContainer(containerId);
        }
      }}
      ref={setCombinedRef}
    >
      <div className={styles.dragHandleWrap}>
        <button
          type="button"
          className={styles.dragHandle}
          title="Drag container"
          {...containerDragAttributes}
          {...containerDragListeners}
        >
          <svg
            className={styles.gripIcon}
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <circle cx="5.2" cy="3.5" r="1.1" />
            <circle cx="10.8" cy="3.5" r="1.1" />
            <circle cx="5.2" cy="8" r="1.1" />
            <circle cx="10.8" cy="8" r="1.1" />
            <circle cx="5.2" cy="12.5" r="1.1" />
            <circle cx="10.8" cy="12.5" r="1.1" />
          </svg>
        </button>
      </div>

      <div className={styles.tabsScroller} role="tablist">
        {panels.length === 0 ? (
          <span className={styles.emptySlotBadge}>Empty Slot</span>
        ) : (
          panels.map((panel, idx) => {
            const isSelected = panel.id === activePanelId;
            const isDropIndicatorBefore = targetIdx === idx;
            const isDropIndicatorAfter =
              targetIdx === idx + 1 && idx === panels.length - 1;

            return (
              <DraggableTab
                key={panel.id}
                panel={panel}
                index={idx}
                columnId={columnId}
                containerId={containerId}
                isSelected={isSelected}
                isDropIndicatorBefore={isDropIndicatorBefore}
                isDropIndicatorAfter={isDropIndicatorAfter}
              />
            );
          })
        )}

        {/* Empty space filler for container dragging */}
        <div
          className={styles.emptyDragSpace}
          title="Drag container (double-click to maximize)"
          onDoubleClick={(e) => {
            e.stopPropagation();
            toggleMaximizedContainer?.(containerId);
          }}
          {...containerDragAttributes}
          {...containerDragListeners}
        />
      </div>

      <div className={styles.actionsDivider} aria-hidden="true" />

      {/* Container action buttons */}
      <div
        className={styles.actions}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {toggleMaximizedContainer && (
          <button
            type="button"
            className={`${styles.actionButton} ${isMaximized ? styles.actionButtonActive : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleMaximizedContainer(containerId);
            }}
            title={isMaximized ? "Restore container" : "Maximize container"}
          >
            {isMaximized ? (
              <svg
                className={styles.actionIcon}
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path d="M5.5 2H2v3.5M10.5 2H14v3.5M2 10.5V14h3.5M14 10.5V14h-3.5" />
              </svg>
            ) : (
              <svg
                className={styles.actionIcon}
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />
              </svg>
            )}
          </button>
        )}
        {handleOnCloseContainer && (
          <button
            type="button"
            className={`${styles.actionButton} ${styles.closeContainerButton}`}
            onClick={(e) => {
              e.stopPropagation();
              handleOnCloseContainer(containerId);
            }}
            title="Close container"
          >
            <svg
              className={styles.actionIcon}
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default DockTabStrip;
