import { ClientRect, CollisionDetection } from "@dnd-kit/core";
import { DEFAULT_DOCK_CONFIG } from "../config/defaults";
import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { DockZoneOptions } from "../types/config";
import { ActiveDragEntity, ActiveDropTargetEntity } from "../types/docking";

function isPointInsideRect(x: number, y: number, rect: ClientRect): boolean {
  return (
    x >= rect.left &&
    x <= rect.right &&
    y >= rect.top &&
    y <= rect.bottom
  );
}

/**
 * Calculates which quadrant of a rectangle a point (pointerX, pointerY) falls into.
 */
export function calculateDockZone(
  rect: ClientRect,
  pointerX: number,
  pointerY: number,
  zoneOptions: DockZoneOptions = DEFAULT_DOCK_CONFIG.zones,
  isEmptyTarget: boolean = false,
): DockZone {
  const width = rect.width;
  const height = rect.height;

  if (width <= 0 || height <= 0) return DockZone.Center;

  const threshold = zoneOptions.dockZoneThreshold;
  const relX = (pointerX - rect.left) / width;
  const relY = (pointerY - rect.top) / height;

  // Empty containers only accept horizontal edge splits or center fill (avoid splitting an empty box vertically)
  if (!isEmptyTarget && zoneOptions.enableDropVertical) {
    if (relY < threshold) return DockZone.Top;
    if (relY > 1 - threshold) return DockZone.Bottom;
  }

  if (zoneOptions.enableDropHorizontal && !isEmptyTarget) {
    if (relX < threshold) return DockZone.Left;
    if (relX > 1 - threshold) return DockZone.Right;
  }

  if (zoneOptions.enableDropCenter || isEmptyTarget) {
    return DockZone.Center;
  }

  return DockZone.Right;
}

