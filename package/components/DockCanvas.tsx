import React, { useCallback, useMemo, useRef } from 'react';
import { useDocking } from '../hooks';
import styles from '../styles/DockCanvas.module.css';
import EmptyColumnState from './EmptyColumnState';
import { DndContext, DragStartEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { dockCollisionDetection } from '../utils/dockCollisionDetection';
import { DockShield } from './DockShield';

export interface DockCanvasProps {
    className?: string;
}

const DockCanvas: React.FC<DockCanvasProps> = ({ className }) => {
    const { model, theme, splitterSize, dockZonethreshold, activeDragEntity, maximizedContainerId } = useDocking();
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    if (model.columns.length === 0) {
        return <EmptyColumnState className={className} />
    }

    // Sensors: 6px distance threshold prevents tab clicks from inadvertently firing drag
    const sensor = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

    // Custom collision detection with tab reordering and quadrant splitting
    const collisionDetection = useMemo(() => {
        return dockCollisionDetection(dockZonethreshold);
    }, [dockZonethreshold]);

    const handleDragStart = useCallback((event: DragStartEvent) => {
        const data = event.active.data.current;
    }, []);

    return (
        <DndContext sensors={sensor} collisionDetection={collisionDetection} autoScroll={{
            threshold: { x: 0.1, y: 0.1 }, acceleration: 10
        }} onDragStart={handleDragStart}>
            <div className={`${styles.canvas} dockify-canvas ${className ?? ''}`} data-theme={theme}>
                {/* Pointer Shield for canvas/iframe charts during drags */}
                <DockShield isDragging={Boolean(activeDragEntity)} />

                <div ref={scrollContainerRef} className={styles["dock-canvas-scroll-container"]}></div>
            </div>
        </DndContext>
    );
};

export default DockCanvas;
