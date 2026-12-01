import { CollisionDetection } from "@dnd-kit/core";
import { DEFAULT_DOCK_ZONE_THRESHOLD } from "../config/contants";

export const dockCollisionDetection: (threshold?: number) => CollisionDetection =
    (threshold = DEFAULT_DOCK_ZONE_THRESHOLD) => ({ active, pointerCoordinates, droppableContainers }) => { return [] }