import React, { useCallback } from "react";
import { ModelNodeContainer, ModelNodePanel } from "../types/model";
import { useDocking } from "../hooks";
import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import styles from "../styles/DockTabStrip.module.css";
import { ActiveDragEntity } from "../types/docking";

interface DockTabStripProps {
  panels: ModelNodePanel[];
  activePanelId: string;
  columnId: string;
  containerId: string;
  isMaximized: boolean;
  container: ModelNodeContainer;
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
    activeDropTargetEntity,
    toggleMaximizedContainer,
    handleOnCloseContainer,
  } = useDocking();
  const isTargetContainer =
    activeDropTargetEntity?.containerId === containerId &&
    activeDropTargetEntity?.zone === DockZone.Center;
  const targetIdx = isTargetContainer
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
      container: container,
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
      className={`${styles.tabStrip} ${isContainerDragging ? styles.dragging : ""}`}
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
            <circle cx="5" cy="3" r="1" />
            <circle cx="11" cy="3" r="1" />
            <circle cx="5" cy="8" r="1" />
            <circle cx="11" cy="8" r="1" />
            <circle cx="5" cy="13" r="1" />
            <circle cx="11" cy="13" r="1" />
          </svg>
        </button>
      </div>
      <div className={styles.tabsScroller}>
        {panels.map((panel, idx) => {
          const isSelected = panel.id === activePanelId;
          const isDropIndicatorBefore = targetIdx === idx;
          const isDropIndicatorAfter =
            targetIdx === idx + 1 && idx === panels.length - 1;

          return (
            <div
              key={panel.id}
              className={`${styles.tab} ${isSelected ? styles.selectedTab : ""} ${
                isDropIndicatorBefore ? styles.dropBefore : ""
              } ${isDropIndicatorAfter ? styles.dropAfter : ""}`}
            >
              {panel.title}
            </div>
          );
        })}
        {/* Empty space filler for container dragging */}
        <div
          className={styles.emptyDragSpace}
          title="Drag container"
          {...containerDragAttributes}
          {...containerDragListeners}
        />
      </div>
      {/* Container action buttons */}
      <div
        className={styles.actions}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {toggleMaximizedContainer && (
          <button
            type="button"
            className={styles.actionButton}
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
                <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
              </svg>
            )}
          </button>
        )}
        {handleOnCloseContainer && (
          <button
            type="button"
            className={styles.actionButton}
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
