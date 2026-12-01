import { DragOverlay } from "@dnd-kit/core";
import React, { useCallback } from "react";
import { useDocking } from "../hooks";
import { ActiveDragEntityType } from "../enums/dragEntityType";
import { DEFAULT_CONTAINER_MIN_WIDTH } from "../config/contants";
import styles from "../styles/DragPreview.module.css";

const DragPreview: React.FC = () => {
  const { activeDragEntity, factory } = useDocking();

  const renderEntity = useCallback(() => {
    if (!activeDragEntity) return null;
    if (activeDragEntity.type === ActiveDragEntityType.PANEL) {
      return (
        <div className={styles.panelPreview}>
          <span className={styles.panelTitle}>
            {activeDragEntity?.panel?.title || "Panel"}
          </span>
        </div>
      );
    }
    if (activeDragEntity.type === ActiveDragEntityType.CONTAINER) {
      return (
        <div
          className={styles.containerPreview}
          style={{
            width:
              activeDragEntity?.container?.width || DEFAULT_CONTAINER_MIN_WIDTH,
            height: `${activeDragEntity?.container?.heightPercentage || 100}%`,
          }}
        >
          {/* Container Header Bar */}
          <div className={styles.tabStrip}>
            <div className={styles.grip} aria-hidden="true">
              <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                <circle cx="5" cy="3" r="1" />
                <circle cx="11" cy="3" r="1" />
                <circle cx="5" cy="8" r="1" />
                <circle cx="11" cy="8" r="1" />
                <circle cx="5" cy="13" r="1" />
                <circle cx="11" cy="13" r="1" />
              </svg>
            </div>
            <div className={styles.tabs}>
              {activeDragEntity?.container?.panels.map((p) => {
                const isSel =
                  p.id ===
                  (activeDragEntity?.container?.activePanelId ||
                    activeDragEntity?.container?.panels[0]?.id);
                return (
                  <div
                    key={p.id}
                    className={`${styles.tab} ${isSel ? styles.activeTab : styles.inactiveTab}`}
                  >
                    <span className={styles.tabTitle}>{p.title}</span>
                  </div>
                );
              })}
            </div>
            <div className={styles.tabActions}>
              <div className={styles.tabCount}>
                {activeDragEntity?.container?.panels.length}{" "}
                {activeDragEntity?.container?.panels.length === 1
                  ? "tab"
                  : "tabs"}
              </div>
            </div>
          </div>

          {/* Container Body Preview: live render of active panel */}
          <div className={styles.previewBody}>
            {(() => {
              const activePanel = 
                activeDragEntity?.container?.panels.find(
                  (p) => p.id === activeDragEntity?.container?.activePanelId
                ) || activeDragEntity?.container?.panels[0];

              if (!activePanel || !activePanel.component) return null;

              return (
                <div className={styles.panelContent}>
                  {factory(activePanel.component)}
                  <div className={styles.contentTint} />
                </div>
              );
            })()}
          </div>
        </div>
      );
    }
  }, [activeDragEntity]);

  return (
    <DragOverlay
      dropAnimation={null}
      className={`${styles.dragOverlay} ${activeDragEntity ? styles.dragging : ""}`}
    >
      {renderEntity()}
    </DragOverlay>
  );
};

export default DragPreview;
