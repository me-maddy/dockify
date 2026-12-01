interface ModelNode {
    id: string,
    minWidth: number,
    width: number,
}

interface ModelNodePanel<TData = any> extends ModelNode {
    title?: string;
    maxWidth?: number;
    minHeightPercentage?: number;
    heightPercentage?: number;
    closable: boolean;
    data?: TData;
    component: React.ComponentType<any>;
    renderTitle?: React.ReactNode;
}

interface ModelNodeContainer extends ModelNode {
    panels: ModelNodePanel[];
    activePanelId: string;
    maxWidth?: number;
    minHeightPercentage?: number;
    heightPercentage?: number;
}

interface ModelNodeColumn extends ModelNode {
    containers: ModelNodeContainer[]
}

export interface Model {
    columns: ModelNodeColumn[]
}