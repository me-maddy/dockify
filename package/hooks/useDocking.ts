"use client";

import { useContext } from "react";
import { DockingContext } from "../components/DockProvider";

/** Read the docking configuration from the nearest DockProvider. */
export const useDocking = () => {
    const context = useContext(DockingContext);

    if (!context) {
        throw new Error("useDocking must be used within a DockProvider");
    }

    return context;
};

export type { DockingContextValue as UseDockingReturn } from "../components/DockProvider";
export type { DockProviderProps as UseDockingProps } from "../components/DockProvider";
