"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import { DockDropOverlay } from "./DockDropOverlay";
import styles from "../styles/CanvasEndDropZone.module.css";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";

export interface CanvasEndDropZoneProps {
    isDragging: boolean;
    isHovered: boolean;
}

/**
 * Droppable target rendered at the far right end of the horizontal track.
 * Allows users to drag any panel to the blank canvas area to create a new column at the end.
 */
export const CanvasEndDropZone: React.FC<CanvasEndDropZoneProps> = ({ isDragging, isHovered }) => {
    const { setNodeRef } = useDroppable({
        id: ActiveDropTargetEntityType.CANVAS_END,
        data: {
            type: ActiveDropTargetEntityType.CANVAS_END,
            zone: ActiveDropTargetEntityType.CANVAS_END
        },
    });

    if (!isDragging) return null;

    return (
        <div
            ref={setNodeRef}
            className={`${styles.dropZone} ${isHovered ? styles.hovered : styles.idle}`}
        >
            {isHovered && <DockDropOverlay type={ActiveDropTargetEntityType.CANVAS_END} />}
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
            <span className={styles.label}>Drop to add new widget</span>
        </div>
    );
};
