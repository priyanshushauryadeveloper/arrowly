import React, { useEffect, useState, useRef } from 'react';
import { TransformWrapper, TransformComponent, ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { motion } from 'motion/react';

interface ViewportControllerProps {
    levelKey: string;
    levelSize: number;
    children: React.ReactNode;
    onZoom?: () => void;
}

export function ViewportController({ levelKey, levelSize, children, onZoom }: ViewportControllerProps) {
    const [minZoom, setMinZoom] = useState<number | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const transformComponentRef = useRef<ReactZoomPanPinchRef>(null);

    useEffect(() => {
        if (!containerRef.current) return;
        
        const observer = new ResizeObserver((entries) => {
            for (let entry of entries) {
                const { width, height } = entry.contentRect;
                if (width === 0 || height === 0) continue;
                
                // Fit board to 95% of available container space
                const boardPx = levelSize * 100;
                const calculatedZoom = Math.min((width * 0.95) / boardPx, (height * 0.95) / boardPx);
                
                setMinZoom(calculatedZoom);
            }
        });
        
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, [levelSize]);

    useEffect(() => {
        if (minZoom === null || !transformComponentRef.current) return;
        
        // Force centering on mount/minZoom ready
        const ref = transformComponentRef.current;
        setTimeout(() => {
            ref.centerView(minZoom, 0);
        }, 50);
    }, [minZoom, levelKey]);

    // Auto zoom animation on level start
    useEffect(() => {
        if (minZoom === null || !transformComponentRef.current) return;

        const ref = transformComponentRef.current;
        if (!ref || !ref.instance) return;

        const { setTransform, instance } = ref;

        // If this is a resize event (not a new level), and we are zoomed out,
        // update the transform to match the new minZoom
        const currentScale = (instance as any)?.transformState?.scale;
        const minScale = (instance as any)?.setup?.minScale || 0;
        
        if (currentScale !== undefined) {
            const isZoomedOut = Math.abs(currentScale - minScale) < 0.05;

            if (isZoomedOut) {
                ref.centerView(minZoom, 200, "easeOutCubic");
            }
        }

        // Start animation after a short delay to allow the level to mount ONLY on new levelKey
        // We'll use a ref to track the last levelKey we animated
    }, [minZoom]);

    const lastAnimatedKey = useRef<string>("");

    useEffect(() => {
        if (minZoom === null || !transformComponentRef.current || lastAnimatedKey.current === levelKey) return;
        
        lastAnimatedKey.current = levelKey;
        const { zoomIn, zoomOut } = transformComponentRef.current;

        const timer = setTimeout(() => {
            zoomIn(0.4, 800, "easeOutCubic");
            setTimeout(() => {
                // Use centerView instead of zoomOut to ensure we return to the perfect center
                transformComponentRef.current?.centerView(minZoom, 1000, "easeInOutCubic");
            }, 1000);
        }, 600);

        return () => clearTimeout(timer);
    }, [levelKey, minZoom]);

    return (
        <div ref={containerRef} className="w-full h-full relative flex items-center justify-center">
            {minZoom !== null && (
                <TransformWrapper 
                    ref={transformComponentRef}
                    key={`viewport-${levelKey}`}
                    initialScale={minZoom}
                    minScale={minZoom}
                    maxScale={minZoom * 2}
                    centerOnInit={true}
                    limitToBounds={true}
                    centerZoomedOut={true}
                    wheel={{ step: 0.1 }}
                    pinch={{ step: 5 }}
                    doubleClick={{ disabled: true }}
                    panning={{ velocityDisabled: true }}
                    onZoom={onZoom}
                >
                    {() => (
                        <TransformComponent 
                            wrapperStyle={{ width: '100%', height: '100%' }}
                            contentStyle={{ width: 'max-content', height: 'max-content' }}
                        >
                            <motion.div 
                                key={"anim-" + levelKey}
                                initial={{ scale: 0.2, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                                style={{ width: levelSize * 100, height: levelSize * 100 }}
                            >
                                {children}
                            </motion.div>
                        </TransformComponent>
                    )}
                </TransformWrapper>
            )}
        </div>
    );
}
