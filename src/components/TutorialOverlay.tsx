import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Hand } from 'lucide-react';
import { t } from '../lib/i18n';

interface TutorialOverlayProps {
    levelIndex: number;
    language: string;
    hasMoved: boolean;
    hasZoomed: boolean;
}

export function TutorialOverlay({ levelIndex, language, hasMoved, hasZoomed }: TutorialOverlayProps) {
    if (levelIndex !== 2) return null;

    return (
        <AnimatePresence>
            {levelIndex === 2 && !hasZoomed && (
                <motion.div 
                    key="tut2"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 pointer-events-none z-[100] flex items-center justify-center overflow-hidden"
                >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(0,0,0,0.5)_80%)]" />
                    
                    {/* Zoom Tutorial */}
                    <div className="relative w-full h-full max-w-[1000px] mx-auto">
                        <motion.div
                            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center mt-20"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 1 }}
                        >
                            <div className="bg-[#2D2A26] text-white px-10 py-4 rounded-full font-black text-xl shadow-2xl border-4 border-white/10 uppercase tracking-widest text-center">
                                {t(language, 'PINCH_TO_ZOOM') || "PINCH TO ZOOM"}
                            </div>
                        </motion.div>

                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex gap-12 mt-[-40px]">
                            <motion.div
                                animate={{ 
                                    x: [20, -30, 20],
                                    scale: [0.9, 1, 0.9]
                                }}
                                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                            >
                                <Hand size={48} className="text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] rotate-[-45deg]" />
                            </motion.div>
                            <motion.div
                                animate={{ 
                                    x: [-20, 30, -20],
                                    scale: [0.9, 1, 0.9]
                                }}
                                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                            >
                                <Hand size={48} className="text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] rotate-[45deg] scale-x-[-1]" />
                            </motion.div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
