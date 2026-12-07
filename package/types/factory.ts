import React from "react";
import { ModelNodePanel } from "./model";

export type DockFactory = (
  component: string,
  panel?: ModelNodePanel,
) => React.ReactNode;
