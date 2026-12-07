"use client";

import React from "react";
import styles from "../styles/DockDropOverlay.module.css";
import { DockZone } from "../enums/dock";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";
import { DropValidationResult } from "../types/docking";
import { useDocking } from "../hooks";

export interface DockDropOverlayProps {
  zone?: DockZone;
  style?: React.CSSProperties;
  type?: ActiveDropTargetEntityType;
  validation?: DropValidationResult | null;
}

function ZoneGlyph({
  zone,
  type,
}: {
  zone?: DockZone;
  type?: ActiveDropTargetEntityType;
}) {
  if (type === ActiveDropTargetEntityType.CANVAS_START) {
    return (
      <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
        <rect x="2" y="2.5" width="3.5" height="11" rx="1" fill="currentColor" />
        <rect x="7" y="2.5" width="7" height="11" rx="1.5" opacity="0.45" />
      </svg>
    );
  }

  if (type === ActiveDropTargetEntityType.CANVAS_END) {
    return (
      <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
        <rect x="2" y="2.5" width="7" height="11" rx="1.5" opacity="0.45" />
        <rect x="10.5" y="2.5" width="3.5" height="11" rx="1" fill="currentColor" />
      </svg>
    );
  }

  switch (zone) {
    case DockZone.Top:
      return (
        <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="1.5" opacity="0.35" />
          <rect x="2" y="2" width="12" height="5.5" rx="1.2" fill="currentColor" />
        </svg>
      );
    case DockZone.Bottom:
      return (
        <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="1.5" opacity="0.35" />
          <rect x="2" y="8.5" width="12" height="5.5" rx="1.2" fill="currentColor" />
        </svg>
      );
    case DockZone.Left:
      return (
        <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="1.5" opacity="0.35" />
          <rect x="2" y="2" width="5.5" height="12" rx="1.2" fill="currentColor" />
        </svg>
      );
    case DockZone.Right:
      return (
        <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="1.5" opacity="0.35" />
          <rect x="8.5" y="2" width="5.5" height="12" rx="1.2" fill="currentColor" />
        </svg>
      );
    case DockZone.Center:
    default:
      return (
        <svg className={styles.zoneIcon} viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="1.5" opacity="0.35" />
          <rect x="4" y="4" width="8" height="8" rx="1" fill="currentColor" />
        </svg>
      );
  }
}

/**
 * Animated visual drop zone indicator (ghost preview) showing where a panel/container will dock,
 * or an alert state if the target dimensions are smaller than the dragged entity's minWidth/minHeight.
 */
export const DockDropOverlay: React.FC<DockDropOverlayProps> = ({
  zone,
  style = {},
  type,
  validation,
}) => {
  const { config } = useDocking();
  const isInvalid = Boolean(validation && !validation.isValid);

  let positionClass = styles.full;
  let label = "";

  if (type === ActiveDropTargetEntityType.CANVAS_START) {
    label = config.labels.dropCanvasStart;
  } else if (type === ActiveDropTargetEntityType.CANVAS_END) {
    label = config.labels.dropCanvasEnd;
  } else if (zone) {
    switch (zone) {
      case DockZone.Top:
        positionClass = styles.top;
        label = config.labels.dropTop;
        break;
      case DockZone.Bottom:
        positionClass = styles.bottom;
        label = config.labels.dropBottom;
        break;
      case DockZone.Left:
        positionClass = styles.left;
        label = config.labels.dropLeft;
        break;
      case DockZone.Right:
        positionClass = styles.right;
        label = config.labels.dropRight;
        break;
      case DockZone.Center:
      default:
        label = config.labels.dropCenter;
        break;
    }
  }

  if (isInvalid && validation) {
    const reqW = Math.round(validation.requiredMinWidth);
    const reqH = Math.round(validation.requiredMinHeight);
    const availW = Math.round(validation.availableWidth);
    const availH = Math.round(validation.availableHeight);

    return (
      <div
        className={`${styles.overlay} ${styles.invalid} ${positionClass}`}
        style={style}
        role="alert"
      >
        <div className={styles.alertBadge}>
          <div className={styles.alertHeader}>
            <svg
              className={styles.alertIcon}
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path d="M8 2.2 14.2 13H1.8L8 2.2Z" />
              <path d="M8 6.2v3.3" />
              <circle cx="8" cy="11.4" r="0.6" fill="currentColor" stroke="none" />
            </svg>
            <span className={styles.alertTitle}>{validation.message}</span>
          </div>
          <span className={styles.alertDetail}>
            Min {reqW}×{reqH}px · Slot {availW}×{availH}px
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.overlay} ${positionClass}`} style={style}>
      <div className={styles.labelPill}>
        <ZoneGlyph zone={zone} type={type} />
        <span>{label}</span>
      </div>
    </div>
  );
};
