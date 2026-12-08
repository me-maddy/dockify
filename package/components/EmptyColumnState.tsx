"use client";

import React from "react";
import { DockingTheme } from "../types/style";
import styles from "../styles/DockCanvas.module.css";
import { useDocking } from "../hooks";

export interface EmptyColumnStateProps {
  className?: string;
}

const EmptyColumnState: React.FC<EmptyColumnStateProps> = ({ className }) => {
  const { config, renderEmptyCanvas } = useDocking();

  if (renderEmptyCanvas) {
    return <>{renderEmptyCanvas()}</>;
  }

  const themeClass =
    config.theme === DockingTheme.DARK ? styles.dark : styles.light;

  return (
    <div
      className={`${styles.emptyCanvas} ${themeClass} ${className ?? ""}`}
      data-theme={config.theme}
    >
      <div className={styles.emptyState} role="status">
        <div className={styles.emptyIcon} aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <rect x="7.5" y="8.5" width="33" height="31" rx="4.5" />
            <path d="M19 9v30M19 19h21" />
          </svg>
        </div>
        <h2 className={styles.emptyTitle}>{config.labels.emptyCanvasTitle}</h2>
        <p className={styles.emptyDescription}>
          {config.labels.emptyCanvasDescription}
        </p>
      </div>
    </div>
  );
};

export default EmptyColumnState;
