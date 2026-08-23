import { useState, useEffect } from 'react';
import { LevelData, SaveData, Shape } from '../lib/types';
import { Board } from '../components/Board';
import { generateLevel, generateDailyLevel, canShapeEscape } from '../lib/levelGenerator';
import { audio } from '../lib/audio';
import { Home, Settings, Lightbulb, Hash, Video } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ViewportController } from '../components/ViewportController';
import { TutorialOverlay } from '../components/TutorialOverlay';
import { t } from '../lib/i18n';
import confetti from 'canvas-confetti';
import { platform } from '../lib/platform';

interface GameScreenProps {
    levelIndex: number;
    saveData: SaveData;
    onUpdateSave: (data: SaveData) => void;
    onBack: () => void;
    onWin: (stars: number, moves: number) => void;
    onOpenSettings: () => void;
}

export function GameScreen({ levelIndex, saveData, onUpdateSave, onBack, onWin, onOpenSettings }: GameScreenProps) {
    const [level, setLevel] = useState<LevelData | null>(null);
    const [escapedShapes, setEscapedShapes] = useState<Set<string>>(new Set());
    const [moves, setMoves] = useState(0);
    const [hasZoomed, setHasZoomed] = useState(false);
    const [history, setHistory] = useState<{ escapedShapes: Set<string>, moves: number, hearts: number }[]>([]);
    const [shakingShapeId, setShakingShapeId] = useState<string | null>(null);
    const [highlightShapeId, setHighlightShapeId] = useState<string | null>(null);
    const [isWon, setIsWon] = useState(false);
    const [stars, setStars] = useState(0);
    const [hearts, setHearts] = useState(3);
    const [hints, setHints] = useState(saveData.hints);
    const [restartCount, setRestartCount] = useState(0);
    const [isWatchingAd, setIsWatchingAd] = useState(false);
    const [showAdBlockWarning, setShowAdBlockWarning] = useState(false);

    useEffect(() => {
        platform.gameplayStart();
        platform.setGameContext(levelIndex);
        return () => {
            platform.gameplayStop();
            platform.clearGameContext();
        };
    }, [levelIndex]);

    useEffect(() => {
        audio.init();
        audio.setEnabled(saveData.settings.sound);
        
        let newLevel;
        if (levelIndex === 0) {
            const today = new Date().toISOString().split('T')[0];
            newLevel = generateDailyLevel(today);
        } else {
            newLevel = generateLevel(levelIndex);
        }
        
        let initialHints = 1;
        if (newLevel.size >= 8 || newLevel.shapes.length >= 20) initialHints = 2;
        if (newLevel.size >= 10 || newLevel.shapes.length >= 30) initialHints = 3;
        
        setLevel(newLevel);
        setEscapedShapes(new Set());
        setMoves(0);
        setIsWon(false);
        setHearts(3);
        setHints(initialHints);

    }, [levelIndex, saveData.settings.sound, restartCount]);

    const handleShapeClick = (id: string) => {
        if (isWon || hearts <= 0 || !level || escapedShapes.has(id)) return;
        audio.init();
        
        const shape = level.shapes.find(s => s.id === id);
        if (!shape) return;

        const isClear = canShapeEscape(shape, level.shapes, level.size, escapedShapes);
        
        setHistory(prev => [...prev, { escapedShapes: new Set(escapedShapes), moves, hearts }]);

        if (isClear) {
            setMoves(m => m + 1);
            
            setTimeout(() => {
                audio.playMove();
                if (saveData.settings.haptic && navigator.vibrate) navigator.vibrate(10);
            }, 70);
            
            setEscapedShapes(prev => {
                const next = new Set(prev);
                next.add(id);
                if (next.size === level.shapes.length) {
                    handleWin(moves + 1, level.shapes.length);
                }
                return next;
            });
        } else {
            audio.playBlocked();
            if (saveData.settings.haptic && navigator.vibrate) navigator.vibrate(40);
            setShakingShapeId(id);
            setHearts(h => Math.max(0, h - 1));
            setMoves(m => m + 1);

            setTimeout(() => {
                setShakingShapeId(null);
            }, 300);
        }
    };

    const handleWin = (totalMoves: number, optimal: number) => {
        audio.playWin();
        if (saveData.settings.haptic && navigator.vibrate) navigator.vibrate([20, 50, 20]);
        let s = 1;
        if (totalMoves <= optimal * 1.2) s = 3;
        else if (totalMoves <= optimal * 1.5) s = 2;
        setStars(s);
        setIsWon(true);
        platform.happytime();

        // Celebratory burst
        const duration = 3 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

        const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

        const interval: any = setInterval(function() {
            const timeLeft = animationEnd - Date.now();

            if (timeLeft <= 0) {
                return clearInterval(interval);
            }

            const particleCount = 50 * (timeLeft / duration);
            // since particles fall down, start a bit higher than random
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
        }, 250);

        // Initial big burst
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#7C5CFC', '#25B88A', '#F59E0B', '#FF667D']
        });
    };
    
    const handleHint = async () => {
        if (isWon || !level || isWatchingAd) return;
        
        const applyHint = () => {
            const clearShape = level.shapes.find(s => !escapedShapes.has(s.id) && canShapeEscape(s, level.shapes, level.size, escapedShapes));
            if (clearShape) {
                setHighlightShapeId(clearShape.id);
                setShakingShapeId(clearShape.id);
                setTimeout(() => {
                    setShakingShapeId(null);
                    setHighlightShapeId(null);
                }, 1500); 
            }
        };

        if (hints <= 0) {
            setIsWatchingAd(true);
            const success = await platform.showRewarded();
            setIsWatchingAd(false);
            if (success) {
                applyHint();
            } else {
                const hasAdBlock = await platform.hasAdblock();
                if (hasAdBlock) {
                    setShowAdBlockWarning(true);
                    setTimeout(() => setShowAdBlockWarning(false), 3000);
                }
            }
        } else {
            setHints(h => h - 1);
            applyHint();
        }
    };

    const handleUndo = () => {
        if (isWon || history.length === 0) return;
        const lastState = history[history.length - 1];
        setEscapedShapes(new Set(lastState.escapedShapes));
        setMoves(lastState.moves);
        setHearts(lastState.hearts);
        setHistory(prev => prev.slice(0, -1));
        if (saveData.settings.haptic && navigator.vibrate) navigator.vibrate(10);
    };

    const handleRestart = () => {
        setEscapedShapes(new Set());
        setMoves(0);
        setHearts(3);
        setHistory([]);
        setShakingShapeId(null);
        setHighlightShapeId(null);
        setRestartCount(r => r + 1);
    };

    const toggleGrid = () => {
        onUpdateSave({
            ...saveData,
            settings: {
                ...saveData.settings,
                showGrid: !saveData.settings.showGrid
            }
        });
    };

    if (!level) return null;

    const targetMoves = level.targetMoves;
    
    const HeartIcon = ({ filled }: { filled: boolean }) => (
        <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? '#FF667D' : 'transparent'} stroke={filled ? '#FF667D' : '#D9DEE8'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="transition-all duration-300">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
    );

    return (
        <div className="w-full h-full flex flex-col bg-[#FDFBF7] text-[#2D2A26] font-sans selection:bg-transparent">
            <TutorialOverlay 
                levelIndex={levelIndex} 
                language={saveData.settings.language} 
                hasMoved={moves > 0}
                hasZoomed={hasZoomed}
            />
            <div className="flex items-center justify-between p-4 md:p-6 z-10">
                <button onClick={onBack} className="p-3 rounded-full bg-[#FCFAF2] shadow-sm hover:bg-[#FDFBF7] transition text-[#2D2A26] border border-[#EBE6DA]">
                    <Home size={26} strokeWidth={2.5} />
                </button>
                <div className="text-center">
                    <h2 className="text-xs text-[#827D73] font-bold tracking-widest uppercase mb-1">
                        {levelIndex === 0 ? 'DAILY CHALLENGE' : 'LEVEL'}
                    </h2>
                    <div className="text-2xl font-black text-[#2D2A26] leading-none">
                        {levelIndex === 0 ? new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase() : levelIndex}
                    </div>
                </div>
                <button onClick={onOpenSettings} className="p-3 rounded-full bg-[#FCFAF2] shadow-sm hover:bg-[#FDFBF7] transition text-[#2D2A26] border border-[#EBE6DA]">
                    <Settings size={26} strokeWidth={2.5} />
                </button>
            </div>

            <div className="flex justify-between items-center px-6 md:px-12 z-10 max-w-2xl mx-auto w-full mb-2">
                <div className="bg-[#FCFAF2] border border-[#EBE6DA] px-4 py-2.5 rounded-full flex flex-col items-center justify-center shadow-sm min-w-[100px]">
                    <span className="text-[10px] font-bold text-[#827D73] uppercase tracking-wider leading-none mb-1">{t(saveData.settings.language, 'TARGET')}</span>
                    <span className="text-lg font-black text-[#2D2A26] leading-none">{targetMoves}</span>
                </div>
                <div className="flex gap-2">
                    {[1, 2, 3].map(h => (
                        <div key={h}><HeartIcon filled={h <= hearts} /></div>
                    ))}
                </div>
                <div className="bg-[#FCFAF2] border border-[#EBE6DA] px-4 py-2.5 rounded-full flex items-center justify-center font-black text-[#2D2A26] text-sm shadow-sm min-w-[100px]">
                    {t(saveData.settings.language, 'NORMAL')}
                </div>
            </div>

            <div className="flex-1 relative w-full max-w-[1000px] mx-auto my-4 overflow-hidden border-y border-[#EBE6DA]/30">
                <TutorialOverlay 
                    levelIndex={levelIndex} 
                    language={saveData.settings.language} 
                    hasMoved={moves > 0}
                    hasZoomed={hasZoomed}
                />
                <ViewportController 
                    levelKey={levelIndex === 0 ? `daily-${new Date().toDateString()}-${restartCount}` : `level-${levelIndex}-${restartCount}`} 
                    levelSize={level.size}
                    onZoom={() => setHasZoomed(true)}
                >
                    <Board levelIndex={levelIndex} 
                        baseLevelIndex={level.baseLevelIndex}
                        size={level.size} 
                        shapes={level.shapes} 
                        escapedShapes={escapedShapes}
                        shakingShapeId={shakingShapeId}
                        highlightShapeId={highlightShapeId}
                        onShapeClick={handleShapeClick} 
                        showGrid={saveData.settings.showGrid} 
                    />
                </ViewportController>
                
                <AnimatePresence>
                    {(isWon || hearts <= 0) && (
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#FDFBF7]/80 backdrop-blur-md overflow-y-auto p-6"
                        >
                            <motion.div 
                                initial={{ scale: 0.9, y: 20 }}
                                animate={{ scale: 1, y: 0 }}
                                transition={{ type: "spring", bounce: 0.5 }}
                                className="bg-[#FCFAF2] p-8 md:p-10 rounded-[32px] shadow-2xl flex flex-col items-center border border-[#EBE6DA] max-w-sm w-full mx-auto my-auto relative z-10"
                            >
                                <motion.div 
                                    initial={{ scale: 0.5, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ delay: 0.1, type: "spring", bounce: 0.6 }}
                                    className={`text-3xl tracking-wide font-black mb-2 ${isWon ? 'text-[#25B88A]' : 'text-[#FF667D]'}`}
                                >
                                    {isWon ? t(saveData.settings.language, 'YOU_WIN') + ' 🏆' : t(saveData.settings.language, 'OUT_OF_HEARTS') + ' 💔'}
                                </motion.div>
                                {isWon && (
                                    <>
                                        <div className="flex gap-3 mb-8 mt-2 relative">
                                            <motion.div 
                                                animate={{ rotate: 360 }}
                                                transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                                                className="absolute inset-[-50%] bg-[radial-gradient(circle,rgba(245,158,11,0.15)_0%,transparent_70%)] rounded-full -z-10 pointer-events-none"
                                            />
                                            {[1, 2, 3].map(s => (
                                                <motion.div
                                                    key={s}
                                                    initial={{ opacity: 0, scale: 0.5, rotate: -30 }}
                                                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                                                    transition={{ delay: 0.2 + s * 0.15, type: 'spring', stiffness: 260, damping: 20 }}
                                                >
                                                    <svg width="40" height="40" viewBox="0 0 24 24" fill={s <= stars ? '#F59E0B' : 'transparent'} stroke={s <= stars ? '#F59E0B' : '#EBE6DA'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-all shadow-sm rounded-full">
                                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                                    </svg>
                                                </motion.div>
                                            ))}
                                        </div>
                                        <div className="flex flex-col w-full space-y-3 mb-8">
                                            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }} className="flex justify-between items-center bg-[#FDFBF7] p-4 rounded-2xl shadow-sm border border-[#EBE6DA]/50">
                                                <span className="text-[#827D73] font-bold text-sm uppercase">{t(saveData.settings.language, 'TARGET_MOVES')}</span>
                                                <span className="text-[#2D2A26] font-black text-xl">{targetMoves}</span>
                                            </motion.div>
                                            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }} className="flex justify-between items-center bg-[#FDFBF7] p-4 rounded-2xl shadow-sm border border-[#EBE6DA]/50">
                                                <span className="text-[#827D73] font-bold text-sm uppercase">{t(saveData.settings.language, 'YOUR_MOVES')}</span>
                                                <span className={`font-black text-xl ${moves <= targetMoves ? 'text-[#25B88A]' : 'text-[#FF667D]'}`}>{moves}</span>
                                            </motion.div>
                                            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 }} className="flex justify-between items-center bg-[#FDFBF7] p-4 rounded-2xl shadow-sm border border-[#EBE6DA]/50">
                                                <span className="text-[#827D73] font-bold text-sm uppercase">{t(saveData.settings.language, 'BEST')}</span>
                                                <span className="font-black text-xl text-[#2D2A26]">{saveData.bestMoves[levelIndex] ? Math.min(saveData.bestMoves[levelIndex], moves) : moves}</span>
                                            </motion.div>
                                            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }} className="flex justify-between items-center bg-[#FDFBF7] p-4 rounded-2xl shadow-sm border border-[#EBE6DA]/50">
                                                <span className="text-[#827D73] font-bold text-sm uppercase">{t(saveData.settings.language, 'EFFICIENCY')}</span>
                                                <span className="text-[#2D2A26] font-black text-xl">{Math.max(0, 100 - Math.max(0, moves - targetMoves) * 5)}%</span>
                                            </motion.div>
                                        </div>
                                        <motion.button 
                                            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}
                                            onClick={() => onWin(stars, moves)}
                                            className="w-full py-5 px-8 rounded-2xl bg-[#7C5CFC] text-white font-black text-lg shadow-lg shadow-[#7C5CFC]/30 hover:bg-[#684be6] active:scale-95 transition relative overflow-hidden group"
                                        >
                                            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                                            <span className="relative">{t(saveData.settings.language, 'NEXT_LEVEL')}</span>
                                        </motion.button>
                                    </>
                                )}
                                {hearts <= 0 && (
                                    <>
                                        <button 
                                            onClick={handleRestart}
                                            className="w-full mt-4 py-5 px-8 rounded-2xl bg-[#2D2A26] text-white font-black text-lg shadow-lg shadow-[#2D2A26]/20 active:scale-95 transition"
                                        >
                                            {t(saveData.settings.language, 'RESTART_LEVEL')}
                                        </button>
                                    </>
                                )}
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <div className="pb-8 pt-4 px-6 flex items-center justify-between z-10 max-w-lg mx-auto w-full">
                <div className="flex gap-4">
                    <button onClick={toggleGrid} className="flex flex-col items-center group active:scale-95 transition">
                        <div className={`w-14 h-14 rounded-full shadow-sm border flex items-center justify-center transition-colors ${saveData.settings.showGrid ? 'bg-[#FCFAF2] border-[#7C5CFC]' : 'bg-[#FCFAF2] border-[#EBE6DA]'}`}>
                            <Hash size={24} className={saveData.settings.showGrid ? 'text-[#7C5CFC]' : 'text-[#827D73]'} strokeWidth={2.5} />
                        </div>
                    </button>
                </div>

                <div className="flex flex-col items-center mx-4">
                    <span className="text-[11px] font-bold text-[#827D73] uppercase tracking-wider mb-2">{t(saveData.settings.language, 'YOUR_MOVES')}</span>
                    <span className="text-3xl font-black text-[#2D2A26] tabular-nums leading-none">{moves}</span>
                </div>

                
                    <div className="flex gap-4 items-center w-14 relative">
                        {levelIndex === 1 && moves === 1 && hints > 0 && (
                            <div className="absolute bottom-[110%] right-0 mb-4 whitespace-nowrap z-50 animate-bounce pointer-events-none">
                                <div className="bg-[#7C5CFC] text-white px-4 py-2 rounded-2xl font-black text-sm shadow-xl flex items-center gap-2 border-2 border-white/20">
                                    <Lightbulb size={16} className="text-white fill-white/40" />
                                    <span>{t(saveData.settings.language, 'STUCK_USE_HINT') || 'Stuck? Use a Hint!'}</span>
                                    <div className="absolute -bottom-2 right-4 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-[#7C5CFC]"></div>
                                </div>
                            </div>
                        )}
                        <button disabled={isWatchingAd} onClick={handleHint} className="flex flex-col items-center group active:scale-95 transition disabled:opacity-50">
                            <div className="w-14 h-14 rounded-full bg-[#FCFAF2] shadow-lg border-2 border-[#EBE6DA] flex items-center justify-center relative group-hover:border-[#7C5CFC] transition-colors">
                                {hints > 0 ? (
                                    <Lightbulb size={24} className="text-[#2D2A26]" strokeWidth={2.5} />
                                ) : (
                                    <Video size={24} className="text-[#7C5CFC]" strokeWidth={2.5} />
                                )}
                                {hints > 0 && (
                                    <div className="absolute -bottom-2 -right-2 bg-[#7C5CFC] text-white text-[11px] font-black w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                                        {hints}
                                    </div>
                                )}
                                {hints === 0 && (
                                    <div className="absolute -bottom-2 -right-2 bg-[#F59E0B] text-white text-[11px] font-black w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                                        +
                                    </div>
                                )}
                            </div>
                        </button>
                        
                        {showAdBlockWarning && (
                            <div className="absolute bottom-[110%] right-0 mb-4 whitespace-nowrap z-50">
                                <div className="bg-[#EF4444] text-white px-4 py-2 rounded-2xl font-black text-sm shadow-xl flex items-center gap-2 border-2 border-white/20">
                                    <span>Disable AdBlocker for hints</span>
                                    <div className="absolute -bottom-2 right-4 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-[#EF4444]"></div>
                                </div>
                            </div>
                        )}
                    </div>

            </div>
        </div>
    );
}
