"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDocking } from "./useDocking";
import { ResizeEdge } from "../types/resize";
import {
  applyContainerBorderResize,
  getContainerResizeCapability,
  getEdgeCursor,
  ResizeSnapshotDimensions,
} from "../utils/resizeManager";
import { cloneModel } from "../utils/modelManager";

function captureAncestorDimensions(
  containerEl: HTMLElement,
): ResizeSnapshotDimensions {
  const containerRect = containerEl.getBoundingClientRect();
  const groupHeights: Record<string, number> = {};
  const groupWidths: Record<string, number> = {};

  let current: HTMLElement | null = containerEl.parentElement;
  while (current) {
    const nodeId = current.getAttribute("data-dockify-node-id");
    if (nodeId) {
      const rect = current.getBoundingClientRect();
      groupHeights[nodeId] = rect.height;
      groupWidths[nodeId] = rect.width;
    }
    current = current.parentElement;
  }

  return {
    groupHeights,
    groupWidths,
    containerWidth: containerRect.width,
    containerHeight: containerRect.height,
  };
}

export function useContainerResize(
  containerId: string,
  containerRef: React.RefObject<HTMLDivElement | null>,
) {
  const {
    model,
    config,
    activeResizeState,
    setActiveResizeState,
    handleOnChangeModel,
  } = useDocking();

  const [hoveredEdge, setHoveredEdge] = useState<ResizeEdge | null>(null);
  const rafRef = useRef<number | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      cleanupRef.current?.();
    };
  }, []);

  const capability = getContainerResizeCapability(model, containerId);

  const isEdgeActive = useCallback(
    (edge: ResizeEdge): boolean => {
      switch (edge) {
        case ResizeEdge.LEFT:
          return capability.left.canResize;
        case ResizeEdge.RIGHT:
          return capability.right.canResize;
        case ResizeEdge.TOP:
          return capability.top.canResize;
        case ResizeEdge.BOTTOM:
          return capability.bottom.canResize;
        case ResizeEdge.TOP_LEFT:
          return capability.top.canResize || capability.left.canResize;
        case ResizeEdge.TOP_RIGHT:
          return capability.top.canResize || capability.right.canResize;
        case ResizeEdge.BOTTOM_LEFT:
          return capability.bottom.canResize || capability.left.canResize;
        case ResizeEdge.BOTTOM_RIGHT:
          return capability.bottom.canResize || capability.right.canResize;
        default:
          return false;
      }
    },
    [capability],
  );

  const handlePointerDown = useCallback(
    (edge: ResizeEdge, e: React.PointerEvent<HTMLDivElement>) => {
      if (!config.resize.enableResize || !isEdgeActive(edge)) return;
      if (e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();

      const containerEl = containerRef.current;
      if (!containerEl) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const startModel = cloneModel(model);
      const snapshot = captureAncestorDimensions(containerEl);
      const cursor = getEdgeCursor(edge, capability);

      let latestModel = startModel;

      setActiveResizeState({
        containerId,
        edge,
        cursor,
        width: Math.round(snapshot.containerWidth),
        height: Math.round(snapshot.containerHeight),
        isAtMinWidth: false,
        isAtMaxWidth: false,
        isAtMinHeight: false,
        isAtMaxHeight: false,
      });

      const applyDelta = (clientX: number, clientY: number, commit: boolean) => {
        const deltaX = clientX - startX;
        const deltaY = clientY - startY;

        const result = applyContainerBorderResize(
          startModel,
          containerId,
          edge,
          deltaX,
          deltaY,
          snapshot,
          config,
        );

        latestModel = result.model;

        if (config.resize.liveResize || commit) {
          handleOnChangeModel(result.model);
        }

        if (!commit) {
          setActiveResizeState(result.activeState);
        }
      };

      const handlePointerMove = (moveEvt: PointerEvent) => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
        }
        rafRef.current = requestAnimationFrame(() => {
          applyDelta(moveEvt.clientX, moveEvt.clientY, false);
        });
      };

      const handlePointerUp = (upEvt: PointerEvent) => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        applyDelta(upEvt.clientX, upEvt.clientY, true);
        if (!config.resize.liveResize) {
          handleOnChangeModel(latestModel);
        }
        setActiveResizeState(null);
        cleanup();
        window.dispatchEvent(new Event("resize"));
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);
        cleanupRef.current = null;
      };

      cleanupRef.current = cleanup;
      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);
    },
    [
      capability,
      config,
      containerId,
      containerRef,
      handleOnChangeModel,
      isEdgeActive,
      model,
      setActiveResizeState,
    ],
  );

  const isThisResizing = activeResizeState?.containerId === containerId;
  const activeEdge = isThisResizing ? activeResizeState.edge : hoveredEdge;

  return {
    capability,
    hoveredEdge,
    setHoveredEdge,
    activeEdge,
    isThisResizing,
    activeResizeState: isThisResizing ? activeResizeState : null,
    isEdgeActive,
    getCursorForEdge: (edge: ResizeEdge) => getEdgeCursor(edge, capability),
    handlePointerDown,
  };
}
