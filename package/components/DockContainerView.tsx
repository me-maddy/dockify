import React from "react";
import { ModelNodeColumn, ModelNodeContainer } from "../types/model";
import { useDocking } from "../hooks";
import commonStyles from "../styles/Common.module.css";
import { useDroppable } from "@dnd-kit/core";
import { DockZone } from "../enums/dock";
import { DockDropOverlay } from "./DockDropOverlay";
import DockTabStrip from "./DockTabStrip";
import { ActiveDropTargetEntityType } from "../enums/dragEntityType";

interface DockContainerViewProps {
  column: ModelNodeColumn;
  container: ModelNodeContainer;
  hasMaximizedContainer: boolean;
}

const DockContainerView: React.FC<DockContainerViewProps> = ({
  column,
  container,
  hasMaximizedContainer,
}) => {
  const { maximizedContainerId, activeDropTargetEntity, factory } =
    useDocking();
  const isMaximized = maximizedContainerId === container.id;

  if (hasMaximizedContainer && !isMaximized) {
    return <div className={commonStyles.hidden} aria-hidden="true" />;
  }

  const panels = container.panels || [];
  const activePanelId = container.activePanelId || panels[0]?.id;
  const { setNodeRef } = useDroppable({
    id: container.id,
    data: {
      type: ActiveDropTargetEntityType.CONTAINER,
      columnId: column.id,
      containerId: container.id
    },
  });

  const isThisContainerTarget =
    activeDropTargetEntity?.containerId === container.id;

  // Show quadrant drop overlay when target is this container (and not an intra-tab reorder)
  const showDropOverlay =
    isThisContainerTarget &&
    activeDropTargetEntity?.zone &&
    (activeDropTargetEntity.zone !== DockZone.Center ||
      typeof activeDropTargetEntity.index !== "number");

  const style: React.CSSProperties = isMaximized
    ? { height: "100%", width: "100%", flex: 1 }
    : {
        height: `${container.heightPercentage || 100}%`,
        width: `${container.width}px`,
        flexShrink: 0,
        minWidth: container.minWidth ? `${container.minWidth}px` : undefined,
        minHeight: container.minHeightPercentage
          ? `${container.minHeightPercentage}%`
          : undefined,
        maxWidth: container.maxWidth ? `${container.maxWidth}px` : undefined,
      };

  return (
    <div ref={setNodeRef} className="dock-container" style={style}>
      {/* Visual Dock Drop Overlay */}
      {showDropOverlay && activeDropTargetEntity?.zone && (
        <DockDropOverlay zone={activeDropTargetEntity.zone} />
      )}

      {/* Header Strip with Draggable Tabs & Container Drag Handle */}
      <DockTabStrip
        panels={panels}
        activePanelId={activePanelId}
        columnId={column.id}
        containerId={container.id}
        isMaximized={isMaximized}
        container={container}
      />

      {/* Panel Body: DOM-preserving hidden tabs */}
      <div className="dock-panel-body">
        {panels.map((panel) => {
          const isActive = panel.id === activePanelId;

          return (
            <div
              key={panel.id}
              className={`${isActive ? "dock-panel-active" : "dock-panel-hidden"}`}
            >
              {factory(panel.component)}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DockContainerView;
