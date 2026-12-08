"use client";

import React from "react";
import { DockDirection, DockNodeType } from "../enums/model";
import { ModelNode } from "../types/model";
import { useDocking } from "../hooks";
import { nodeContainsContainer } from "../utils/modelManager";
import commonStyles from "../styles/Common.module.css";
import styles from "../styles/DockColumn.module.css";
import DockContainerView from "./DockContainerView";

export interface DockGroupViewProps {
  node: ModelNode;
  column: ModelNode;
  hasMaximizedContainer: boolean;
  isTopLevel?: boolean;
}

const DockGroupView: React.FC<DockGroupViewProps> = ({
  node,
  column,
  hasMaximizedContainer,
  isTopLevel = false,
}) => {
  const { maximizedContainerId } = useDocking();

  if (node.type === DockNodeType.CONTAINER) {
    return (
      <DockContainerView
        column={column}
        container={node}
        hasMaximizedContainer={hasMaximizedContainer}
      />
    );
  }

  const containsMaximized = Boolean(
    maximizedContainerId &&
      nodeContainsContainer(node, maximizedContainerId),
  );

  if (hasMaximizedContainer && !containsMaximized) {
    return <div className={commonStyles.hidden} aria-hidden="true" />;
  }

  const isRow = node.direction === DockDirection.ROW;
  const children = node.children || [];

  const groupStyle: React.CSSProperties = isTopLevel
    ? {
        display: "flex",
        flexDirection: isRow ? "row" : "column",
        flex: "1 1 0%",
        width: "100%",
        height: "100%",
        minHeight: 0,
      }
    : hasMaximizedContainer
      ? {
          display: "flex",
          flexDirection: isRow ? "row" : "column",
          flex: "1 1 0%",
          width: "100%",
          height: "100%",
          minHeight: 0,
        }
      : {
          display: "flex",
          flexDirection: isRow ? "row" : "column",
          flex: `${node.sizePercentage ?? 100} 1 0%`,
          minWidth: isRow ? `${node.minWidth}px` : 0,
          minHeight: 0,
        };

  return (
    <div
      className={styles.group}
      style={groupStyle}
      data-dockify-node-id={node.id}
    >
      {children.map((child) => (
        <DockGroupView
          key={child.id}
          node={child}
          column={column}
          hasMaximizedContainer={hasMaximizedContainer}
        />
      ))}
    </div>
  );
};

export default DockGroupView;
