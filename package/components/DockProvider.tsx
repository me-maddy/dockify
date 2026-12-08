"use client";

import React, {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { DockFactory } from "../types/factory";
import { Model, ModelNodePanel } from "../types/model";
import { DockingOverflow, DockingTheme } from "../types/style";
import {
  addPanelToModel,
  findContainer,
  removeContainerFromModel,
  removePanelFromModel,
  selectPanelInModel,
} from "../utils/modelManager";
import { ActiveDragEntity, ActiveDropTargetEntity } from "../types/docking";
import { ActiveResizeState } from "../types/resize";
import {
  AddPanelToContainerHandlerProps,
  ClosePanelHandlerProps,
  SelectedPanelHandlerProps,
} from "../types/handlers";
import {
  AddPanelOptions,
  DockConfig,
  DockConfigInput,
  DockWidgetTemplate,
  EmptyContainerContext,
} from "../types/config";
import { resolveDockConfig } from "../config/defaults";
import { DockZone } from "../enums/dock";

export interface DockProviderProps extends PropsWithChildren {
  initialModel: Model;
  factory: DockFactory;
  config?: DockConfigInput;
  onModelChange: (model: Model) => void;
  availableWidgets?: DockWidgetTemplate[];
  onAddWidget?: (context: EmptyContainerContext) => void;
  renderEmptyContainer?: (context: EmptyContainerContext) => React.ReactNode;
  renderEmptyCanvas?: () => React.ReactNode;
}

export interface DockingContextValue {
  model: Model;
  factory: DockFactory;
  config: DockConfig;
  overflowX: DockingOverflow;
  overflowY: DockingOverflow;
  theme: DockingTheme;
  dockZoneThreshold: number;
  splitterSize: number;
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
  activeResizeState: ActiveResizeState | null;
  setActiveResizeState: React.Dispatch<
    React.SetStateAction<ActiveResizeState | null>
  >;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  canvasElementRef: React.RefObject<HTMLDivElement | null>;
  pendingScrollLeftRef: React.MutableRefObject<number | null>;
  savedScrollLeftRef: React.MutableRefObject<number | null>;
  availableWidgets?: DockWidgetTemplate[];
  onAddWidget?: (context: EmptyContainerContext) => void;
  renderEmptyContainer?: (context: EmptyContainerContext) => React.ReactNode;
  renderEmptyCanvas?: () => React.ReactNode;
  handleOnCloseContainer: (containerId: string) => void;
  handleOnClosePanel: (props: ClosePanelHandlerProps) => void;
  handleOnSelectPanel: (props: SelectedPanelHandlerProps) => void;
  handleOnAddPanelToContainer: (props: AddPanelToContainerHandlerProps) => void;
  addPanelToContainer: (
    containerId: string,
    panel: ModelNodePanel,
    options?: AddPanelOptions,
  ) => void;
  handleOnChangeModel: (newModel: Model) => void;
}

export const DockingContext = createContext<DockingContextValue | null>(null);

export function DockProvider({
  children,
  initialModel,
  factory,
  config: configInput,
  onModelChange,
  availableWidgets,
  onAddWidget,
  renderEmptyContainer,
  renderEmptyCanvas,
}: DockProviderProps) {
  const [model, setModel] = useState<Model>(initialModel);
  const [prevInitialModel, setPrevInitialModel] = useState<Model>(initialModel);
  const [activeDragEntity, setActiveDragEntity] =
    useState<ActiveDragEntity | null>(null);
  const [activeDropTargetEntity, setActiveDropTargetEntity] =
    useState<ActiveDropTargetEntity | null>(null);
  const [activeResizeState, setActiveResizeState] =
    useState<ActiveResizeState | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasElementRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollLeftRef = useRef<number | null>(null);
  const savedScrollLeftRef = useRef<number | null>(null);
  const [maximizedContainerId, setMaximizedContainerId] = useState<
    string | null
  >(null);

  if (initialModel !== prevInitialModel) {
    setPrevInitialModel(initialModel);
    setModel(initialModel);
    if (
      maximizedContainerId &&
      !findContainer(initialModel, maximizedContainerId)
    ) {
      setMaximizedContainerId(null);
    }
  }

  const config = useMemo<DockConfig>(() => {
    return resolveDockConfig({
      ...configInput
    });
  }, [
    configInput,
  ]);

  const toggleMaximizedContainer = useCallback(
    (containerId: string | null) => {
      if (containerId === null || maximizedContainerId === containerId) {
        if (maximizedContainerId !== null) {
          setMaximizedContainerId(null);
        }
        return;
      }

      if (maximizedContainerId === null) {
        savedScrollLeftRef.current =
          scrollContainerRef.current?.scrollLeft ?? 0;
      }
      setMaximizedContainerId(containerId);
    },
    [maximizedContainerId],
  );

  const handleOnChangeModel = useCallback(
    (newModel: Model) => {
      if (
        maximizedContainerId &&
        !findContainer(newModel, maximizedContainerId)
      ) {
        setMaximizedContainerId(null);
      }
      setModel(newModel);
      onModelChange(newModel);
    },
    [maximizedContainerId, onModelChange],
  );

  const handleOnCloseContainer = useCallback(
    (containerId: string) => {
      if (maximizedContainerId === containerId) {
        setMaximizedContainerId(null);
      }
      const newModel = removeContainerFromModel(model, containerId, config);
      handleOnChangeModel(newModel);
    },
    [config, handleOnChangeModel, maximizedContainerId, model],
  );

  const handleOnClosePanel = useCallback(
    ({ columnId, containerId, panelId }: ClosePanelHandlerProps) => {
      const newModel = removePanelFromModel(
        model,
        columnId,
        containerId,
        panelId,
        {
          removeEmptyContainer: config.behavior.removeEmptyContainerOnClose,
          config,
        },
      );
      handleOnChangeModel(newModel);
    },
    [config, handleOnChangeModel, model],
  );

  const handleOnSelectPanel = useCallback(
    ({ columnId, containerId, panelId }: SelectedPanelHandlerProps) => {
      const newModel = selectPanelInModel(
        model,
        columnId,
        containerId,
        panelId,
      );
      handleOnChangeModel(newModel);
    },
    [handleOnChangeModel, model],
  );

  const handleOnAddPanelToContainer = useCallback(
    ({
      columnId,
      containerId,
      panel,
      index,
      activate,
    }: AddPanelToContainerHandlerProps) => {
      const resolvedPanel: ModelNodePanel = {
        ...panel,
        minWidth: panel.minWidth || config.constraints.defaultPanelMinWidth,
        minHeight: panel.minHeight ?? config.constraints.defaultPanelMinHeight,
        width: panel.width || config.constraints.defaultPanelWidth,
      };
      const newModel = addPanelToModel(
        model,
        resolvedPanel,
        { columnId, containerId, zone: DockZone.Center, index, activate },
        config,
      );
      handleOnChangeModel(newModel);
    },
    [config, handleOnChangeModel, model],
  );

  const addPanelToContainer = useCallback(
    (
      containerId: string,
      panel: ModelNodePanel,
      options?: AddPanelOptions,
    ) => {
      handleOnAddPanelToContainer({
        containerId,
        panel,
        index: options?.index,
        activate: options?.activate,
      });
    },
    [handleOnAddPanelToContainer],
  );

  const value = useMemo<DockingContextValue>(
    () => ({
      model,
      factory,
      config,
      overflowX: config.overflowX,
      overflowY: config.overflowY,
      theme: config.theme,
      dockZoneThreshold: config.zones.dockZoneThreshold,
      splitterSize: config.splitterSize,
      onModelChange,
      activeDragEntity,
      setActiveDragEntity,
      maximizedContainerId,
      setMaximizedContainerId,
      toggleMaximizedContainer,
      activeDropTargetEntity,
      setActiveDropTargetEntity,
      activeResizeState,
      setActiveResizeState,
      scrollContainerRef,
      canvasElementRef,
      pendingScrollLeftRef,
      savedScrollLeftRef,
      availableWidgets,
      onAddWidget,
      renderEmptyContainer,
      renderEmptyCanvas,
      handleOnCloseContainer,
      handleOnClosePanel,
      handleOnSelectPanel,
      handleOnAddPanelToContainer,
      addPanelToContainer,
      handleOnChangeModel,
    }),
    [
      model,
      factory,
      config,
      onModelChange,
      activeDragEntity,
      maximizedContainerId,
      toggleMaximizedContainer,
      activeDropTargetEntity,
      activeResizeState,
      availableWidgets,
      onAddWidget,
      renderEmptyContainer,
      renderEmptyCanvas,
      handleOnCloseContainer,
      handleOnClosePanel,
      handleOnSelectPanel,
      handleOnAddPanelToContainer,
      addPanelToContainer,
      handleOnChangeModel,
    ],
  );

  return (
    <DockingContext.Provider value={value}>{children}</DockingContext.Provider>
  );
}
