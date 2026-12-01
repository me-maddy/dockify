"use client";

import React from "react";
import style from "../styles/DockShield.module.css";

export interface DockShieldProps {
    isDragging: boolean;
}

/**
 * Transparent pointer shield active during dragging.
 * Prevents TradingView canvas charts and iframes from capturing mouse events
 * and swallowing drop operations.
 */
export const DockShield: React.FC<DockShieldProps> = ({ isDragging }) => {
    if (!isDragging) return null;

    return <div className={style.dock_shield} />;
};
