"use client";

import React from "react";
import style from "../styles/DockShield.module.css";

export interface DockShieldProps {
  isDragging: boolean;
  cursor?: string;
}

/**
 * Transparent pointer shield active during dragging or resizing.
 * Prevents TradingView canvas charts and iframes from capturing mouse events.
 */
export const DockShield: React.FC<DockShieldProps> = ({
  isDragging,
  cursor = "grabbing",
}) => {
  if (!isDragging) return null;

  return <div className={style.dock_shield} style={{ cursor }} />;
};