export const dockCollisionDetection: (
  zoneOptions?: DockZoneOptions,
) => CollisionDetection =
  (zoneOptions = DEFAULT_DOCK_CONFIG.zones) =>
  ({ active, pointerCoordinates, droppableContainers }) => {
    if (!pointerCoordinates) return [];

    const dragData = active.data.current as ActiveDragEntity | undefined;
    const isDraggingContainer =
      dragData?.type === ActiveDragEntityType.CONTAINER;
    const { x, y } = pointerCoordinates;

    const getContainerDroppable = (containerId?: string) => {
      if (!containerId) return null;
      return (
        droppableContainers.find((d) => d.id === containerId) ?? null
      );
    };

    const getContainerRect = (containerId?: string): ClientRect | null => {
      return getContainerDroppable(containerId)?.rect.current ?? null;
    };

    // Pass 1: Floating Canvas Start & Canvas End drop rails (sit above columns)
    for (const droppable of droppableContainers) {
      const isStart =
        droppable.id === ActiveDropTargetEntityType.CANVAS_START &&
        zoneOptions.enableCanvasStart;
      const isEnd =
        droppable.id === ActiveDropTargetEntityType.CANVAS_END &&
        zoneOptions.enableCanvasEnd;

      if (!isStart && !isEnd) continue;

      const node = droppable.node.current;
      const rect = node ? node.getBoundingClientRect() : droppable.rect.current;
      if (!rect || !isPointInsideRect(x, y, rect)) continue;

      const edgeType = isStart
        ? ActiveDropTargetEntityType.CANVAS_START
        : ActiveDropTargetEntityType.CANVAS_END;

      return [
        {
          id: droppable.id,
          data: {
            droppableContainer: droppable,
            value: {
              type: edgeType,
              containerId: edgeType,
              rect: {
                width: rect.width,
                height: rect.height,
              },
            } satisfies ActiveDropTargetEntity,
          },
        },
      ];
    }

    // Pass 2: Individual Tab targets for intra/cross-container tab reordering
    if (!isDraggingContainer && zoneOptions.enableDropCenter) {
      for (const droppableContainer of droppableContainers) {
        const data = droppableContainer.data.current as
          | ActiveDropTargetEntity
          | undefined;
        if (!data || data.type !== ActiveDropTargetEntityType.TAB) continue;

        const tabNode = droppableContainer.node.current;
        const rect = tabNode
          ? tabNode.getBoundingClientRect()
          : droppableContainer.rect.current;
        if (!rect) continue;

        const scrollerRect = tabNode?.parentElement?.getBoundingClientRect();
        const visibleRect: ClientRect = scrollerRect
          ? {
              left: Math.max(rect.left, scrollerRect.left),
              right: Math.min(rect.right, scrollerRect.right),
              top: Math.max(rect.top, scrollerRect.top),
              bottom: Math.min(rect.bottom, scrollerRect.bottom),
              width: 0,
              height: 0,
            }
          : rect;

        if (
          visibleRect.left >= visibleRect.right ||
          visibleRect.top >= visibleRect.bottom ||
          !isPointInsideRect(x, y, visibleRect)
        ) {
          continue;
        }

        const width = rect.width;
        const relX = width > 0 ? (x - rect.left) / width : 0;
        const targetIndex =
          relX > 0.5 ? (data.index ?? 0) + 1 : (data.index ?? 0);
        const parentRect = getContainerRect(data.containerId) ?? rect;

        return [
          {
            id: droppableContainer.id,
            data: {
              droppableContainer,
              value: {
                type: data.type,
                columnId: data.columnId,
                containerId: data.containerId,
                panelId: data.panelId,
                zone: DockZone.Center,
                index: targetIndex,
                rect: {
                  width: parentRect.width,
                  height: parentRect.height,
                },
              } satisfies ActiveDropTargetEntity,
            },
          },
        ];
      }
    }

    // Pass 2b: Tabset strip empty space (drop as last tab), reserving top lip for Top split
    if (zoneOptions.enableDropCenter) {
      for (const droppableContainer of droppableContainers) {
        const data = droppableContainer.data.current as
          | ActiveDropTargetEntity
          | undefined;
        if (!data || data.type !== ActiveDropTargetEntityType.TABSET) continue;

        const stripNode = droppableContainer.node.current;
        const rect = stripNode
          ? stripNode.getBoundingClientRect()
          : droppableContainer.rect.current;
        if (!rect || !isPointInsideRect(x, y, rect)) continue;

        const parentDroppable = getContainerDroppable(data.containerId);
        const parentData = parentDroppable?.data.current as
          | (ActiveDropTargetEntity & { isEmpty?: boolean })
          | undefined;
        const isParentEmpty = Boolean(parentData?.isEmpty);

        // Leave top 6px lip for DockZone.Top splits on non-empty containers
        if (zoneOptions.enableDropVertical && !isParentEmpty && y < rect.top + 6) {
          continue;
        }

        const parentRect = parentDroppable?.rect.current ?? rect;

        return [
          {
            id: droppableContainer.id,
            data: {
              droppableContainer,
              value: {
                type: data.type,
                columnId: data.columnId,
                containerId: data.containerId,
                zone: DockZone.Center,
                rect: {
                  width: parentRect.width,
                  height: parentRect.height,
                },
              } satisfies ActiveDropTargetEntity,
            },
          },
        ];
      }
    }

    // Pass 3: Standard containers (tab grouping vs vertical/horizontal splitting)
    for (const droppable of droppableContainers) {
      const data = droppable.data.current as
        | (ActiveDropTargetEntity & { isEmpty?: boolean })
        | undefined;

      if (
        !data ||
        data.type === ActiveDropTargetEntityType.TAB ||
        data.type === ActiveDropTargetEntityType.TABSET ||
        droppable.id === ActiveDropTargetEntityType.CANVAS_START ||
        droppable.id === ActiveDropTargetEntityType.CANVAS_END
      ) {
        continue;
      }

      const rect = droppable.rect.current;
      if (!rect || !isPointInsideRect(x, y, rect)) continue;

      const zone = calculateDockZone(
        rect,
        x,
        y,
        zoneOptions,
        Boolean(data.isEmpty),
      );

      return [
        {
          id: droppable.id,
          data: {
            droppableContainer: droppable,
            value: {
              type: ActiveDropTargetEntityType.CONTAINER,
              containerId: droppable.id as string,
              columnId: data.columnId,
              zone,
              rect: {
                width: rect.width,
                height: rect.height,
              },
            } satisfies ActiveDropTargetEntity,
          },
        },
      ];
    }

    return [];
  };
