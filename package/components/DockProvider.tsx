"use client";

import React, {
  createContext,
  useCallback,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { DockFactory } from "../types/factory";
import { Model } from "../types/model";
import { DockingOverflow, DockingTheme } from "../types/style";
import {
  removeContainerFromModel,
  removePanelFromModel,
  selectPanelInModel,
} from "../utils/modelManager";
import { ActiveDragEntity, ActiveDropTargetEntity } from "../types/docking";
import {
  ClosePanelHandlerProps,
  SelectedPanelHandlerProps,
} from "../types/handlers";

export interface DockProviderProps extends PropsWithChildren {
  initialModel: Model;
  factory: DockFactory;
  overflowX?: DockingOverflow;
  overflowY?: DockingOverflow;
  theme?: DockingTheme;
  dockZonethreshold?: number;
  splitterSize?: number;
  onModelChange: (model: Model) => void;
}

export interface DockingContextValue {
  model: Model;
  factory: DockFactory;
  overflowX: DockingOverflow;
  overflowY: DockingOverflow;
  theme: DockingTheme;
  dockZonethreshold?: number;
  splitterSize?: number;
  onModelChange: (model: Model) => void;
  activeDragEntity: ActiveDragEntity | null;
  setActiveDragEntity: React.Dispatch<
    React.SetStateAction<ActiveDragEntity | null>
  >;
  maximizedContainerId: string | null;
  setMaximizedContainerId: React.Dispatch<React.SetStateAction<string | null>>;
  toggleMaximizedContainer: (containerId: string | null) => void;
  activeDropTargetEntity: ActiveDropTargetEntity | null;
  setActiveDropTargetEntity: React.Dispatch<
    React.SetStateAction<ActiveDropTargetEntity | null>
  >;
  handleOnCloseContainer: (containerId: string) => void;
  handleOnClosePanel: (props: ClosePanelHandlerProps) => void;
  handleOnSelectPanel: (props: SelectedPanelHandlerProps) => void;
  handleOnChangeModel: (newModel: Model) => void;
}

export const DockingContext = createContext<DockingContextValue | null>(null);

export function DockProvider({
  children,
  initialModel,
  factory,
  overflowX = DockingOverflow.VISIBLE,
  overflowY = DockingOverflow.VISIBLE,
  theme = DockingTheme.LIGHT,
  dockZonethreshold,
  splitterSize,
  onModelChange,
}: DockProviderProps) {
  const [model, setModel] = useState<Model>(initialModel);
  const [activeDragEntity, setActiveDragEntity] =
    useState<ActiveDragEntity | null>(null);
  const [activeDropTargetEntity, setActiveDropTargetEntity] =
    useState<ActiveDropTargetEntity | null>(null);
  const [maximizedContainerId, setMaximizedContainerId] = useState<
    string | null
  >(null);

  const toggleMaximizedContainer = useCallback(
    (containerId: string | null) => {
      setMaximizedContainerId((prevId) =>
        prevId === containerId ? null : containerId,
      );
    },
    [setMaximizedContainerId],
  );

  const handleOnCloseContainer = useCallback(
    (containerId: string) => {
      if (maximizedContainerId === containerId) {
        setMaximizedContainerId(null);
      }
      const newModel = removeContainerFromModel(model, containerId);
      setModel(newModel);
      onModelChange(newModel);
    },
    [
      maximizedContainerId,
      model,
      onModelChange,
      setMaximizedContainerId,
      setModel,
      removeContainerFromModel,
    ],
  );

  const handleOnClosePanel = useCallback(
    ({ columnId, containerId, panelId }: ClosePanelHandlerProps) => {
      const newModel = removePanelFromModel(
        model,
        columnId,
        containerId,
        panelId,
      );
      setModel(newModel);
      onModelChange(newModel);
    },
    [model, onModelChange, setModel, removePanelFromModel],
  );

  const handleOnSelectPanel = useCallback(
    ({ columnId, containerId, panelId }: SelectedPanelHandlerProps) => {
      const newModel = selectPanelInModel(
        model,
        columnId,
        containerId,
        panelId,
      );
      setModel(newModel);
      onModelChange(newModel);
    },
    [model, onModelChange, setModel, selectPanelInModel],
  );

  const handleOnChangeModel = useCallback((newModel: Model) => {
    setModel(newModel);
    onModelChange(newModel);
  }, [setModel, onModelChange])

  const value = useMemo(
    () => ({
      model,
      factory,
      overflowX,
      overflowY,
      theme,
      onModelChange,
      dockZonethreshold,
      splitterSize,
      activeDragEntity,
      setActiveDragEntity,
      maximizedContainerId,
      setMaximizedContainerId,
      toggleMaximizedContainer,
      activeDropTargetEntity,
      setActiveDropTargetEntity,
      handleOnCloseContainer,
      handleOnClosePanel,
      handleOnSelectPanel,
      handleOnChangeModel
    }),
    [
      model,
      factory,
      overflowX,
      overflowY,
      theme,
      onModelChange,
      dockZonethreshold,
      splitterSize,
      activeDragEntity,
      setActiveDragEntity,
      maximizedContainerId,
      setMaximizedContainerId,
      toggleMaximizedContainer,
      activeDropTargetEntity,
      setActiveDropTargetEntity,
      handleOnCloseContainer,
      handleOnClosePanel,
      handleOnSelectPanel,
      handleOnChangeModel
    ],
  );

  return (
    <DockingContext.Provider value={value}>{children}</DockingContext.Provider>
  );
}
