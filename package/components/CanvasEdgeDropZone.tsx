"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import { DockDropOverlay } from "./DockDropOverlay";
import styles from "../styles/CanvasEdgeDropZone.module.css";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";
import { DropValidationResult } from "../types/docking";
import { useDocking } from "../hooks";

export interface CanvasEdgeDropZoneProps {
  edge: "start" | "end";
  isDragging: boolean;
  isHovered: boolean;
  validation?: DropValidationResult;
}

/**
 * Droppable edge rail rendered at the start (left) or end (right) of the canvas.
 * Allows users to drag any panel or container to create a new top-level column.
 */
export const CanvasEdgeDropZone: React.FC<CanvasEdgeDropZoneProps> = ({
  edge,
  isDragging,
  isHovered,
  validation,
}) => {
  const { config } = useDocking();
  const targetType =
    edge === "start"
      ? ActiveDropTargetEntityType.CANVAS_START
      : ActiveDropTargetEntityType.CANVAS_END;

  const { setNodeRef } = useDroppable({
    id: targetType,
    data: {
      type: targetType,
      zone: targetType,
    },
  });

  if (!isDragging) return null;

  const isInvalid = Boolean(isHovered && validation && !validation.isValid);
  const railClass = edge === "start" ? styles.startRail : styles.endRail;
  const prompt =
    edge === "start"
      ? config.labels.canvasStartPrompt
      : config.labels.canvasEndPrompt;

  return (
    <div
      ref={setNodeRef}
      className={`${styles.dropZone} ${railClass} ${
        isInvalid
          ? styles.invalid
          : isHovered
            ? styles.hovered
            : styles.idle
      }`}
    >
      {isHovered && (
        <DockDropOverlay type={targetType} validation={validation} />
      )}
      <div className={styles.iconCircle}>
        <svg
          className={styles.icon}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </div>
      <span className={styles.label}>{prompt}</span>
    </div>
  );
};
