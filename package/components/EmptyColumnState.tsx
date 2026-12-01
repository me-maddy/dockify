import React from 'react'
import { DockingTheme } from '../types/style'
import styles from '../styles/DockCanvas.module.css';
import { useDocking } from '../hooks';

export interface EmptyColumnStateProps {
    className?: string;
}

const EmptyColumnState: React.FC<EmptyColumnStateProps> = ({ className }) => {
    const { theme } = useDocking();
    const themeClass = theme === DockingTheme.DARK ? styles.dark : styles.light;

    return (
        <div className={`${styles.emptyCanvas} ${themeClass} dockify-empty-canvas ${className ?? ''}`} data-theme={theme}>
            <div className={`${styles.emptyState} dockify-empty-state`} role="status">
                <div className={`${styles.emptyIcon} dockify-empty-icon`} aria-hidden="true">
                    <svg viewBox="0 0 48 48" fill="none">
                        <rect x="7.5" y="8.5" width="33" height="31" rx="4.5" />
                        <path d="M19 9v30M19 19h21" />
                    </svg>
                </div>
                <h2 className={`${styles.emptyTitle} dockify-empty-title`}>Nothing open yet</h2>
                <p className={`${styles.emptyDescription} dockify-empty-description`}>
                    Open a panel to get started. Your workspace will appear here.
                </p>
            </div>
        </div>
    )
}

export default EmptyColumnState
