import { SaveData } from '../lib/types';
import { Home, Play, Flame } from 'lucide-react';
import { motion } from 'motion/react';
import { t } from '../lib/i18n';
import { Banner } from '../components/Banner';

interface DailyScreenProps {
    saveData: SaveData;
    onPlay: () => void;
    onBack: () => void;
    language: string;
}

export function DailyScreen({ saveData, onPlay, onBack, language }: DailyScreenProps) {
    const today = new Date().toISOString().split('T')[0];
    const isCompleted = saveData.daily.lastDate === today && saveData.daily.completed;

    return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#FDFBF7] text-[#2D2A26] p-6 relative overflow-y-auto overflow-x-hidden py-24">
            <div className="absolute top-6 left-6 z-10">
                <button onClick={onBack} className="p-3 rounded-full bg-[#FCFAF2] shadow-sm border border-[#EBE6DA] hover:bg-[#FDFBF7] transition text-[#2D2A26]">
                    <Home size={28} strokeWidth={2.5} />
                </button>
            </div>

            <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-sm bg-[#FCFAF2] rounded-[32px] shadow-xl border border-[#EBE6DA] p-8 flex flex-col items-center text-center"
            >
                <div className="w-20 h-20 rounded-full bg-[#EDE8FF] text-[#7C5CFC] flex items-center justify-center mb-6 shadow-inner">
                    <Flame size={40} strokeWidth={2.5} />
                </div>
                
                <h1 className="text-3xl font-black text-[#2D2A26] mb-2 uppercase">{t(language, 'DAILY_PUZZLE')}</h1>
                <p className="text-[#827D73] font-bold uppercase tracking-wider text-sm mb-8">
                    {new Date().toLocaleDateString(language, { weekday: 'long', month: 'long', day: 'numeric' })}
                </p>

                {isCompleted ? (
                    <div className="w-full space-y-6">
                        <div className="bg-[#FDFBF7] rounded-2xl p-6">
                            <h2 className="text-[#25B88A] font-black text-2xl mb-2">{t(language, 'COMPLETED')} ✓</h2>
                            <p className="text-[#827D73] text-sm font-semibold">{t(language, 'DAILY_PUZZLE')}</p>
                            <p className="text-[#2D2A26] font-bold text-lg">{t(language, 'YOUR_MOVES_COLON')}{saveData.daily.bestMoves}</p>
                        </div>
                        <div className="flex items-center justify-center gap-2 text-[#7C5CFC] font-bold">
                            <Flame size={24} /> Current Streak: {saveData.daily.streak} Days
                        </div>
                        <button onClick={onPlay} className="w-full py-4 rounded-2xl bg-[#EBE6DA] text-[#2D2A26] font-bold hover:bg-[#cbd2e0] transition">
                            Replay Puzzle
                        </button>
                    </div>
                ) : (
                    <div className="w-full space-y-6">
                        <div className="bg-[#FDFBF7] rounded-2xl p-6 border border-[#EBE6DA]/50">
                            <p className="text-[#827D73] font-semibold text-sm mb-1">{t(language, 'TODAYS_CHALLENGE')}</p>
                            <p className="text-[#2D2A26] font-black text-2xl">{t(language, 'DAILY_PUZZLE')}</p>
                        </div>
                        <div className="flex items-center justify-center gap-2 text-[#7C5CFC] font-bold">
                            <Flame size={24} /> Current Streak: {saveData.daily.streak} Days
                        </div>
                        <button 
                            onClick={onPlay}
                            className="w-full py-5 rounded-2xl bg-[#7C5CFC] shadow-lg shadow-[#7C5CFC]/30 text-white font-black text-xl hover:bg-[#684be6] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                        >
                            <Play size={24} className="fill-white" /> PLAY NOW
                        </button>
                    </div>
                )}
            </motion.div>

            <div className="absolute bottom-4 left-4 right-4 flex justify-center z-10 pointer-events-none">
                <div className="pointer-events-auto">
                    <Banner id="banner-daily" responsive={true} className="w-full max-w-[500px] h-[90px]" />
                </div>
            </div>
        </div>
    );
}
