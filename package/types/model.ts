import React from "react";
import { DockDirection, DockNodeType } from "../enums/model";

export interface ModelNodePanel<TData = unknown> {
  id: string;
  title: string;
  component: string;
  width: number;
  minWidth: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  heightPercentage?: number;
  minHeightPercentage?: number;
  closable: boolean;
  data?: TData;
  renderTitle?: React.ReactNode;
}

/**
 * Unified recursive node interface representing columns, nested split groups (row/column),
 * and leaf containers holding panels.
 */
export interface ModelNode {
  id: string;
  type: DockNodeType;
  minWidth: number;
  width: number;
  direction?: DockDirection;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  sizePercentage?: number;
  children?: ModelNode[];
  panels?: ModelNodePanel[];
  activePanelId?: string;
}

export interface Model {
  columns: ModelNode[];
}
