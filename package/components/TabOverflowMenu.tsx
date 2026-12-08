"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ModelNodePanel } from "../types/model";
import { useDocking } from "../hooks";
import styles from "../styles/TabOverflowMenu.module.css";

interface TabOverflowMenuProps {
  panels: ModelNodePanel[];
  activePanelId: string;
  columnId: string;
  containerId: string;
}

interface PopoverCoords {
  top: number;
  left: number;
}

const POPOVER_MAX_HEIGHT_ESTIMATE = 330;
const VIEWPORT_MARGIN = 8;
const POPOVER_GAP = 6;

function computePopoverCoords(triggerRect: DOMRect, popoverWidth: number): PopoverCoords {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const fitsBelow =
    triggerRect.bottom + POPOVER_GAP + POPOVER_MAX_HEIGHT_ESTIMATE <= vh - VIEWPORT_MARGIN;

  const top = fitsBelow
    ? triggerRect.bottom + POPOVER_GAP
    : Math.max(VIEWPORT_MARGIN, triggerRect.top - POPOVER_GAP - POPOVER_MAX_HEIGHT_ESTIMATE);

  const alignedLeft = triggerRect.right - popoverWidth;
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - popoverWidth - VIEWPORT_MARGIN);
  const left = Math.min(Math.max(VIEWPORT_MARGIN, alignedLeft), maxLeft);

  return { top, left };
}

