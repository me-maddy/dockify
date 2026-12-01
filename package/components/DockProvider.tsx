"use client";

import { createContext, useMemo, useState, type PropsWithChildren } from "react";
import { DockFactory } from "../types/factory";
import { Model } from "../types/model";
import { DockingOverflow, DockingTheme } from "../types/style";

export interface DockProviderProps extends PropsWithChildren {
    model: Model;
    factory: DockFactory;
    overflowX?: DockingOverflow;
    overflowY?: DockingOverflow;
    theme?: DockingTheme;
    dockZonethreshold?: number;
    splitterSize?: number;
    onModelChange: (model: Model) => void;
}

export interface DockingContextValue {
    model: Model;
    factory: DockFactory;
    overflowX: DockingOverflow;
    overflowY: DockingOverflow;
    theme: DockingTheme;
    dockZonethreshold?: number;
    splitterSize?: number;
    onModelChange: (model: Model) => void;
    activeDragEntity: any | null;
    setActiveDragEntity: React.Dispatch<React.SetStateAction<any | null>>
    maximizedContainerId: string | null;
    setMaximizedContainerId: React.Dispatch<React.SetStateAction<string | null>>
}

export const DockingContext = createContext<DockingContextValue | null>(null);

export function DockProvider({
    children,
    model,
    factory,
    overflowX = DockingOverflow.VISIBLE,
    overflowY = DockingOverflow.VISIBLE,
    theme = DockingTheme.LIGHT,
    dockZonethreshold,
    splitterSize,
    onModelChange,
}: DockProviderProps) {
    const [activeDragEntity, setActiveDragEntity] = useState(null);
    const [maximizedContainerId, setMaximizedContainerId] = useState<string | null>(null)

    const value = useMemo(
        () => ({ model, factory, overflowX, overflowY, theme, onModelChange, dockZonethreshold, splitterSize, activeDragEntity, setActiveDragEntity, maximizedContainerId, setMaximizedContainerId }),
        [model, factory, overflowX, overflowY, theme, onModelChange, dockZonethreshold, splitterSize, activeDragEntity, setActiveDragEntity, maximizedContainerId, setMaximizedContainerId],
    );

    return (
        <DockingContext.Provider value={value}>
            {children}
        </DockingContext.Provider>
    );
}
