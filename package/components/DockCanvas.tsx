import React, { useCallback, useMemo, useRef } from "react";
import { useDocking } from "../hooks";
import styles from "../styles/DockCanvas.module.css";
import EmptyColumnState from "./EmptyColumnState";
import {
  Collision,
  DndContext,
  DragEndEvent,
  DragMoveEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { dockCollisionDetection } from "../utils/dockCollisionDetection";
import { DockShield } from "./DockShield";
import {
  calculateCanvasActualWidth,
  calculateCanvasMinWidth,
} from "../utils/geometry";
import { CanvasEndDropZone } from "./CanvasEndDropZone";
import DockCanvasView from "./DockCanvasView";
import DragPreview from "./DragPreview";
import { ActiveDragEntityType, ActiveDropTargetEntityType } from "../enums/dragEntityType";
import { ActiveDragEntity, ActiveDropTargetEntity } from "../types/docking";
import { dockContainerInLayout } from "../utils/modelManager";

export interface DockCanvasProps {
  className?: string;
}

const DockCanvas: React.FC<DockCanvasProps> = ({ className }) => {
  const {
    model,
    theme,
    splitterSize,
    dockZonethreshold,
    activeDragEntity,
    maximizedContainerId,
    activeDropTargetEntity,
    setActiveDropTargetEntity,
    setActiveDragEntity,
  } = useDocking();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  if (!model.columns || model.columns.length === 0) {
    return <EmptyColumnState className={className} />;
  }

  // Sensors: 6px distance threshold prevents tab clicks from inadvertently firing drag
  const sensor = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  // Custom collision detection with tab reordering and quadrant splitting
  const collisionDetection = useMemo(() => {
    return dockCollisionDetection(dockZonethreshold);
  }, [dockZonethreshold]);

  // update drop target entity from the collisions
  const updateDropTargetFromCollisions = useCallback(
    (collisions: Collision[] | null) => {
      if (!collisions || collisions.length === 0) {
        setActiveDropTargetEntity(null);
        return;
      }

      const firstCollision = collisions[0];
      const collisionValue = firstCollision.data?.value as
        | ActiveDropTargetEntity
        | undefined;
      if (collisionValue) {
        setActiveDropTargetEntity(collisionValue);
      } else {
        setActiveDropTargetEntity(null);
      }
    },
    [],
  );

  // Drag-and-drop docking handlers
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current as ActiveDragEntity | undefined;
    setActiveDragEntity(data ?? null);
  }, []);

  const handleDragMove = useCallback(
    (event: DragMoveEvent) => {
      updateDropTargetFromCollisions(event.collisions);
    },
    [updateDropTargetFromCollisions],
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      updateDropTargetFromCollisions(event.collisions);
    },
    [updateDropTargetFromCollisions],
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragEntity(null);
    setActiveDropTargetEntity(null);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const data = event.active.data.current as ActiveDragEntity;

      if(activeDropTargetEntity){
        if(data.type === ActiveDragEntityType.CONTAINER && data.containerId && data.columnId){
            
        }
      }

      if (activeDropTargetEntity) {
        // if (data?.type === "container" && data.containerId && data.columnId) {
        //   const next = dockContainerInLayout(
        //     model,
            
        //     data.containerId,
        //     activeDropTarget.containerId || "canvas-end",
        //     activeDropTarget.zone,
        //   );
        //   notifyChange(next);
        // } else if (data?.panel || event.active.id) {
        //   const panelId = (data?.panel?.id || event.active.id) as string;
        //   const next = dockPanelInLayout(
        //     currentLayout,
        //     panelId,
        //     activeDropTarget.containerId || "canvas-end",
        //     activeDropTarget.zone,
        //     activeDropTarget.targetIndex,
        //   );
        //   notifyChange(next);
        // }
      }

      setActiveDragEntity(null);
      setActiveDropTargetEntity(null);
    },
    [activeDropTargetEntity, model],
  );

  const isMaximizedMode = useMemo(
    () => Boolean(maximizedContainerId),
    [maximizedContainerId],
  );

  const canvasMinWidth = useMemo(() => {
    return calculateCanvasMinWidth(model, splitterSize);
  }, [model, splitterSize]);

  // Canvas geometry calculations
  const canvasWidth = useMemo(() => {
    return calculateCanvasActualWidth(model, splitterSize);
  }, [model, splitterSize]);

  return (
    <DndContext
      sensors={sensor}
      collisionDetection={collisionDetection}
      autoScroll={{
        threshold: { x: 0.1, y: 0.1 },
        acceleration: 10,
      }}
      onDragStart={handleDragStart}
    >
      <div
        className={`${styles.canvas} dockify-canvas ${className ?? ""}`}
        data-theme={theme}
      >
        {/* Pointer Shield for canvas/iframe charts during drags */}
        <DockShield isDragging={Boolean(activeDragEntity)} />

        <div
          ref={scrollContainerRef}
          className={`${styles["dock-canvas-scroll-container"]} ${isMaximizedMode ? styles["overflow-hidden"] : ""}`}
        >
          <div
            className={styles["dock-canvas-track"]}
            style={{
              minWidth: isMaximizedMode
                ? "100%"
                : canvasMinWidth > 0
                  ? `${canvasMinWidth}px`
                  : "100%",
              width: isMaximizedMode
                ? "100%"
                : canvasWidth > 0
                  ? `max(100%, ${canvasWidth}px)`
                  : "100%",
            }}
          >
            <DockCanvasView model={model} />
            <CanvasEndDropZone
              isDragging={Boolean(activeDragEntity && !maximizedContainerId)}
              isHovered={
                activeDropTargetEntity?.type ===
                ActiveDropTargetEntityType.CANVAS_END
              }
            />
            {/* Drag Overlay: Floating Tab or Full Container Preview Following Pointer */}
            <DragPreview />
          </div>
        </div>
      </div>
    </DndContext>
  );
};

export default DockCanvas;
