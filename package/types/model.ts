interface ModelNode {
    id: string,
    minWidth: number,
    width: number,
}

export interface ModelNodePanel<TData = any> extends ModelNode {
    title: string;
    maxWidth?: number;
    minHeightPercentage?: number;
    heightPercentage?: number;
    closable: boolean;
    data?: TData;
    component: string;
    renderTitle?: React.ReactNode;
}

export interface ModelNodeContainer extends ModelNode {
    panels: ModelNodePanel[];
    activePanelId: string;
    maxWidth?: number;
    minHeightPercentage?: number;
    heightPercentage?: number;
}

export interface ModelNodeColumn extends ModelNode {
    containers: ModelNodeContainer[]
}

export interface Model {
    columns: ModelNodeColumn[]
}