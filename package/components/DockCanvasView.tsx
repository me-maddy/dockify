"use client";

import React from "react";
import { Model } from "../types/model";
import DockColumnView from "./DockColumnView";

interface DockCanvasViewProps {
  model: Model;
}

const DockCanvasView: React.FC<DockCanvasViewProps> = ({ model }) => {
  return (
    <>
      {model.columns.map((column) => (
        <DockColumnView key={column.id} column={column} />
      ))}
    </>
  );
};

export default DockCanvasView;
