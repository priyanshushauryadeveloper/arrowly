import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shape } from '../lib/types';
import { canShapeEscape } from '../lib/levelGenerator';

interface TutorialHandProps {
    levelIndex: number;
    shapes: Shape[];
    escapedShapes: Set<string>;
    size: number;
}

export function TutorialHand({ levelIndex, shapes, escapedShapes, size }: TutorialHandProps) {
    if (levelIndex !== 1) return null;

    // Find the next free shape that can escape
    const remainingShapes = shapes.filter(s => !escapedShapes.has(s.id));
    if (remainingShapes.length === 0) return null;

    const targetShape = remainingShapes.find(s => canShapeEscape(s, shapes, size, escapedShapes)) || remainingShapes[0];
    if (!targetShape) return null;

    const lastP = targetShape.path[targetShape.path.length - 1];
    // Cell center coordinates
    const targetX = lastP.x * 100 + 50;
    const targetY = lastP.y * 100 + 50;

    // Slightly adjust touch point based on arrow direction so the finger touches the arrowhead tip
    let touchOffsetX = 0;
    let touchOffsetY = 0;
    if (targetShape.dir === 'UP') {
        touchOffsetY = -16;
    } else if (targetShape.dir === 'DOWN') {
        touchOffsetY = 16;
    } else if (targetShape.dir === 'LEFT') {
        touchOffsetX = -16;
    } else if (targetShape.dir === 'RIGHT') {
        touchOffsetX = 16;
    }

    const tipX = targetX + touchOffsetX;
    const tipY = targetY + touchOffsetY;

    return (
        <AnimatePresence>
            <motion.g
                key="tutorial-hand-group"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.3 }}
                className="pointer-events-none select-none z-50"
            >
                {/* Moving Root Group tracking the active arrow head */}
                <motion.g
                    initial={false}
                    animate={{ x: tipX, y: tipY }}
                    transition={{
                        type: "spring",
                        stiffness: 140,
                        damping: 20,
                        mass: 0.8
                    }}
                >
                    {/* Ripple tap rings expanding from the fingertip (0,0) */}
                    <motion.circle
                        cx="0"
                        cy="0"
                        r="12"
                        fill="none"
                        stroke="#2D2A26"
                        strokeWidth="3.5"
                        animate={{
                            r: [6, 38],
                            opacity: [0.9, 0],
                            strokeWidth: [4, 1.5]
                        }}
                        transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            ease: "easeOut",
                            times: [0, 0.75]
                        }}
                    />
                    <motion.circle
                        cx="0"
                        cy="0"
                        r="8"
                        fill="none"
                        stroke="#7C5CFC"
                        strokeWidth="3"
                        animate={{
                            r: [4, 28],
                            opacity: [0.8, 0],
                            strokeWidth: [3.5, 1]
                        }}
                        transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            ease: "easeOut",
                            delay: 0.2,
                            times: [0, 0.75]
                        }}
                    />

                    {/* Tapping gesture animation for the hand */}
                    <motion.g
                        animate={{
                            scale: [1, 0.88, 1.02, 1],
                            x: [0, -3, 1, 0],
                            y: [0, -3, 1, 0],
                            rotate: [0, -4, 2, 0]
                        }}
                        transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            ease: "easeInOut",
                            times: [0, 0.35, 0.65, 1]
                        }}
                        style={{ originX: '0px', originY: '0px' }}
                    >
                        {/* Drop shadow filter */}
                        <defs>
                            <filter id="hand-glow-shadow" x="-50%" y="-50%" width="200%" height="200%">
                                <feDropShadow dx="2" dy="6" stdDeviation="5" floodColor="#000000" floodOpacity="0.25" />
                            </filter>
                            <linearGradient id="cuff-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <feStop offset="0%" stopColor="#EDE9F6" />
                                <feStop offset="100%" stopColor="#D5CFE6" />
                            </linearGradient>
                            <linearGradient id="glove-shading" x1="0%" y1="0%" x2="100%" y2="100%">
                                <feStop offset="0%" stopColor="#FFFFFF" />
                                <feStop offset="75%" stopColor="#FFFFFF" />
                                <feStop offset="100%" stopColor="#EAE7F2" />
                            </linearGradient>
                        </defs>

                        {/* Hand Graphic with fingertip anchored at (0,0) */}
                        <g filter="url(#hand-glow-shadow)">
                            {/* Glove Main Body and Fingers */}
                            <path
                                d="
                                    M 0,0 
                                    C 4,-4 14,-4 18,2 
                                    L 32,22 
                                    C 36,18 44,17 48,22 
                                    C 52,26 51,32 47,36 
                                    L 53,33 
                                    C 58,30 65,33 66,39 
                                    C 67,45 62,50 56,52 
                                    L 60,51 
                                    C 65,50 70,54 70,60 
                                    C 70,67 63,71 55,71 
                                    L 40,71 
                                    C 30,71 22,66 17,58 
                                    L 8,46 
                                    C 4,40 5,32 10,27 
                                    C 14,23 19,25 21,29 
                                    L 12,14 
                                    C 8,8 3,3 0,0 
                                    Z
                                "
                                fill="url(#glove-shading)"
                                stroke="#201E1B"
                                strokeWidth="4.5"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />

                            {/* Inner finger creases */}
                            <path
                                d="M 33,24 L 27,33"
                                stroke="#201E1B"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                            />
                            <path
                                d="M 44,37 L 38,44"
                                stroke="#201E1B"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                            />
                            <path
                                d="M 52,52 L 46,57"
                                stroke="#201E1B"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                            />

                            {/* Thumb crease */}
                            <path
                                d="M 17,40 C 20,44 24,46 28,47"
                                stroke="#201E1B"
                                strokeWidth="3"
                                strokeLinecap="round"
                                fill="none"
                            />

                            {/* Glove Cuff (Wrist Band) */}
                            <g transform="translate(38, 64) rotate(-22)">
                                <rect
                                    x="-6"
                                    y="0"
                                    width="38"
                                    height="18"
                                    rx="9"
                                    fill="url(#cuff-grad)"
                                    stroke="#201E1B"
                                    strokeWidth="4"
                                />
                                <line
                                    x1="4"
                                    y1="5"
                                    x2="22"
                                    y2="5"
                                    stroke="#FFFFFF"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    opacity="0.8"
                                />
                            </g>
                        </g>
                    </motion.g>
                </motion.g>
            </motion.g>
        </AnimatePresence>
    );
}
