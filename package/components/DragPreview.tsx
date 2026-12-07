"use client";

import { DragOverlay } from "@dnd-kit/core";
import React, { useCallback } from "react";
import { useDocking } from "../hooks";
import { ActiveDragEntityType } from "../enums/dragEntityType";
import styles from "../styles/DragPreview.module.css";

const DragPreview: React.FC = () => {
  const { activeDragEntity, factory, config } = useDocking();

  const renderEntity = useCallback(() => {
    if (!activeDragEntity) return null;

    if (activeDragEntity.type === ActiveDragEntityType.PANEL) {
      const panel = activeDragEntity.panel;
      return (
        <div className={styles.panelPreview} data-theme={config.theme}>
          <span className={styles.panelDot} aria-hidden="true" />
          <span className={styles.panelTitle}>
            {panel?.title || "Panel"}
          </span>
        </div>
      );
    }

    if (activeDragEntity.type === ActiveDragEntityType.CONTAINER) {
      const container = activeDragEntity.container;
      const previewWidth = Math.min(
        container?.width || config.constraints.defaultContainerMinWidth,
        config.drag.maxPreviewWidth,
      );

      return (
        <div
          className={styles.containerPreview}
          data-theme={config.theme}
          style={{
            width: previewWidth,
            height: config.drag.previewHeight,
          }}
        >
          <div className={styles.tabStrip}>
            <div className={styles.grip} aria-hidden="true">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
                <circle cx="5" cy="3.5" r="1.1" />
                <circle cx="11" cy="3.5" r="1.1" />
                <circle cx="5" cy="8" r="1.1" />
                <circle cx="11" cy="8" r="1.1" />
                <circle cx="5" cy="12.5" r="1.1" />
                <circle cx="11" cy="12.5" r="1.1" />
              </svg>
            </div>
            <div className={styles.tabs}>
              {(container?.panels || []).map((p) => {
                const isSel =
                  p.id === (container?.activePanelId || container?.panels?.[0]?.id);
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
                {container?.panels?.length ?? 0}{" "}
                {(container?.panels?.length ?? 0) === 1 ? "tab" : "tabs"}
              </div>
            </div>
          </div>

          <div className={styles.previewBody}>
            {(() => {
              const activePanel =
                (container?.panels || []).find(
                  (p) => p.id === container?.activePanelId,
                ) || container?.panels?.[0];

              if (!activePanel || !activePanel.component) {
                return (
                  <div className={styles.emptyPreviewHint}>Empty container</div>
                );
              }

              return (
                <div className={styles.panelContent}>
                  {factory(activePanel.component, activePanel)}
                  <div className={styles.contentTint} />
                </div>
              );
            })()}
          </div>
        </div>
      );
    }

    return null;
  }, [activeDragEntity, config, factory]);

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
