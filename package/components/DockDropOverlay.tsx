"use client";

import React from "react";
import styles from "../styles/DockDropOverlay.module.css";
import { DockZone } from "../enums/dock";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";

export interface DockDropOverlayProps {
  zone?: DockZone;
  style?: React.CSSProperties;
  type?: ActiveDropTargetEntityType
}

/**
 * Animated visual drop zone indicator (ghost preview) showing where a panel will dock.
 */
export const DockDropOverlay: React.FC<DockDropOverlayProps> = ({
  zone,
  style = {},
  type
}) => {
  let positionClass = styles.full;
  let label = "";

  if(type && type === ActiveDropTargetEntityType.CANVAS_END){
    label = "Append New Widget";
  } else if(zone){
     switch (zone) {
    case "top":
      positionClass = styles.top;
      label = "Split Above (Top)";
      break;
    case "bottom":
      positionClass = styles.bottom;
      label = "Split Below (Bottom)";
      break;
    case "left":
      positionClass = styles.left;
      label = "New Widget (Left)";
      break;
    case "right":
      positionClass = styles.right;
      label = "New Widget (Right)";
      break;
    case "center":
    default:
      label = "Dock as Tab";
      break;
  }
  }

  return (
    <div
      className={`${styles.overlay} ${positionClass}`}
      style={style}
    >
      <div className={styles.label}>
        {label}
      </div>
    </div>
  );
};
