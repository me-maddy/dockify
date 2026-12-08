import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { ModelNode, ModelNodePanel } from "./model";

export type DropValidationFailureReason =
  | "too-narrow"
  | "too-short"
  | "too-small";

export interface DropValidationResult {
  isValid: boolean;
  reason?: DropValidationFailureReason;
  message?: string;
  requiredMinWidth: number;
  requiredMinHeight: number;
  availableWidth: number;
  availableHeight: number;
}

export interface ActiveDropTargetEntity {
  type: ActiveDropTargetEntityType;
  columnId?: string;
  containerId?: string;
  panelId?: string;
  zone?: DockZone;
  index?: number;
  rect?: {
    width: number;
    height: number;
  };
  validation?: DropValidationResult;
}

export interface ActiveDragEntity {
  type: ActiveDragEntityType;
  panel?: ModelNodePanel;
  container?: ModelNode;
  columnId: string;
  containerId: string;
}
