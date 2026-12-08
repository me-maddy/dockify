"use client";

import React from "react";
import { ModelNode } from "../types/model";
import { useDocking } from "../hooks";
import styles from "../styles/DockColumn.module.css";
import commonStyles from "../styles/Common.module.css";
import { getColumnActualWidth, getNodeMinWidth } from "../utils/geometry";
import { nodeContainsContainer } from "../utils/modelManager";
import DockGroupView from "./DockGroupView";

interface DockColumnViewProps {
  column: ModelNode;
}

const DockColumnView: React.FC<DockColumnViewProps> = ({ column }) => {
  const { maximizedContainerId, config } = useDocking();

  const hasMaximizedContainer = Boolean(
    maximizedContainerId &&
      nodeContainsContainer(column, maximizedContainerId),
  );

  if (maximizedContainerId && !hasMaximizedContainer) {
    return <div className={commonStyles.hidden} aria-hidden="true" />;
  }

  const derivedMinWidth = getNodeMinWidth(column, config);
  const actualWidth = getColumnActualWidth(column, config);

  const columnStyle: React.CSSProperties = hasMaximizedContainer
    ? { width: "100%", flex: 1 }
    : {
        width: `${actualWidth}px`,
        minWidth: `${derivedMinWidth}px`,
      };

  return (
    <div className={styles.column} style={columnStyle}>
      <DockGroupView
        node={column}
        column={column}
        hasMaximizedContainer={hasMaximizedContainer}
        isTopLevel
      />
    </div>
  );
};

export default DockColumnView;
