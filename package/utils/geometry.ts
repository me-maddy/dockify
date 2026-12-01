import { DEFAULT_COLUMN_MIN_WIDTH, DEFAULT_CONTAINER_MIN_WIDTH, DEFAULT_PANEL_MIN_WIDTH, DEFAULT_SPLITTER_SIZE } from "../config/contants";
import { Model, ModelNodeColumn } from "../types/model";

/**
 * Computes the preferred/comfortable width of a column based on its panels.
 */
export function getColumnActualWidth(column: ModelNodeColumn): number {
    if (!column || !column.containers || column.containers.length === 0) {
        return column.width || DEFAULT_COLUMN_MIN_WIDTH;
    }

    let maxPanelWidth = 0;
    for (const container of column.containers) {
        const containerWidth = container.width || 0;
        if (containerWidth > maxPanelWidth) {
            maxPanelWidth = containerWidth;
        }
        for (const panel of container.panels) {
            const pref = panel.width || DEFAULT_PANEL_MIN_WIDTH;
            if (pref > maxPanelWidth) {
                maxPanelWidth = pref;
            }
        }
    }

    // If column already has an explicitly assigned width greater than minimum, respect it
    if (column.width && column.width > DEFAULT_COLUMN_MIN_WIDTH) {
        return Math.max(column.width, maxPanelWidth);
    }

    return maxPanelWidth || DEFAULT_PANEL_MIN_WIDTH;
}

/**
 * Computes the absolute minimum functional width constraint of a column.
 */
export function getColumnMinWidth(column: ModelNodeColumn): number {
    if (!column) return DEFAULT_COLUMN_MIN_WIDTH;

    let maxPanelMin = column.minWidth || 0;
    if (column.containers) {
        for (const container of column.containers) {
            const cMin = container.minWidth || 0;
            if (cMin > maxPanelMin) {
                maxPanelMin = cMin;
            }
            for (const panel of container.panels) {
                const pMin = panel.minWidth || DEFAULT_PANEL_MIN_WIDTH;
                if (pMin > maxPanelMin) {
                    maxPanelMin = pMin;
                }
            }
        }
    }

    return Math.max(maxPanelMin, DEFAULT_COLUMN_MIN_WIDTH);
}

/**
 * Calculates the absolute minimum total width below which columns would be crushed.
 */
export function calculateCanvasMinWidth(
    model: Model,
    splitterSize: number = DEFAULT_SPLITTER_SIZE,
): number {
    if (!model || !model.columns || model.columns.length === 0) {
        return 0;
    }

    let total = 0;
    for (const col of model.columns) {
        total += getColumnMinWidth(col);
    }

    const splitterTotal = Math.max(0, model.columns.length - 1) * splitterSize;
    return total + splitterTotal;
}

/**
 * Calculates the total comfortable width required for all columns on the horizontal axis.
 */
export function calculateCanvasActualWidth(
    model: Model,
    splitterSize: number = DEFAULT_SPLITTER_SIZE,
): number {
    if (!model || !model.columns || model.columns.length === 0) {
        return 0;
    }

    let total = 0;
    for (const col of model.columns) {
        total += getColumnActualWidth(col);
    }

    const splitterTotal = Math.max(0, model.columns.length - 1) * splitterSize;
    return total + splitterTotal;
}
