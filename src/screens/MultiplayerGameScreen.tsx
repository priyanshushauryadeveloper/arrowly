import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Board } from '../components/Board';
import { ViewportController } from '../components/ViewportController';
import { multiplayer, MatchState, PlayerState } from '../lib/multiplayer';
import { platform } from '../lib/platform';
import { audio } from '../lib/audio';
import { generateLevel, canShapeEscape } from '../lib/levelGenerator';
import { LevelData } from '../lib/types';
import confetti from 'canvas-confetti';

interface MultiplayerGameScreenProps {
    onBack: () => void;
}

export function MultiplayerGameScreen({ onBack }: MultiplayerGameScreenProps) {
    const [matchState, setMatchState] = useState<MatchState | null>(multiplayer.matchState);
    const [level, setLevel] = useState<LevelData | null>(null);
    const [escapedShapes, setEscapedShapes] = useState<Set<string>>(new Set());
    const [shakingShapeId, setShakingShapeId] = useState<string | null>(null);
    const [countdown, setCountdown] = useState<number | null>(3);
    const [winnerId, setWinnerId] = useState<string | null>(null);
    const [showResults, setShowResults] = useState(false);

    useEffect(() => {
        if (!matchState) {
            onBack();
            return;
        }

        platform.gameplayStart();
        platform.setGameContext(matchState.levelIndex);
        platform.updateRoom(matchState.id, false);

        setLevel(generateLevel(matchState.levelIndex, matchState.seed));
        
        multiplayer.onPlayerProgress = (data) => {
            setMatchState(prev => {
                if (!prev) return prev;
                const newPlayers = prev.players.map(p => {
                    if (p.id === data.playerId) {
                        return { ...p, moves: data.moves, escapedCount: data.escapedCount, hearts: data.hearts, isEliminated: data.isEliminated || false };
                    }
                    return p;
                });
                return { ...prev, players: newPlayers };
            });
        };

        multiplayer.onMatchComplete = (data) => {
            setMatchState(prev => {
                if (!prev) return prev;
                return { ...prev, status: 'FINISHED' };
            });
            setWinnerId(data.winnerId);
            setTimeout(() => {
                setShowResults(true);
                if (data.winnerId === multiplayer.myPlayerId) {
                    audio.playWin();
                    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
                }
            }, 1000);
        };

        multiplayer.onMatchFound = (state) => {
            setMatchState(state);
            setLevel(generateLevel(state.levelIndex, state.seed));
            setEscapedShapes(new Set());
            setShowResults(false);
            setWinnerId(null);
            setCountdown(3);
            platform.setGameContext(state.levelIndex);
        };

        const timer = setInterval(() => {
            setCountdown(prev => {
                if (prev === null || prev <= 1) {
                    clearInterval(timer);
                    return null;
                }
                return prev - 1;
            });
        }, 1000);

        return () => {
            clearInterval(timer);
            multiplayer.onPlayerProgress = undefined;
            multiplayer.onMatchComplete = undefined;
            multiplayer.onMatchFound = undefined;
            platform.gameplayStop();
            platform.clearGameContext();
        };
    }, []);

    const handleShapeClick = (id: string) => {
        if (countdown !== null || showResults || !level || escapedShapes.has(id)) return;
        
        const myPlayer = matchState?.players.find(p => p.id === multiplayer.myPlayerId);
        if (!myPlayer || myPlayer.hearts <= 0 || myPlayer.isFinished || myPlayer.isEliminated) return;

        audio.init();
        const shape = level.shapes.find(s => s.id === id);
        if (!shape) return;

        const isClear = canShapeEscape(shape, level.shapes, level.size, escapedShapes);
        
        if (isClear) {
            audio.playMove();
            setEscapedShapes(prev => new Set(prev).add(id));
            multiplayer.makeMove(id, myPlayer.moves + 1);
        } else {
            audio.playBlocked();
            setShakingShapeId(id);
            setTimeout(() => setShakingShapeId(null), 300);
            multiplayer.makeMove(id, myPlayer.moves + 1); // server will record failure
        }
    };

    if (!matchState || !level) return null;

    const myPlayer = matchState.players.find(p => p.id === multiplayer.myPlayerId)!;
    const oppPlayer = matchState.players.find(p => p.id !== multiplayer.myPlayerId)!;

    const totalShapes = level.shapes.length;
    const myProgress = (myPlayer.escapedCount / totalShapes) * 100;
    const oppProgress = (oppPlayer.escapedCount / totalShapes) * 100;

    return (
        <div className="absolute inset-0 bg-[#FDFBF7] flex flex-col overflow-hidden">
            <div className="flex-none p-4 flex gap-4 bg-white border-b-2 border-[#2D2A26]/10 z-10 relative shadow-sm">
                <button onClick={onBack} className="p-2 -ml-2 text-[#2D2A26]/60 hover:text-[#2D2A26]">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                
                <div className="flex-1 flex gap-6">
                    {/* YOU */}
                    <div className="flex-1 flex flex-col justify-center">
                        <div className="flex items-center gap-2 mb-1">
                            {myPlayer.avatarUrl && <img src={myPlayer.avatarUrl} alt="avatar" className="w-6 h-6 rounded-full" crossOrigin="anonymous" />}
                            <div className="flex-1 flex justify-between items-baseline">
                                <span className="font-black text-[#2D2A26] uppercase text-sm">YOU ({myPlayer.username})</span>
                                <div className="flex gap-1 text-[#FF667D]">
                                    {[...Array(3)].map((_, i) => (
                                        <span key={i} className="text-sm">{i < myPlayer.hearts ? '♥' : '♡'}</span>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-between text-xs font-bold text-[#2D2A26]/60 mb-1">
                            <span>{myPlayer.moves} moves</span>
                            <span>{Math.round(myProgress)}%</span>
                        </div>
                        <div className="h-2 w-full bg-[#2D2A26]/5 rounded-full overflow-hidden">
                            <div className="h-full bg-[#7C5CFC] transition-all duration-300" style={{ width: `${myProgress}%` }} />
                        </div>
                        {myPlayer.isEliminated && <p className="text-red-500 font-bold text-xs mt-1">ELIMINATED</p>}
                    </div>

                    <div className="w-px bg-[#2D2A26]/10" />

                    {/* OPPONENT */}
                    <div className="flex-1 flex flex-col justify-center opacity-80">
                        <div className="flex justify-between items-baseline mb-1">
                            <span className="font-black text-[#2D2A26] uppercase text-sm line-clamp-1">{oppPlayer.username} {!oppPlayer.connected && '(DC)'}</span>
                            <div className="flex gap-1 text-[#FF667D]">
                                {[...Array(3)].map((_, i) => (
                                    <span key={i} className="text-sm">{i < oppPlayer.hearts ? '♥' : '♡'}</span>
                                ))}
                            </div>
                        </div>
                        <div className="flex justify-between text-xs font-bold text-[#2D2A26]/60 mb-1">
                            <span>{oppPlayer.moves} moves</span>
                            <span>{Math.round(oppProgress)}%</span>
                        </div>
                        <div className="h-2 w-full bg-[#2D2A26]/5 rounded-full overflow-hidden">
                            <div className="h-full bg-[#25B88A] transition-all duration-300" style={{ width: `${oppProgress}%` }} />
                        </div>
                        {oppPlayer.isEliminated && <p className="text-red-500 font-bold text-xs mt-1">ELIMINATED</p>}
                    </div>
                </div>
            </div>

            <div className="flex-1 relative">
                <ViewportController levelKey={`multi-${matchState.id}-${matchState.levelIndex}`} levelSize={level.size}>
                    <Board 
                        levelIndex={matchState.levelIndex}
                        baseLevelIndex={level.baseLevelIndex}
                        size={level.size}
                        shapes={level.shapes}
                        escapedShapes={escapedShapes}
                        onShapeClick={handleShapeClick}
                        shakingShapeId={shakingShapeId}
                        showGrid={false}
                    />
                </ViewportController>
            </div>

            <AnimatePresence>
                {countdown !== null && (
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.5 }}
                        className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 bg-white/50 backdrop-blur-sm"
                    >
                        <h1 className="text-9xl font-black text-[#7C5CFC] drop-shadow-lg">
                            {countdown > 0 ? countdown : 'GO!'}
                        </h1>
                    </motion.div>
                )}

                {showResults && (
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute inset-0 flex items-center justify-center bg-[#FDFBF7]/90 backdrop-blur-md z-50 p-6"
                    >
                        <motion.div 
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            className="w-full max-w-sm bg-white rounded-3xl p-8 shadow-2xl border-2 border-[#2D2A26]/10 text-center"
                        >
                            <h2 className="text-3xl font-black mb-2">MATCH COMPLETE</h2>
                            
                            <div className="my-8 space-y-4">
                                <div className={`p-4 rounded-xl border-2 ${winnerId === myPlayer.id ? 'border-[#7C5CFC] bg-[#7C5CFC]/10' : 'border-[#2D2A26]/10'}`}>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="font-black text-lg">{winnerId === myPlayer.id ? '🏆 YOU' : 'YOU'}</span>
                                        <span className="font-bold text-[#2D2A26]/60">{myPlayer.moves} moves</span>
                                    </div>
                                    <div className="h-2 bg-[#2D2A26]/10 rounded-full overflow-hidden">
                                        <div className="h-full bg-[#7C5CFC]" style={{ width: `${(myPlayer.escapedCount / totalShapes) * 100}%` }} />
                                    </div>
                                </div>

                                <div className={`p-4 rounded-xl border-2 ${winnerId === oppPlayer.id ? 'border-[#25B88A] bg-[#25B88A]/10' : 'border-[#2D2A26]/10'}`}>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="font-black text-lg">{winnerId === oppPlayer.id ? `🏆 ${oppPlayer.username}` : oppPlayer.username}</span>
                                        <span className="font-bold text-[#2D2A26]/60">{oppPlayer.moves} moves</span>
                                    </div>
                                    <div className="h-2 bg-[#2D2A26]/10 rounded-full overflow-hidden">
                                        <div className="h-full bg-[#25B88A]" style={{ width: `${(oppPlayer.escapedCount / totalShapes) * 100}%` }} />
                                    </div>
                                </div>
                            </div>

                            <button onClick={() => { multiplayer.requestRematch(); setCountdown(null); setShowResults(false); }} className="w-full py-5 rounded-2xl bg-[#7C5CFC] text-white font-black text-lg mb-3 active:scale-95 transition">
                                REMATCH
                            </button>
                            <button onClick={onBack} className="w-full py-5 rounded-2xl bg-[#2D2A26]/10 text-[#2D2A26] font-black text-lg active:scale-95 transition">
                                LEAVE
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
