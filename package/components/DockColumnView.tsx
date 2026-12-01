import React from "react";
import { ModelNodeColumn } from "../types/model";
import { useDocking } from "../hooks";
import styles from "../styles/DockColumn.module.css"
import DockContainerView from "./DockContainerView";

interface DockColumnViewProps {
  column: ModelNodeColumn;
}

const DockColumnView: React.FC<DockColumnViewProps> = ({ column }) => {
  const { maximizedContainerId } = useDocking();
  const containers = column.containers || [];

  const hasMaximizedContainer = Boolean(
    maximizedContainerId &&
    containers.some((container) => container.id === maximizedContainerId),
  );

  if(maximizedContainerId && !hasMaximizedContainer){
    return <div className={styles.hidden} aria-hidden="true" />;
  }

  const columnStyle: React.CSSProperties = hasMaximizedContainer
    ? { width: "100%", flex: 1 }
    : {
        width: `${column.width}px`,
        minWidth: column.minWidth ? `${column.minWidth}px` : undefined,
      };

  return (
    <div className="dock-column" style={columnStyle}>
       {
        containers.map((container) => (<DockContainerView key={container.id} container={container} hasMaximizedContainer={hasMaximizedContainer} column={column} />))
       }
    </div>
  );
};

export default DockColumnView;
