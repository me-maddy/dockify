import { DockZone } from "../enums/dock";
import {
  ActiveDragEntityType,
  ActiveDropTargetEntityType,
} from "../enums/dragEntityType";
import { ModelNodeContainer, ModelNodePanel } from "./model";

export interface ActiveDropTargetEntity {
  type: ActiveDropTargetEntityType;
  columnId?: string;
  containerId?: string;
  panelId?: string;
  zone?: DockZone;
  index?: number;
}

export interface ActiveDragEntity {
  type: ActiveDragEntityType;
  panel?: ModelNodePanel;
  container?: ModelNodeContainer;
  columnId: string;
  containerId: string;
}
