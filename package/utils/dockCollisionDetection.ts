import { ClientRect, CollisionDetection } from "@dnd-kit/core";
import { DEFAULT_DOCK_ZONE_THRESHOLD } from "../config/contants";
import { ActiveDragEntity, ActiveDropTargetEntity } from "../types/docking";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { DockZone } from "../enums/dock";

/**
 * Calculates which quadrant of a rectangle a point (pointerX, pointerY) falls into.
 * - Top 25%: 'top'
 * - Bottom 25%: 'bottom'
 * - Left 25%: 'left'
 * - Right 25%: 'right'
 * - Center 50%: 'center'
 */
export function calculateDockZone(
  rect: ClientRect,
  pointerX: number,
  pointerY: number,
  threshold: number = DEFAULT_DOCK_ZONE_THRESHOLD,
): DockZone {
  const width = rect.width;
  const height = rect.height;

  if (width <= 0 || height <= 0) return DockZone.Center;

  const relX = (pointerX - rect.left) / width;
  const relY = (pointerY - rect.top) / height;

  // Check edge thresholds
  if (relY < threshold) return DockZone.Top;
  if (relY > 1 - threshold) return DockZone.Bottom;
  if (relX < threshold) return DockZone.Left;
  if (relX > 1 - threshold) return DockZone.Right;

  return DockZone.Center;
}

export const dockCollisionDetection: (
  threshold?: number,
) => CollisionDetection =
  (threshold = DEFAULT_DOCK_ZONE_THRESHOLD) =>
  ({ active, pointerCoordinates, droppableContainers }) => {
    if (!pointerCoordinates) return [];

    const isDraggingContainer =
      active.data.current &&
      (active.data.current as ActiveDragEntity).type ===
        ActiveDragEntityType.CONTAINER;
    const { x, y } = pointerCoordinates;

    // Pass 1: Check Tab targets for precise intra-container tab reordering (only for single tab drags)
    if (!isDraggingContainer) {
      for (const droppableContainer of droppableContainers) {
        const data: ActiveDropTargetEntity | undefined = droppableContainer.data
          .current as ActiveDropTargetEntity;
        if (!data) continue;
        if (data.type === ActiveDropTargetEntityType.TAB) {
          const rect = droppableContainer.rect.current;
          if (!rect) continue;

          const isInside =
            x >= rect.left &&
            x <= rect.right &&
            y >= rect.top &&
            y <= rect.bottom;

          if (isInside) {
            const width = rect.width;
            const relX = width > 0 ? (x - rect.left) / width : 0;
            const targetIndex =
              relX > 0.5 ? (data?.index || 0) + 1 : data.index;

            return [
              {
                id: droppableContainer.id,
                data: {
                  droppableContainer: droppableContainer,
                  value: {
                    type: data.type,
                    columnId: data.columnId,
                    containerId: data.containerId,
                    panelId: data.panelId,
                    zone: DockZone.Center,
                    index: targetIndex,
                  },
                },
              },
            ];
          }
        }
      }
    }

    for (const droppableContainer of droppableContainers) {
      const data: ActiveDropTargetEntity | undefined = droppableContainer.data
        .current as ActiveDropTargetEntity;
      if (!data) continue;
      if (data.type === ActiveDropTargetEntityType.TABSET) {
        const rect = droppableContainer.rect.current;
        if (!rect) continue;

        const isInside =
          x >= rect.left &&
          x <= rect.right &&
          y >= rect.top &&
          y <= rect.bottom;

        if (isInside) {
          return [
            {
              id: droppableContainer.id,
              data: {
                droppableContainer: droppableContainer,
                value: {
                  type: data.type,
                  columnId: data.columnId,
                  containerId: data.containerId,
                  zone: DockZone.Center,
                },
              },
            },
          ];
        }
      }
    }

    // Pass 2: Check canvas-end drop target
    for (const droppable of droppableContainers) {
      if (droppable.id === ActiveDropTargetEntityType.CANVAS_END) {
        const rect = droppable.rect.current;
        if (!rect) continue;

        const isInside =
          x >= rect.left &&
          x <= rect.right &&
          y >= rect.top &&
          y <= rect.bottom;

        if (isInside) {
          return [
            {
              id: droppable.id,
              data: {
                droppableContainer: droppable,
                value: {
                  type: ActiveDropTargetEntityType.CANVAS_END,
                  containerId: ActiveDropTargetEntityType.CANVAS_END,
                  zone: ActiveDropTargetEntityType.CANVAS_END,
                },
              },
            },
          ];
        }
      }
    }

    // Pass 3: Check standard containers (tab grouping vs quadrant splitting)
    for (const droppable of droppableContainers) {
      const data: ActiveDropTargetEntity | undefined = droppable.data
        .current as ActiveDropTargetEntity;

      // Ignore tab droppables and canvas-end in pass 3
      if (
        !data ||
        data.type === ActiveDropTargetEntityType.TAB ||
        data.type === ActiveDropTargetEntityType.TABSET ||
        droppable.id === ActiveDropTargetEntityType.CANVAS_END
      )
        continue;

      const rect = droppable.rect.current;
      if (!rect) continue;

      const isInside =
        x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

      if (isInside) {
        const zone = calculateDockZone(rect, x, y, threshold);
        return [
          {
            id: droppable.id,
            data: {
              droppableContainer: droppable,
              value: {
                type: ActiveDropTargetEntityType.CONTAINER,
                containerId: droppable.id as string,
                columnId: droppable.data.current?.columnId,
                zone,
              },
            },
          },
        ];
      }
    }

    return [];
  };
