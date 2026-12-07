"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDocking } from "./useDocking";
import { ActiveResizeState, ResizeEdge } from "../types/resize";
import {
  applyContainerBorderResize,
  clamp,
  getContainerResizeCapability,
  getEdgeCursor,
  ResizeSnapshotDimensions,
} from "../utils/resizeManager";
import { cloneModel } from "../utils/modelManager";

function captureAncestorDimensions(
  containerEl: HTMLElement,
): ResizeSnapshotDimensions & { containerRight: number } {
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
    containerRight: containerRect.right,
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
    scrollContainerRef,
    pendingScrollLeftRef,
  } = useDocking();

  const [hoveredEdge, setHoveredEdge] = useState<ResizeEdge | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (autoScrollRafRef.current !== null) {
        cancelAnimationFrame(autoScrollRafRef.current);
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

      const scrollEl = scrollContainerRef.current;
      const startScrollLeft = scrollEl ? scrollEl.scrollLeft : 0;
      const startScrollRect = scrollEl ? scrollEl.getBoundingClientRect() : null;

      const hasHorizontal =
        (edge.includes("left") && capability.left.canResize) ||
        (edge.includes("right") && capability.right.canResize);
      const isExpandingColumnRight =
        edge.includes("right") && capability.right.mode === "column-edge";

      let latestClientX = startX;
      let latestClientY = startY;
      let virtualScrollOffset = 0;
      let lastResizeState: ActiveResizeState = {
        containerId,
        edge,
        cursor,
        width: Math.round(snapshot.containerWidth),
        height: Math.round(snapshot.containerHeight),
        isAtMinWidth: false,
        isAtMaxWidth: false,
        isAtMinHeight: false,
        isAtMaxHeight: false,
        isLimitReached: false,
      };

      setActiveResizeState(lastResizeState);

      const computeDeltas = (
        rawClientX: number,
        rawClientY: number,
        scrollOffset: number,
      ): { deltaX: number; deltaY: number } => {
        if (!config.resize.enableAutoScroll && startScrollRect) {
          let boundedX = clamp(
            rawClientX,
            startScrollRect.left,
            startScrollRect.right,
          );
          if (isExpandingColumnRight) {
            const maxRightDelta = Math.max(
              0,
              startScrollRect.right - snapshot.containerRight,
            );
            boundedX = Math.min(boundedX, startX + maxRightDelta);
          }
          const boundedY = clamp(
            rawClientY,
            startScrollRect.top,
            startScrollRect.bottom,
          );
          return {
            deltaX: boundedX - startX,
            deltaY: boundedY - startY,
          };
        }

        return {
          deltaX: rawClientX - startX + scrollOffset,
          deltaY: rawClientY - startY,
        };
      };

      const applyResize = (
        rawClientX: number,
        rawClientY: number,
        scrollOffset: number,
        commit: boolean,
      ) => {
        const { deltaX, deltaY } = computeDeltas(
          rawClientX,
          rawClientY,
          scrollOffset,
        );

        const result = applyContainerBorderResize(
          startModel,
          containerId,
          edge,
          deltaX,
          deltaY,
          snapshot,
          config,
        );

        lastResizeState = result.activeState;

        if (config.resize.liveResize || commit) {
          handleOnChangeModel(result.model);
        }

        if (!commit) {
          setActiveResizeState(result.activeState);
        }

        return result.activeState;
      };

      const computeAutoScrollStep = (): number => {
        if (!config.resize.enableAutoScroll || !hasHorizontal || !scrollEl) {
          return 0;
        }

        const rect = scrollEl.getBoundingClientRect();
        const threshold = config.resize.autoScrollEdgeThreshold;
        const maxSpeed = config.resize.autoScrollSpeed;

        const distFromRight = rect.right - latestClientX;
        if (distFromRight <= threshold) {
          if (isExpandingColumnRight && lastResizeState.isAtMaxWidth) {
            return 0;
          }
          if (
            !isExpandingColumnRight &&
            scrollEl.scrollLeft >= scrollEl.scrollWidth - scrollEl.clientWidth - 1
          ) {
            return 0;
          }
          const intensity = clamp(
            (threshold - distFromRight) / Math.max(1, threshold),
            0.15,
            1.5,
          );
          return Math.max(1, Math.round(maxSpeed * intensity));
        }

        const distFromLeft = latestClientX - rect.left;
        if (
          distFromLeft <= threshold &&
          startScrollLeft + virtualScrollOffset > 0
        ) {
          if (isExpandingColumnRight && lastResizeState.isAtMinWidth) {
            return 0;
          }
          const intensity = clamp(
            (threshold - distFromLeft) / Math.max(1, threshold),
            0.15,
            1.5,
          );
          return -Math.max(1, Math.round(maxSpeed * intensity));
        }

        return 0;
      };

      const tickAutoScroll = () => {
        if (!scrollEl) {
          autoScrollRafRef.current = null;
          return;
        }

        const step = computeAutoScrollStep();
        if (step === 0) {
          autoScrollRafRef.current = null;
          return;
        }

        let targetScrollLeft: number;
        if (step > 0) {
          if (isExpandingColumnRight) {
            targetScrollLeft = startScrollLeft + virtualScrollOffset + step;
          } else {
            const maxScroll = Math.max(
              0,
              scrollEl.scrollWidth - scrollEl.clientWidth,
            );
            targetScrollLeft = Math.min(
              maxScroll,
              startScrollLeft + virtualScrollOffset + step,
            );
          }
        } else {
          targetScrollLeft = Math.max(
            0,
            startScrollLeft + virtualScrollOffset + step,
          );
        }

        virtualScrollOffset = targetScrollLeft - startScrollLeft;
        pendingScrollLeftRef.current = targetScrollLeft;

        const nextState = applyResize(
          latestClientX,
          latestClientY,
          virtualScrollOffset,
          false,
        );

        // Keep virtualScrollOffset exact if we hit maxWidth on this frame
        if (step > 0 && isExpandingColumnRight && nextState.isAtMaxWidth) {
          const clampedWidthDelta = nextState.width - snapshot.containerWidth;
          virtualScrollOffset = Math.min(
            virtualScrollOffset,
            Math.max(0, clampedWidthDelta - (latestClientX - startX)),
          );
          pendingScrollLeftRef.current = startScrollLeft + virtualScrollOffset;
        }

        if (!config.resize.liveResize) {
          scrollEl.scrollLeft = startScrollLeft + virtualScrollOffset;
        }

        autoScrollRafRef.current = requestAnimationFrame(tickAutoScroll);
      };

      const ensureAutoScrollLoop = () => {
        if (autoScrollRafRef.current === null && computeAutoScrollStep() !== 0) {
          autoScrollRafRef.current = requestAnimationFrame(tickAutoScroll);
        }
      };

      const handlePointerMove = (moveEvt: PointerEvent) => {
        latestClientX = moveEvt.clientX;
        latestClientY = moveEvt.clientY;

        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
        }
        rafRef.current = requestAnimationFrame(() => {
          if (autoScrollRafRef.current === null && scrollEl) {
            const realScrollOffset = scrollEl.scrollLeft - startScrollLeft;
            if (realScrollOffset !== 0) {
              virtualScrollOffset = realScrollOffset;
            }
          }
          applyResize(latestClientX, latestClientY, virtualScrollOffset, false);
          ensureAutoScrollLoop();
        });
      };

      const handlePointerUp = (upEvt: PointerEvent) => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (autoScrollRafRef.current !== null) {
          cancelAnimationFrame(autoScrollRafRef.current);
          autoScrollRafRef.current = null;
        }

        pendingScrollLeftRef.current = null;
        applyResize(upEvt.clientX, upEvt.clientY, virtualScrollOffset, true);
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
      pendingScrollLeftRef,
      scrollContainerRef,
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
