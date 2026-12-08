import { ModelNodePanel } from "./model";

export interface ClosePanelHandlerProps {
  columnId: string;
  containerId: string;
  panelId: string;
}

export interface SelectedPanelHandlerProps {
  columnId: string;
  containerId: string;
  panelId: string;
}

export interface AddPanelToContainerHandlerProps {
  columnId?: string;
  containerId: string;
  panel: ModelNodePanel;
  index?: number;
  activate?: boolean;
}
