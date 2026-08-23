import React from 'react';
import { Shape } from '../lib/types';
import { getMaskForLevel } from '../lib/levelGenerator';
import { motion } from 'motion/react';
import { TutorialHand } from './TutorialHand';

interface BoardProps {
    size: number;
    levelIndex: number;
    baseLevelIndex?: number;
    shapes: Shape[];
    escapedShapes: Set<string>;
    shakingShapeId: string | null;
    highlightShapeId?: string | null;
    onShapeClick: (id: string) => void;
    showGrid: boolean;
}

function ShapeView({ shape, isEscaping, isShaking, isHighlighted, onClick, size }: { shape: Shape, isEscaping: boolean, isShaking: boolean, isHighlighted: boolean, onClick: () => void, size: number }) {
    const cs = 100;
    const r = 50;
    const n = shape.path.length;
    
    let normalD = '';
    if (n === 1) {
        const p = shape.path[0];
        normalD = `M ${p.x * cs + r} ${p.y * cs + r} L ${p.x * cs + r + 0.01} ${p.y * cs + r}`;
    } else {
        normalD = `M ${shape.path[0].x * cs + r} ${shape.path[0].y * cs + r}`;
        for (let i = 1; i < n; i++) {
            normalD += ` L ${shape.path[i].x * cs + r} ${shape.path[i].y * cs + r}`;
        }
    }

    const lastP = shape.path[n - 1];
    const hx = lastP.x * cs + r;
    const hy = lastP.y * cs + r;

    // Calculate straight path for unbending animation
    let straightD = '';
    if (n === 1) {
        straightD = normalD;
    } else {
        const dists = new Array(n).fill(0);
        for (let i = n - 2; i >= 0; i--) {
            const dx = (shape.path[i+1].x - shape.path[i].x) * cs;
            const dy = (shape.path[i+1].y - shape.path[i].y) * cs;
            const segLen = Math.sqrt(dx*dx + dy*dy);
            dists[i] = dists[i+1] + segLen;
        }

        let vx = 0, vy = 0;
        if (shape.dir === 'RIGHT') vx = 1;
        else if (shape.dir === 'LEFT') vx = -1;
        else if (shape.dir === 'DOWN') vy = 1;
        else if (shape.dir === 'UP') vy = -1;

        for (let i = 0; i < n; i++) {
            const sx = hx - dists[i] * vx;
            const sy = hy - dists[i] * vy;
            if (i === 0) straightD += `M ${sx} ${sy}`;
            else straightD += ` L ${sx} ${sy}`;
        }
    }

    const currentD = isEscaping ? straightD : normalD;

    let angle = 0;
    if (shape.dir === 'RIGHT') angle = 0;
    else if (shape.dir === 'DOWN') angle = 90;
    else if (shape.dir === 'LEFT') angle = 180;
    else if (shape.dir === 'UP') angle = -90;

    const arrowX = hx;
    const arrowY = hy;
    
    let cellsToEdge = 0;
    const headX = lastP.x;
    const headY = lastP.y;
    
    if (shape.dir === 'RIGHT') cellsToEdge = size - 1 - headX;
    else if (shape.dir === 'LEFT') cellsToEdge = headX;
    else if (shape.dir === 'DOWN') cellsToEdge = size - 1 - headY;
    else if (shape.dir === 'UP') cellsToEdge = headY;

    // PRD: dist = cells * cs + small overshoot (1.5 cells) + length of shape to ensure full clear
    const distPx = (cellsToEdge + n + 0.5) * cs; 
    
    const targetSpeed = 2000;
    const slideDuration = Math.min(0.55, Math.max(0.22, distPx / targetSpeed));
    const opacityDelay = 0.07 + Math.max(0, slideDuration - 0.13); // Wait until edge

    const tx = isEscaping ? (shape.dir === 'RIGHT' ? distPx : shape.dir === 'LEFT' ? -distPx : 0) : 0;
    const ty = isEscaping ? (shape.dir === 'DOWN' ? distPx : shape.dir === 'UP' ? -distPx : 0) : 0;

    const shakeAnimX = isShaking && (shape.dir === 'LEFT' || shape.dir === 'RIGHT') ? [0, -10, 10, -10, 10, 0] : 0;
    const shakeAnimY = isShaking && (shape.dir === 'UP' || shape.dir === 'DOWN') ? [0, -10, 10, -10, 10, 0] : 0;

    return (
        <motion.g
            onClick={onClick}
            onKeyDown={(e: React.KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClick();
                }
            }}
            tabIndex={isEscaping ? -1 : 0}
            className="shape-focus-ring"
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ 
                x: isEscaping ? tx : shakeAnimX, 
                y: isEscaping ? ty : shakeAnimY,
                opacity: isEscaping ? 0 : 1,
                scale: isEscaping ? 0.94 : 1
            }}
            transition={{ 
                x: { delay: isEscaping ? 0.07 : 0, duration: isEscaping ? slideDuration : 0.3, ease: isEscaping ? "easeIn" : "easeInOut" },
                y: { delay: isEscaping ? 0.07 : 0, duration: isEscaping ? slideDuration : 0.3, ease: isEscaping ? "easeIn" : "easeInOut" },
                opacity: { delay: isEscaping ? opacityDelay : 0, duration: 0.13 },
                scale: { duration: 0.07, ease: "easeOut" }
            }}
            style={{ cursor: 'pointer' }}
            whileHover={!isEscaping ? { scale: 1.02 } : {}}
        >
            {/* Invisible thick path for easier tapping on mobile */}
            <motion.path 
                initial={false}
                animate={{ d: currentD }}
                transition={{ duration: 0.35, ease: "easeOut", delay: isEscaping ? 0.07 : 0 }}
                stroke="transparent" 
                strokeWidth="60" 
                strokeLinecap="square" 
                strokeLinejoin="miter" 
                fill="none" 
            />
            {/* Visible thin maze-like path */}
            <motion.path 
                initial={false}
                animate={{ d: currentD }}
                transition={{ duration: 0.35, ease: "easeOut", delay: isEscaping ? 0.07 : 0 }}
                stroke={isHighlighted ? "#3B82F6" : isShaking ? "#FF667D" : shape.color} 
                strokeWidth="16" 
                strokeLinecap="square" 
                strokeLinejoin="miter" 
                fill="none" 
            />
            {/* Open arrowhead tip (Chevron) */}
            <g transform={`translate(${arrowX}, ${arrowY}) rotate(${angle})`}>
                <path d="M-15,-18 L0,0 L-15,18" stroke={isHighlighted ? "#3B82F6" : isShaking ? "#FF667D" : shape.color} strokeWidth="16" strokeLinecap="square" strokeLinejoin="miter" fill="none" />
            </g>
        </motion.g>
    );
}

