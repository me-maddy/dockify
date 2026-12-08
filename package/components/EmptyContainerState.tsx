"use client";

import React, { useCallback, useState } from "react";
import { useDocking } from "../hooks";
import { DockWidgetTemplate } from "../types/config";
import { ModelNodePanel } from "../types/model";
import styles from "../styles/EmptyContainerState.module.css";

export interface EmptyContainerStateProps {
  columnId: string;
  containerId: string;
}

function createPanelFromTemplate(
  template: DockWidgetTemplate,
  defaultMinWidth: number,
  defaultMinHeight: number,
  defaultWidth: number,
): ModelNodePanel {
  const uniqueSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  return {
    id: `${template.id || template.component}_${uniqueSuffix}`,
    title: template.title,
    component: template.component,
    width: template.width ?? defaultWidth,
    minWidth: template.minWidth ?? defaultMinWidth,
    minHeight: template.minHeight ?? defaultMinHeight,
    maxWidth: template.maxWidth,
    maxHeight: template.maxHeight,
    closable: template.closable ?? true,
    data: template.data,
  };
}

const EmptyContainerState: React.FC<EmptyContainerStateProps> = ({
  columnId,
  containerId,
}) => {
  const {
    config,
    availableWidgets,
    onAddWidget,
    renderEmptyContainer,
    handleOnAddPanelToContainer,
  } = useDocking();
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const addPanel = useCallback(
    (panel: ModelNodePanel) => {
      handleOnAddPanelToContainer({ columnId, containerId, panel });
      setIsPickerOpen(false);
    },
    [columnId, containerId, handleOnAddPanelToContainer],
  );

  if (renderEmptyContainer) {
    return (
      <div className={styles.wrapper}>
        {renderEmptyContainer({ columnId, containerId, addPanel })}
      </div>
    );
  }

  const hasWidgets = Boolean(availableWidgets && availableWidgets.length > 0);

  const handlePrimaryAction = () => {
    if (onAddWidget) {
      onAddWidget({ columnId, containerId, addPanel });
      return;
    }
    if (hasWidgets) {
      setIsPickerOpen((prev) => !prev);
    }
  };

  return (
    <div
      className={styles.wrapper}
      role="region"
      aria-label={config.labels.emptyContainerTitle}
    >
      <div className={styles.dropSlot}>
        {!isPickerOpen ? (
          <>
            <div className={styles.illustration} aria-hidden="true">
              <svg viewBox="0 0 64 64" fill="none">
                <rect
                  x="10"
                  y="12"
                  width="44"
                  height="40"
                  rx="7"
                  fill="currentColor"
                  fillOpacity="0.06"
                />
                <path d="M10 22h44" />
                <circle cx="17" cy="17" r="1.5" fill="currentColor" stroke="none" />
                <circle cx="22.5" cy="17" r="1.5" fill="currentColor" stroke="none" />
                <rect
                  x="22"
                  y="29"
                  width="20"
                  height="16"
                  rx="4"
                  strokeDasharray="3 2.5"
                />
                <path d="M32 33.5v7M28.5 37h7" />
              </svg>
            </div>

            <h3 className={styles.title}>{config.labels.emptyContainerTitle}</h3>
            <p className={styles.description}>
              {config.labels.emptyContainerDescription}
            </p>

            {(hasWidgets || onAddWidget) && (
              <button
                type="button"
                className={styles.addButton}
                onClick={handlePrimaryAction}
              >
                <svg
                  className={styles.addIcon}
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M8 3.5v9M3.5 8h9" />
                </svg>
                <span>{config.labels.addWidgetLabel}</span>
              </button>
            )}
          </>
        ) : (
          <div className={styles.pickerContainer}>
            <div className={styles.pickerHeader}>
              <span className={styles.pickerTitle}>Choose a widget</span>
              <button
                type="button"
                className={styles.pickerClose}
                onClick={() => setIsPickerOpen(false)}
              >
                Cancel
              </button>
            </div>
            <div className={styles.widgetGrid}>
              {availableWidgets!.map((widget) => {
                const minW =
                  widget.minWidth ?? config.constraints.defaultPanelMinWidth;
                const minH =
                  widget.minHeight ?? config.constraints.defaultPanelMinHeight;

                return (
                  <button
                    key={widget.id || widget.component}
                    type="button"
                    className={styles.widgetOption}
                    onClick={() =>
                      addPanel(
                        createPanelFromTemplate(
                          widget,
                          config.constraints.defaultPanelMinWidth,
                          config.constraints.defaultPanelMinHeight,
                          config.constraints.defaultPanelWidth,
                        ),
                      )
                    }
                  >
                    <div className={styles.widgetOptionMain}>
                      <span className={styles.widgetOptionTitle}>
                        {widget.title}
                      </span>
                      {widget.description && (
                        <span className={styles.widgetOptionDesc}>
                          {widget.description}
                        </span>
                      )}
                    </div>
                    <div className={styles.widgetOptionMeta}>
                      <span className={styles.sizeTag}>
                        {minW}×{minH}
                      </span>
                      <span className={styles.plusPill} aria-hidden="true">
                        +
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmptyContainerState;
