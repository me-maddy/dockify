"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { DndContext } from "@dnd-kit/core";
import { useDocking, useDockDragHandlers } from "../hooks";
import styles from "../styles/DockCanvas.module.css";
import EmptyColumnState from "./EmptyColumnState";
import { DockShield } from "./DockShield";
import {
  calculateCanvasActualWidth,
  calculateCanvasMinWidth,
} from "../utils/geometry";
import { CanvasEdgeDropZone } from "./CanvasEdgeDropZone";
import DockCanvasView from "./DockCanvasView";
import DragPreview from "./DragPreview";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";

export interface DockCanvasProps {
  className?: string;
}

export const DockCanvas: React.FC<DockCanvasProps> = ({ className }) => {
  const {
    model,
    config,
    activeDragEntity,
    maximizedContainerId,
    activeDropTargetEntity,
    activeResizeState,
    scrollContainerRef,
    canvasElementRef,
    pendingScrollLeftRef,
    savedScrollLeftRef,
  } = useDocking();

  const {
    dndContextId,
    sensors,
    collisionDetection,
    handleDragStart,
    handleDragMove,
    handleDragOver,
    handleDragCancel,
    handleDragEnd,
  } = useDockDragHandlers();

  const isMaximizedMode = Boolean(maximizedContainerId);
  const wasMaximizedRef = useRef(false);

  useLayoutEffect(() => {
    const scrollEl = scrollContainerRef.current;

    if (wasMaximizedRef.current && !isMaximizedMode) {
      if (scrollEl && savedScrollLeftRef.current !== null) {
        scrollEl.scrollLeft = savedScrollLeftRef.current;
      }
      savedScrollLeftRef.current = null;
    }
    wasMaximizedRef.current = isMaximizedMode;

    if (
      !isMaximizedMode &&
      pendingScrollLeftRef.current !== null &&
      scrollEl
    ) {
      scrollEl.scrollLeft = pendingScrollLeftRef.current;
      pendingScrollLeftRef.current = null;
    }
  }, [
    model,
    isMaximizedMode,
    pendingScrollLeftRef,
    savedScrollLeftRef,
    scrollContainerRef,
  ]);

  useEffect(() => {
    if (!activeDragEntity) return;
    document.body.classList.add(styles.draggingBody);
    return () => {
      document.body.classList.remove(styles.draggingBody);
    };
  }, [activeDragEntity]);

  useEffect(() => {
    if (!activeResizeState) return;
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = activeResizeState.cursor;
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
    };
  }, [activeResizeState]);

  const canvasMinWidth = useMemo(() => {
    return calculateCanvasMinWidth(model, config.splitterSize, config);
  }, [model, config]);

  const canvasWidth = useMemo(() => {
    return calculateCanvasActualWidth(model, config.splitterSize, config);
  }, [model, config]);

  if (!model.columns || model.columns.length === 0) {
    return <EmptyColumnState className={className} />;
  }

  const isDraggingInCanvas = Boolean(activeDragEntity && !maximizedContainerId);
  const trackHorizontalPadding = config.splitterSize * 2;
  const paddedCanvasMinWidth =
    canvasMinWidth > 0 ? canvasMinWidth + trackHorizontalPadding : 0;
  const paddedCanvasWidth =
    canvasWidth > 0 ? canvasWidth + trackHorizontalPadding : 0;

  const canvasStyle = {
    "--dockify-gutter": `${config.splitterSize}px`,
  } as React.CSSProperties;

  return (
    <DndContext
      id={dndContextId}
      sensors={sensors}
      collisionDetection={collisionDetection}
      autoScroll={{
        threshold: config.drag.autoScrollThreshold,
        acceleration: config.drag.autoScrollAcceleration,
      }}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragOver={handleDragOver}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      <div
        ref={canvasElementRef}
        className={`${styles.canvas} ${className ?? ""}`}
        data-theme={config.theme}
        style={canvasStyle}
      >
        <DockShield
          isDragging={Boolean(activeDragEntity || activeResizeState)}
          cursor={activeResizeState?.cursor || "grabbing"}
        />

        {config.zones.enableCanvasStart && (
          <CanvasEdgeDropZone
            edge="start"
            isDragging={isDraggingInCanvas}
            isHovered={
              activeDropTargetEntity?.type ===
              ActiveDropTargetEntityType.CANVAS_START
            }
            validation={
              activeDropTargetEntity?.type ===
              ActiveDropTargetEntityType.CANVAS_START
                ? activeDropTargetEntity.validation
                : undefined
            }
          />
        )}

        <div
          ref={scrollContainerRef}
          className={`${styles.scrollContainer} ${isMaximizedMode ? styles.overflowHidden : ""}`}
          style={
            isMaximizedMode
              ? undefined
              : {
                  overflowX: config.overflowX,
                  overflowY: config.overflowY,
                }
          }
        >
          <div
            className={styles.track}
            style={{
              minWidth: isMaximizedMode
                ? "100%"
                : paddedCanvasMinWidth > 0
                  ? `${paddedCanvasMinWidth}px`
                  : "100%",
              width: isMaximizedMode
                ? "100%"
                : paddedCanvasWidth > 0
                  ? `max(100%, ${paddedCanvasWidth}px)`
                  : "100%",
            }}
          >
            <DockCanvasView model={model} />
            {config.zones.enableCanvasEnd && (
              <CanvasEdgeDropZone
                edge="end"
                isDragging={isDraggingInCanvas}
                isHovered={
                  activeDropTargetEntity?.type ===
                  ActiveDropTargetEntityType.CANVAS_END
                }
                validation={
                  activeDropTargetEntity?.type ===
                  ActiveDropTargetEntityType.CANVAS_END
                    ? activeDropTargetEntity.validation
                    : undefined
                }
              />
            )}
            <DragPreview />
          </div>
        </div>
      </div>
    </DndContext>
  );
};

export default DockCanvas;
