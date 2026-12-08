"use client";

import React, { useCallback } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { ModelNodePanel } from "../types/model";
import { useDocking } from "../hooks";
import styles from "../styles/DraggableTab.module.css";
import { ActiveDragEntity } from "../types/docking";

export interface DraggableTabProps {
  panel: ModelNodePanel;
  index: number;
  columnId: string;
  containerId: string;
  isSelected: boolean;
  isDropIndicatorBefore?: boolean;
  isDropIndicatorAfter?: boolean;
}

export const DraggableTab: React.FC<DraggableTabProps> = ({
  panel,
  index,
  columnId,
  containerId,
  isSelected,
  isDropIndicatorBefore = false,
  isDropIndicatorAfter = false,
}) => {
  const { handleOnClosePanel, handleOnSelectPanel } = useDocking();
  const {
    attributes,
    listeners,
    setNodeRef: setDraggableRef,
    isDragging,
  } = useDraggable({
    id: panel.id,
    data: {
      type: ActiveDragEntityType.PANEL,
      panel: panel,
      columnId,
      containerId,
    } satisfies ActiveDragEntity,
  });

  const { setNodeRef: setDroppableRef } = useDroppable({
    id: `tab-drop-${panel.id}`,
    data: {
      type: ActiveDropTargetEntityType.TAB,
      columnId,
      containerId,
      panelId: panel.id,
      index,
    },
  });

  const setCombinedRef = useCallback(
    (node: HTMLElement | null) => {
      setDraggableRef(node);
      setDroppableRef(node);
    },
    [setDraggableRef, setDroppableRef],
  );

  return (
    <div
      ref={setCombinedRef}
      {...attributes}
      {...listeners}
      role="tab"
      aria-selected={isSelected}
      data-dockify-tab-id={panel.id}
      className={`${styles.tab} ${isSelected ? styles.selected : ""} ${
        isDragging ? styles.dragging : ""
      }`}
      onClick={() =>
        handleOnSelectPanel({ panelId: panel.id, containerId, columnId })
      }
      title={panel.title}
    >
      {isDropIndicatorBefore && (
        <div className={`${styles.dropIndicator} ${styles.before}`} />
      )}
      <span className={styles.title}>{panel.title}</span>
      {panel.closable !== false && (
        <button
          type="button"
          className={styles.closeButton}
          aria-label={`Close ${panel.title}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleOnClosePanel({ panelId: panel.id, containerId, columnId });
          }}
          title="Close"
        >
          <svg
            className={styles.closeIcon}
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path d="m4 4 8 8M12 4l-8 8" />
          </svg>
        </button>
      )}
      {isDropIndicatorAfter && (
        <div className={`${styles.dropIndicator} ${styles.after}`} />
      )}
    </div>
  );
};
