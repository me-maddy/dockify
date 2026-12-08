"use client";

import { useCallback, useId, useMemo } from "react";
import {
  Collision,
  DragEndEvent,
  DragMoveEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useDocking } from "./useDocking";
import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { ActiveDragEntity, ActiveDropTargetEntity } from "../types/docking";
import { dockCollisionDetection } from "../utils/dockCollisionDetection";
import { validateDropTarget } from "../utils/constraints";
import { dockContainerInModel, dockPanelInModel } from "../utils/modelManager";

export function useDockDragHandlers() {
  const {
    model,
    config,
    maximizedContainerId,
    activeDragEntity,
    activeDropTargetEntity,
    setActiveDragEntity,
    setActiveDropTargetEntity,
    handleOnChangeModel,
  } = useDocking();

  const dndContextId = useId();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: config.drag.activationDistance,
      },
    }),
  );

  const collisionDetection = useMemo(() => {
    return dockCollisionDetection(config.zones);
  }, [config.zones]);

  const resolveDropTarget = useCallback(
    (
      collisions: Collision[] | null | undefined,
      dragEntity: ActiveDragEntity | null,
    ): ActiveDropTargetEntity | null => {
      if (!collisions || collisions.length === 0) {
        return null;
      }

      const rawTarget = collisions[0].data?.value as
        | ActiveDropTargetEntity
        | undefined;
      if (!rawTarget) {
        return null;
      }

      if (maximizedContainerId) {
        const isSameMaximizedTabReorder =
          dragEntity?.type === ActiveDragEntityType.PANEL &&
          rawTarget.containerId === maximizedContainerId &&
          rawTarget.zone === DockZone.Center;
        if (!isSameMaximizedTabReorder) {
          return null;
        }
      }

      const validation = validateDropTarget(
        model,
        dragEntity,
        rawTarget,
        config,
      );

      return {
        ...rawTarget,
        validation: validation ?? undefined,
      };
    },
    [model, config, maximizedContainerId],
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const data = event.active.data.current as ActiveDragEntity | undefined;
      setActiveDragEntity(data ?? null);
    },
    [setActiveDragEntity],
  );

  const handleDragMove = useCallback(
    (event: DragMoveEvent) => {
      const dragEntity =
        (event.active.data.current as ActiveDragEntity | undefined) ??
        activeDragEntity;
      setActiveDropTargetEntity(
        resolveDropTarget(event.collisions, dragEntity),
      );
    },
    [activeDragEntity, resolveDropTarget, setActiveDropTargetEntity],
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const dragEntity =
        (event.active.data.current as ActiveDragEntity | undefined) ??
        activeDragEntity;
      setActiveDropTargetEntity(
        resolveDropTarget(event.collisions, dragEntity),
      );
    },
    [activeDragEntity, resolveDropTarget, setActiveDropTargetEntity],
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragEntity(null);
    setActiveDropTargetEntity(null);
  }, [setActiveDragEntity, setActiveDropTargetEntity]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const dragEntity = event.active.data.current as
        | ActiveDragEntity
        | undefined;
      const dropTarget =
        resolveDropTarget(event.collisions, dragEntity ?? null) ??
        activeDropTargetEntity;

      const isValidDrop = dropTarget?.validation?.isValid !== false;

      if (dragEntity && dropTarget && isValidDrop) {
        if (
          dragEntity.type === ActiveDragEntityType.CONTAINER &&
          dragEntity.containerId &&
          dragEntity.columnId &&
          dropTarget.containerId
        ) {
          const next = dockContainerInModel(
            model,
            dragEntity.containerId,
            dropTarget.type,
            dropTarget.containerId,
            dropTarget.zone,
            config,
          );
          handleOnChangeModel(next);
        } else if (
          dragEntity.type === ActiveDragEntityType.PANEL &&
          dragEntity.panel?.id &&
          dragEntity.columnId &&
          dragEntity.containerId &&
          dropTarget.containerId &&
          dropTarget.type
        ) {
          const zone = dropTarget.zone;
          if (
            zone ||
            dropTarget.type === ActiveDropTargetEntityType.CANVAS_START ||
            dropTarget.type === ActiveDropTargetEntityType.CANVAS_END
          ) {
            const next = dockPanelInModel(
              model,
              dragEntity.panel.id,
              dropTarget.type,
              dropTarget.containerId,
              zone!,
              dropTarget.index,
              config,
            );
            handleOnChangeModel(next);
          }
        }
      }

      setActiveDragEntity(null);
      setActiveDropTargetEntity(null);
    },
    [
      activeDropTargetEntity,
      config,
      handleOnChangeModel,
      model,
      resolveDropTarget,
      setActiveDragEntity,
      setActiveDropTargetEntity,
    ],
  );

  return {
    dndContextId,
    sensors,
    collisionDetection,
    handleDragStart,
    handleDragMove,
    handleDragOver,
    handleDragCancel,
    handleDragEnd,
  };
}
