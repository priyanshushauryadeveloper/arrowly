import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { multiplayer, MatchState } from '../lib/multiplayer';
import { platform } from '../lib/platform';
import { Banner } from '../components/Banner';

interface MultiplayerScreenProps {
    onBack: () => void;
    onMatchFound: (match: MatchState) => void;
    initialInviteCode?: string;
}

export function MultiplayerScreen({ onBack, onMatchFound, initialInviteCode }: MultiplayerScreenProps) {
    const [mode, setMode] = useState<'SELECT' | 'QUICK_MATCH' | 'PRIVATE'>('SELECT');
    const [error, setError] = useState<string | null>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [matchCode, setMatchCode] = useState('');
    const [joinCode, setJoinCode] = useState(initialInviteCode || '');

    useEffect(() => {
        multiplayer.onMatchFound = (match) => {
            setIsSearching(false);
            if (match.status === 'PLAYING') {
                onMatchFound(match);
            }
        };

        multiplayer.onError = (msg) => {
            setError(msg);
            setIsSearching(false);
        };

        if (initialInviteCode) {
            setMode('PRIVATE');
            multiplayer.joinPrivateMatch(initialInviteCode, platform.getUsername(), platform.getAvatarUrl());
        } else if (platform.isInstantMultiplayer()) {
            setMode('PRIVATE');
            multiplayer.createPrivateMatch(platform.getUsername(), platform.getAvatarUrl());
        }

        return () => {
            multiplayer.onMatchFound = undefined;
            multiplayer.onError = undefined;
        };
    }, []);

    // Listen for match created for Private mode
    useEffect(() => {
        if (!multiplayer.socket) return;
        const handler = (data: { matchId: string }) => {
            setMatchCode(data.matchId);
            platform.updateRoom(data.matchId, true, `?room=${data.matchId}`);
        };
        multiplayer.socket.on('match_created', handler);
        return () => {
            multiplayer.socket?.off('match_created', handler);
        };
    }, [mode]);

    const handleQuickMatch = () => {
        setMode('QUICK_MATCH');
        setIsSearching(true);
        multiplayer.joinQuickMatch(platform.getUsername(), platform.getAvatarUrl());
    };

    const handleCancelQuickMatch = () => {
        multiplayer.cancelQuickMatch();
        setIsSearching(false);
        setMode('SELECT');
    };

    const handleCreatePrivate = () => {
        setMode('PRIVATE');
        multiplayer.createPrivateMatch(platform.getUsername(), platform.getAvatarUrl());
    };

    const handleJoinPrivate = () => {
        if (!joinCode) return;
        setError(null);
        multiplayer.joinPrivateMatch(joinCode, platform.getUsername(), platform.getAvatarUrl());
    };

    return (
        <div className="absolute inset-0 bg-[#FDFBF7] flex flex-col pt-16 px-6">
            <button onClick={onBack} className="absolute top-6 left-6 p-2 text-[#2D2A26]/60 hover:text-[#2D2A26]">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            </button>

            <h1 className="text-3xl font-black text-[#2D2A26] mb-8 text-center tracking-tight">MULTIPLAYER</h1>

            <AnimatePresence mode="wait">
                {error && (
                    <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="bg-red-100 text-red-600 p-4 rounded-xl mb-6 text-center font-bold">
                        {error}
                        <button onClick={() => setError(null)} className="ml-4 underline">Dismiss</button>
                    </motion.div>
                )}
            </AnimatePresence>

            {mode === 'SELECT' && (
                <div className="flex flex-col gap-4 max-w-sm mx-auto w-full">
                    <button onClick={handleQuickMatch} className="w-full py-5 rounded-2xl bg-[#7C5CFC] text-white font-black text-lg shadow-lg shadow-[#7C5CFC]/30 hover:bg-[#684be6] active:scale-95 transition">
                        ⚡ QUICK MATCH
                    </button>
                    <button onClick={handleCreatePrivate} className="w-full py-5 rounded-2xl bg-[#25B88A] text-white font-black text-lg shadow-lg shadow-[#25B88A]/30 hover:bg-[#1fa178] active:scale-95 transition">
                        👥 CREATE ROOM
                    </button>
                    
                    <div className="mt-8">
                        <p className="text-center font-bold text-[#2D2A26]/60 mb-4">JOIN ROOM</p>
                        <div className="flex gap-2">
                            <input 
                                type="text" 
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value)}
                                placeholder="Room Code" 
                                className="flex-1 bg-white border-2 border-[#2D2A26]/10 rounded-xl px-4 py-3 font-bold text-center focus:outline-none focus:border-[#7C5CFC]"
                            />
                            <button onClick={handleJoinPrivate} className="py-3 px-6 rounded-xl bg-[#2D2A26] text-white font-bold active:scale-95 transition">
                                JOIN
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {mode === 'QUICK_MATCH' && (
                <div className="flex flex-col items-center justify-center flex-1 -mt-20">
                    <div className="w-16 h-16 border-4 border-[#7C5CFC] border-t-transparent rounded-full animate-spin mb-8" />
                    <h2 className="text-xl font-black text-[#2D2A26] mb-2">Finding opponent...</h2>
                    <p className="text-[#2D2A26]/60 font-bold mb-12">Searching for a player</p>
                    
                    <button onClick={handleCancelQuickMatch} className="px-8 py-4 rounded-xl bg-[#2D2A26]/10 text-[#2D2A26] font-bold hover:bg-[#2D2A26]/20 transition">
                        CANCEL
                    </button>
                </div>
            )}

            {mode === 'PRIVATE' && (
                <div className="flex flex-col items-center justify-center flex-1 -mt-20">
                    <h2 className="text-xl font-black text-[#2D2A26] mb-2">PRIVATE ROOM</h2>
                    <p className="text-[#2D2A26]/60 font-bold mb-8">Waiting for a friend to join...</p>
                    
                    {matchCode ? (
                        <div className="bg-white border-2 border-[#2D2A26]/10 rounded-2xl p-8 mb-8 text-center flex flex-col items-center">
                            <p className="text-sm font-bold text-[#2D2A26]/60 mb-2">ROOM CODE</p>
                            <p className="text-5xl font-black tracking-widest text-[#7C5CFC] mb-6">{matchCode}</p>
                            <button onClick={() => platform.showInviteButton(`?room=${matchCode}`)} className="px-6 py-3 rounded-xl bg-[#7C5CFC] text-white font-bold hover:bg-[#684be6] active:scale-95 transition shadow-lg shadow-[#7C5CFC]/30 flex items-center gap-2">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                                INVITE FRIEND
                            </button>
                        </div>
                    ) : (
                        <div className="w-8 h-8 border-4 border-[#7C5CFC] border-t-transparent rounded-full animate-spin mb-8" />
                    )}

                    <button onClick={() => { platform.leftRoom(); setMode('SELECT'); }} className="px-8 py-4 rounded-xl bg-[#2D2A26]/10 text-[#2D2A26] font-bold hover:bg-[#2D2A26]/20 transition">
                        LEAVE ROOM
                    </button>
                </div>
            )}

            <div className="absolute bottom-4 left-4 right-4 flex justify-center z-10 pointer-events-none">
                <div className="pointer-events-auto">
                    <Banner id="banner-multiplayer" responsive={true} className="w-full max-w-[500px] h-[90px]" />
                </div>
            </div>
        </div>
    );
}
