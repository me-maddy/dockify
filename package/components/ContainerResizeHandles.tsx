"use client";

import React from "react";
import { useDocking } from "../hooks";
import { useContainerResize } from "../hooks/useContainerResize";
import { ResizeEdge } from "../types/resize";
import styles from "../styles/ContainerResizeHandles.module.css";

export interface ContainerResizeHandlesProps {
  containerId: string;
  containerRef: React.RefObject<HTMLDivElement | null>;
  disabled?: boolean;
}

const EDGE_HANDLES: { edge: ResizeEdge; classKey: keyof typeof styles }[] = [
  { edge: ResizeEdge.TOP, classKey: "hitTop" },
  { edge: ResizeEdge.RIGHT, classKey: "hitRight" },
  { edge: ResizeEdge.BOTTOM, classKey: "hitBottom" },
  { edge: ResizeEdge.LEFT, classKey: "hitLeft" },
  { edge: ResizeEdge.TOP_LEFT, classKey: "hitTopLeft" },
  { edge: ResizeEdge.TOP_RIGHT, classKey: "hitTopRight" },
  { edge: ResizeEdge.BOTTOM_RIGHT, classKey: "hitBottomRight" },
  { edge: ResizeEdge.BOTTOM_LEFT, classKey: "hitBottomLeft" },
];

export const ContainerResizeHandles: React.FC<ContainerResizeHandlesProps> = ({
  containerId,
  containerRef,
  disabled = false,
}) => {
  const { config } = useDocking();
  const {
    activeEdge,
    isThisResizing,
    activeResizeState,
    isEdgeActive,
    getCursorForEdge,
    setHoveredEdge,
    handlePointerDown,
  } = useContainerResize(containerId, containerRef);

  if (!config.resize.enableResize || disabled) {
    return null;
  }

  const showTop = Boolean(activeEdge?.includes("top"));
  const showBottom = Boolean(activeEdge?.includes("bottom"));
  const showLeft = Boolean(activeEdge?.includes("left"));
  const showRight = Boolean(activeEdge?.includes("right"));

  const showTL = showTop || showLeft;
  const showTR = showTop || showRight;
  const showBR = showBottom || showRight;
  const showBL = showBottom || showLeft;

  const isAtLimit = Boolean(
    activeResizeState &&
      (activeResizeState.isLimitReached ||
        activeResizeState.isAtMinWidth ||
        activeResizeState.isAtMaxWidth ||
        activeResizeState.isAtMinHeight ||
        activeResizeState.isAtMaxHeight),
  );

  const limitLabels: string[] = [];
  if (activeResizeState?.isAtMinWidth) limitLabels.push("MIN W");
  if (activeResizeState?.isAtMaxWidth) limitLabels.push("MAX W");
  if (activeResizeState?.isAtMinHeight) limitLabels.push("MIN H");
  if (activeResizeState?.isAtMaxHeight) limitLabels.push("MAX H");
  if (isAtLimit && limitLabels.length === 0) limitLabels.push("LIMIT");

  const cssVars = {
    "--dockify-edge-hit": `${config.resize.edgeHitSize}px`,
    "--dockify-corner-hit": `${config.resize.cornerHitSize}px`,
  } as React.CSSProperties;

  return (
    <div
      className={`${styles.layer} ${activeEdge ? styles.hasActive : ""} ${
        isAtLimit ? styles.atLimit : ""
      }`}
      style={cssVars}
    >
      {/* Visual highlighted edges */}
      <div
        className={`${styles.edgeHighlight} ${styles.edgeTop} ${showTop ? styles.visible : ""}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.edgeHighlight} ${styles.edgeRight} ${showRight ? styles.visible : ""}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.edgeHighlight} ${styles.edgeBottom} ${showBottom ? styles.visible : ""}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.edgeHighlight} ${styles.edgeLeft} ${showLeft ? styles.visible : ""}`}
        aria-hidden="true"
      />

      {/* Visual highlighted corners */}
      <div
        className={`${styles.cornerHighlight} ${styles.cornerTL} ${showTL ? styles.visible : ""}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.cornerHighlight} ${styles.cornerTR} ${showTR ? styles.visible : ""}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.cornerHighlight} ${styles.cornerBR} ${showBR ? styles.visible : ""}`}
        aria-hidden="true"
      />
      <div
        className={`${styles.cornerHighlight} ${styles.cornerBL} ${showBL ? styles.visible : ""}`}
        aria-hidden="true"
      />

      {/* Live dimensions pill during active resize */}
      {isThisResizing &&
        config.resize.showResizeDimensions &&
        activeResizeState && (
          <div className={styles.dimensionPill} aria-live="polite">
            <span>
              {activeResizeState.width} × {activeResizeState.height}px
            </span>
            {limitLabels.length > 0 && (
              <span className={styles.limitTag}>{limitLabels.join(" · ")}</span>
            )}
          </div>
        )}

      {/* Interactive pointer hit-zones along edges & corners */}
      {EDGE_HANDLES.map(({ edge, classKey }) => {
        if (!isEdgeActive(edge)) return null;

        return (
          <div
            key={edge}
            className={`${styles.hitZone} ${styles[classKey]}`}
            style={{ cursor: getCursorForEdge(edge) }}
            onPointerEnter={() => setHoveredEdge(edge)}
            onPointerLeave={() =>
              setHoveredEdge((prev) => (prev === edge ? null : prev))
            }
            onPointerDown={(e) => handlePointerDown(edge, e)}
          />
        );
      })}
    </div>
  );
};