export function Board({ size, levelIndex, baseLevelIndex, shapes, escapedShapes, shakingShapeId, highlightShapeId, onShapeClick, showGrid }: BoardProps) {
    
    const watermarkPath = React.useMemo(() => {
        const maskFn = getMaskForLevel(baseLevelIndex ?? levelIndex);
        let d = '';
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (maskFn(x / (size - 1 || 1), y / (size - 1 || 1))) {
                    d += `M${x * 100},${y * 100} h100 v100 h-100 Z `;
                }
            }
        }
        return d;
    }, [levelIndex, baseLevelIndex, size]);

    return (
        <svg 
            viewBox={`0 0 ${size * 100} ${size * 100}`} 
            style={{ width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%', overflow: 'visible' }}
        >
            {/* Background Watermark */}
            <path 
                d={watermarkPath}
                fill="#2D2A26" 
                opacity="0.03"
            />

            
{showGrid && (
                <g className="grid-lines">
                    {Array.from({ length: size }).map((_, x) => (
                        <line key={`v-${x}`} x1={x * 100 + 50} y1={-1000} x2={x * 100 + 50} y2={size * 100 + 1000} stroke="#D9DCE8" strokeWidth="4" opacity="0.6" strokeLinecap="round" />
                    ))}
                    {Array.from({ length: size }).map((_, y) => (
                        <line key={`h-${y}`} x1={-1000} y1={y * 100 + 50} x2={size * 100 + 1000} y2={y * 100 + 50} stroke="#D9DCE8" strokeWidth="4" opacity="0.6" strokeLinecap="round" />
                    ))}
                </g>
            )}
            
            {/* Draw unescaped shapes. Since they have no z-index in SVG, order matters.
                We render all shapes so that animations can play out, but escaping ones
                should be rendered on top if possible, or just normal order. */}
            {shapes.map(shape => (
                <g key={shape.id}>
                    <ShapeView 
                        shape={shape} 
                        isEscaping={escapedShapes.has(shape.id)} 
                        isShaking={shakingShapeId === shape.id}
                        isHighlighted={highlightShapeId === shape.id}
                        onClick={() => onShapeClick(shape.id)}
                        size={size}
                    />
                </g>
            ))}

            {/* Level 1 Animated Tutorial Hand */}
            <TutorialHand 
                levelIndex={levelIndex}
                shapes={shapes}
                escapedShapes={escapedShapes}
                size={size}
            />
        </svg>
    );
}
