"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ModelNode, ModelNodePanel } from "../types/model";
import { AddPanelOptions, TabStripSlotContext } from "../types/config";
import { useDocking } from "../hooks";
import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import styles from "../styles/DockTabStrip.module.css";
import { ActiveDragEntity } from "../types/docking";
import { DraggableTab } from "./DraggableTab";
import { TabOverflowMenu } from "./TabOverflowMenu";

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
    config,
    activeDragEntity,
    activeDropTargetEntity,
    toggleMaximizedContainer,
    handleOnCloseContainer,
    addPanelToContainer,
  } = useDocking();

  const slotContext = useMemo<TabStripSlotContext>(
    () => ({
      containerId,
      columnId,
      container,
      isMaximized,
      addPanel: (panel: ModelNodePanel, options?: AddPanelOptions) =>
        addPanelToContainer(containerId, panel, options),
    }),
    [addPanelToContainer, columnId, container, containerId, isMaximized],
  );

  const tabsScrollerRef = useRef<HTMLDivElement | null>(null);
  const [overflowState, setOverflowState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const measureOverflow = useCallback(() => {
    const scroller = tabsScrollerRef.current;
    if (!scroller) return;

    const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
    const hasOverflow = maxScrollLeft > 1;
    const canScrollLeft = hasOverflow && scroller.scrollLeft > 1;
    const canScrollRight = hasOverflow && scroller.scrollLeft < maxScrollLeft - 1;

    setOverflowState((prev) =>
      prev.hasOverflow === hasOverflow &&
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight
        ? prev
        : { hasOverflow, canScrollLeft, canScrollRight },
    );
  }, []);

  useEffect(() => {
    const scroller = tabsScrollerRef.current;
    if (!scroller) return;

    const rafId = requestAnimationFrame(measureOverflow);
    const observer = new ResizeObserver(() => {
      measureOverflow();
    });
    observer.observe(scroller);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [measureOverflow, panels]);

  useEffect(() => {
    if (!activePanelId) return;
    const scroller = tabsScrollerRef.current;
    if (!scroller) return;

    const rafId = requestAnimationFrame(() => {
      const activeTabEl = Array.from(scroller.children).find(
        (child) => child.getAttribute("data-dockify-tab-id") === activePanelId,
      ) as HTMLElement | undefined;

      if (!activeTabEl) return;

      const scrollerRect = scroller.getBoundingClientRect();
      const tabRect = activeTabEl.getBoundingClientRect();
      const pad = 4;

      if (tabRect.left < scrollerRect.left + pad) {
        scroller.scrollBy({
          left: tabRect.left - scrollerRect.left - pad,
          behavior: "smooth",
        });
      } else if (tabRect.right > scrollerRect.right - pad) {
        scroller.scrollBy({
          left: tabRect.right - scrollerRect.right + pad,
          behavior: "smooth",
        });
      }
    });

    return () => cancelAnimationFrame(rafId);
  }, [activePanelId, panels.length]);

  useEffect(() => {
    if (
      activeDragEntity?.type !== ActiveDragEntityType.PANEL ||
      !overflowState.hasOverflow
    ) {
      return;
    }

    let rafId: number | null = null;
    let pointerX = 0;
    let pointerY = 0;
    const edgeThreshold = 26;
    const buttonReach = 22;
    const scrollSpeed = 7;

    const stepAutoScroll = () => {
      rafId = null;
      const scroller = tabsScrollerRef.current;
      if (!scroller) return;

      const rect = scroller.getBoundingClientRect();
      const inVerticalBand =
        pointerY >= rect.top - 4 && pointerY <= rect.bottom + 4;
      if (!inVerticalBand) return;

      const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
      let delta = 0;

      if (
        pointerX >= rect.left - buttonReach &&
        pointerX <= rect.left + edgeThreshold &&
        scroller.scrollLeft > 0
      ) {
        delta = -scrollSpeed;
      } else if (
        pointerX >= rect.right - edgeThreshold &&
        pointerX <= rect.right + buttonReach &&
        scroller.scrollLeft < maxScrollLeft
      ) {
        delta = scrollSpeed;
      }

      if (delta !== 0) {
        scroller.scrollLeft += delta;
        rafId = requestAnimationFrame(stepAutoScroll);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (rafId === null) {
        rafId = requestAnimationFrame(stepAutoScroll);
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [activeDragEntity?.type, overflowState.hasOverflow]);

  const handleScrollTabs = useCallback(
    (direction: "left" | "right") => {
      const scroller = tabsScrollerRef.current;
      if (!scroller) return;

      const step = Math.max(
        config.tabs.scrollStepPx,
        Math.round(scroller.clientWidth * 0.65),
      );
      scroller.scrollBy({
        left: direction === "left" ? -step : step,
        behavior: "smooth",
      });
    },
    [config.tabs.scrollStepPx],
  );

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
    disabled: isMaximized,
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

  const afterTabsContent = config.tabs.renderAfterTabs?.(
    containerId,
    slotContext,
  );
  const beforeActionsContent = config.tabs.renderBeforeActions?.(
    containerId,
    slotContext,
  );
  const hasAfterTabs =
    afterTabsContent !== null &&
    afterTabsContent !== undefined &&
    typeof afterTabsContent !== "boolean";
  const hasBeforeActions =
    beforeActionsContent !== null &&
    beforeActionsContent !== undefined &&
    typeof beforeActionsContent !== "boolean";
  const hasRightActions = Boolean(
    hasBeforeActions || toggleMaximizedContainer || handleOnCloseContainer,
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
          disabled={isMaximized}
          title={
            isMaximized
              ? "Restore container before dragging"
              : "Drag container"
          }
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

      {overflowState.hasOverflow &&
        panels.length > 0 &&
        config.tabs.showScrollButtons && (
          <button
            type="button"
            className={styles.scrollButton}
            disabled={!overflowState.canScrollLeft}
            aria-label="Scroll tabs left"
            title="Scroll tabs left"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleScrollTabs("left");
            }}
          >
            <svg
              className={styles.scrollIcon}
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="M10 3.5 5.5 8l4.5 4.5" />
            </svg>
          </button>
        )}

      <div
        ref={tabsScrollerRef}
        className={`${styles.tabsScroller} ${
          overflowState.hasOverflow && panels.length > 0
            ? styles.tabsScrollerOverflowing
            : ""
        }`}
        role="tablist"
        onScroll={measureOverflow}
        onWheel={(e) => {
          const el = tabsScrollerRef.current;
          if (!el || el.scrollWidth <= el.clientWidth + 1) return;
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
            el.scrollLeft += e.deltaY;
          }
        }}
      >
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
      </div>

      {overflowState.hasOverflow &&
        panels.length > 0 &&
        config.tabs.showScrollButtons && (
          <button
            type="button"
            className={styles.scrollButton}
            disabled={!overflowState.canScrollRight}
            aria-label="Scroll tabs right"
            title="Scroll tabs right"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleScrollTabs("right");
            }}
          >
            <svg
              className={styles.scrollIcon}
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="m6 3.5 4.5 4.5L6 12.5" />
            </svg>
          </button>
        )}

      {overflowState.hasOverflow &&
        panels.length > 0 &&
        config.tabs.showOverflowMenu && (
          <TabOverflowMenu
            panels={panels}
            activePanelId={activePanelId}
            columnId={columnId}
            containerId={containerId}
          />
        )}

      {hasAfterTabs && (
        <div
          className={`${styles.customSlot} ${styles.customSlotAfterTabs}`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {afterTabsContent}
        </div>
      )}

      {/* Empty space filler for container dragging */}
      <div
        className={`${styles.emptyDragSpace} ${
          isMaximized ? styles.emptyDragSpaceStatic : ""
        }`}
        title={
          isMaximized
            ? "Double-click to restore"
            : "Drag container (double-click to maximize)"
        }
        onDoubleClick={(e) => {
          e.stopPropagation();
          toggleMaximizedContainer?.(containerId);
        }}
        {...containerDragAttributes}
        {...containerDragListeners}
      />

      {hasRightActions && (
        <>
          <div className={styles.actionsDivider} aria-hidden="true" />

          {/* Container action buttons */}
          <div
            className={styles.actions}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {hasBeforeActions && (
              <div className={styles.customSlot}>{beforeActionsContent}</div>
            )}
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
        </>
      )}
    </div>
  );
};

export default DockTabStrip;