export const TabOverflowMenu: React.FC<TabOverflowMenuProps> = ({
  panels,
  activePanelId,
  columnId,
  containerId,
}) => {
  const {
    activeDragEntity,
    canvasElementRef,
    handleOnClosePanel,
    handleOnSelectPanel,
  } = useDocking();

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const showSearch = panels.length >= 6;

  const filteredPanels = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return panels;
    return panels.filter((panel) =>
      panel.title.toLowerCase().includes(trimmed),
    );
  }, [panels, searchQuery]);

  const safeHighlightedIndex = Math.min(
    highlightedIndex,
    Math.max(0, filteredPanels.length - 1),
  );

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const popoverWidth = popoverRef.current?.offsetWidth || 240;
    const popoverHeight = popoverRef.current?.offsetHeight;

    const vh = window.innerHeight;
    const vw = window.innerWidth;

    if (popoverHeight) {
      const fitsBelow =
        triggerRect.bottom + POPOVER_GAP + popoverHeight <= vh - VIEWPORT_MARGIN;
      const top = fitsBelow
        ? triggerRect.bottom + POPOVER_GAP
        : Math.max(VIEWPORT_MARGIN, triggerRect.top - POPOVER_GAP - popoverHeight);
      const maxLeft = Math.max(VIEWPORT_MARGIN, vw - popoverWidth - VIEWPORT_MARGIN);
      const left = Math.min(
        Math.max(VIEWPORT_MARGIN, triggerRect.right - popoverWidth),
        maxLeft,
      );
      setCoords({ top, left });
      return;
    }

    setCoords(computePopoverCoords(triggerRect, popoverWidth));
  }, []);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setCoords(null);
    setPortalRoot(null);
  }, []);

  const toggleMenu = useCallback(() => {
    if (isOpen) {
      closeMenu();
      return;
    }
    const activeIdx = panels.findIndex((p) => p.id === activePanelId);
    setSearchQuery("");
    setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);
    setPortalRoot(canvasElementRef.current ?? document.body);
    if (triggerRef.current) {
      setCoords(
        computePopoverCoords(triggerRef.current.getBoundingClientRect(), 240),
      );
    }
    setIsOpen(true);
  }, [activePanelId, canvasElementRef, closeMenu, isOpen, panels]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, filteredPanels.length, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    if (showSearch) {
      searchInputRef.current?.focus();
    }
  }, [isOpen, showSearch]);

  useEffect(() => {
    if (!isOpen) return;
    const listEl = listRef.current;
    const itemEl = listEl?.children[safeHighlightedIndex] as
      | HTMLElement
      | undefined;
    itemEl?.scrollIntoView({ block: "nearest" });
  }, [isOpen, safeHighlightedIndex]);

  useEffect(() => {
    if (!isOpen || !activeDragEntity) return;
    const rafId = requestAnimationFrame(() => {
      closeMenu();
    });
    return () => cancelAnimationFrame(rafId);
  }, [activeDragEntity, closeMenu, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDownOutside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        closeMenu();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        triggerRef.current?.focus();
      }
    };

    const handleViewportChange = () => {
      updatePosition();
    };

    document.addEventListener("pointerdown", handlePointerDownOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDownOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [closeMenu, isOpen, updatePosition]);

  const handleSelectItem = useCallback(
    (panelId: string) => {
      handleOnSelectPanel({ panelId, containerId, columnId });
      closeMenu();
    },
    [closeMenu, columnId, containerId, handleOnSelectPanel],
  );

  const handleMenuKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (filteredPanels.length === 0) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setHighlightedIndex(
          (safeHighlightedIndex + 1) % filteredPanels.length,
        );
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setHighlightedIndex(
          safeHighlightedIndex <= 0
            ? filteredPanels.length - 1
            : safeHighlightedIndex - 1,
        );
      } else if (event.key === "Enter") {
        const activeTarget =
          filteredPanels[safeHighlightedIndex] ?? filteredPanels[0];
        if (activeTarget) {
          event.preventDefault();
          handleSelectItem(activeTarget.id);
        }
      }
    },
    [filteredPanels, handleSelectItem, safeHighlightedIndex],
  );

  return (
    <div
      className={styles.triggerWrap}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.triggerButton} ${isOpen ? styles.triggerButtonOpen : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          toggleMenu();
        }}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={`All tabs (${panels.length})`}
      >
        <span className={styles.countBadge}>{panels.length}</span>
        <svg
          className={`${styles.chevronIcon} ${isOpen ? styles.chevronIconOpen : ""}`}
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>

      {isOpen &&
        coords &&
        portalRoot &&
        createPortal(
          <div
            ref={popoverRef}
            className={styles.popover}
            style={{ top: coords.top, left: coords.left }}
            role="menu"
            aria-label="Open tabs"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={handleMenuKeyDown}
          >
            {showSearch && (
              <div className={styles.searchWrap}>
                <input
                  ref={searchInputRef}
                  type="text"
                  className={styles.searchInput}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setHighlightedIndex(0);
                  }}
                  placeholder="Filter tabs..."
                  aria-label="Filter tabs"
                />
              </div>
            )}

            {filteredPanels.length === 0 ? (
              <div className={styles.emptyFilter}>No matching tabs</div>
            ) : (
              <ul ref={listRef} className={styles.list}>
                {filteredPanels.map((panel, index) => {
                  const isSelected = panel.id === activePanelId;
                  const isHighlighted = index === safeHighlightedIndex;

                  return (
                    <li
                      key={panel.id}
                      className={`${styles.item} ${isSelected ? styles.itemSelected : ""} ${
                        isHighlighted && !isSelected ? styles.itemHighlighted : ""
                      }`}
                      onMouseEnter={() => setHighlightedIndex(index)}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        className={styles.itemButton}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectItem(panel.id);
                        }}
                      >
                        <span
                          className={`${styles.activeDot} ${
                            isSelected ? styles.activeDotVisible : ""
                          }`}
                          aria-hidden="true"
                        />
                        <span className={styles.itemTitle}>{panel.title}</span>
                      </button>

                      {panel.closable !== false && (
                        <button
                          type="button"
                          className={styles.closeItemButton}
                          aria-label={`Close ${panel.title}`}
                          title="Close tab"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOnClosePanel({
                              panelId: panel.id,
                              containerId,
                              columnId,
                            });
                          }}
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
                    </li>
                  );
                })}
              </ul>
            )}
          </div>,
          portalRoot,
        )}
    </div>
  );
};
