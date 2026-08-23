import { Calendar, Settings, Play, Grid, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { t } from '../lib/i18n';
import { Banner } from '../components/Banner';

interface MainMenuProps {
    onPlay: () => void;
    onMultiplayer: () => void;
    onLevels: () => void;
    onDaily: () => void;
    onSettings: () => void;
    currentLevel: number;
    language: string;
}

export function MainMenu({ onPlay, onMultiplayer, onLevels, onDaily, onSettings, currentLevel, language }: MainMenuProps) {
    return (
        <div className="w-full h-full flex flex-col items-center bg-[#FDFBF7] text-[#2D2A26] relative overflow-y-auto overflow-x-hidden overscroll-contain">
            {/* Decorative background grid */}
            <div className="absolute inset-0 z-0 opacity-40 pointer-events-none" style={{
                backgroundImage: 'radial-gradient(#D9DEE8 2px, transparent 2px)',
                backgroundSize: '40px 40px'
            }} />
            
            <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="absolute top-6 right-6 z-20"
            >
                <button onClick={onSettings} className="p-3 rounded-[16px] bg-[#FCFAF2] shadow-sm hover:bg-[#FDFBF7] transition text-[#2D2A26] border border-[#EBE6DA]">
                    <Settings size={26} strokeWidth={2.5} />
                </button>
            </motion.div>

            {/* Inner centering wrapper */}
            <div className="flex-1 flex flex-col items-center justify-center w-full min-h-[550px] p-4 py-20 z-10">
                <motion.div 
                    initial={{ y: -30, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="flex flex-col items-center mb-12 shrink-0 mt-8"
                >
                    <div className="relative mb-6 flex justify-center items-center w-24 h-24 sm:w-32 sm:h-32">
                        {/* Logo Graphic: Four thin dark blue arrows flowing inward with purple center */}
                        <div className="absolute top-0 w-2 h-8 sm:h-10 bg-[#2D2A26] rounded-full"></div>
                        <div className="absolute bottom-0 w-2 h-8 sm:h-10 bg-[#2D2A26] rounded-full"></div>
                        <div className="absolute left-0 w-8 sm:w-10 h-2 bg-[#2D2A26] rounded-full"></div>
                        <div className="absolute right-0 w-8 sm:w-10 h-2 bg-[#2D2A26] rounded-full"></div>
                        <div className="w-4 h-4 sm:w-5 sm:h-5 bg-[#7C5CFC] rounded-full shadow-lg shadow-[#7C5CFC]/40"></div>
                    </div>
                    
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-[#2D2A26]">
                        Arrowly
                    </h1>
                    <p className="text-[#7C5CFC] tracking-[0.25em] text-xs sm:text-sm mt-3 font-bold uppercase text-center">
                        Find Your Way Out
                    </p>
                </motion.div>

                <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="w-full max-w-sm flex flex-col gap-4 shrink-0"
                >
                    <button 
                        onClick={onPlay}
                        className="w-full py-5 rounded-[24px] bg-[#7C5CFC] shadow-xl shadow-[#7C5CFC]/30 hover:bg-[#684be6] active:scale-[0.98] transition-all flex flex-col items-center justify-center relative"
                    >
                        <div className="flex items-center gap-2">
                            <Play size={28} className="fill-white text-white" />
                            <span className="text-3xl font-black tracking-wide text-white">{t(language, 'PLAY')}</span>
                        </div>
                    </button>
                    
                    <button 
                        onClick={onMultiplayer}
                        className="w-full py-4 rounded-[24px] bg-[#25B88A] shadow-xl shadow-[#25B88A]/30 hover:bg-[#1fa178] active:scale-[0.98] transition-all flex flex-col items-center justify-center relative"
                    >
                        <div className="flex items-center gap-2">
                            <Users size={24} className="text-white" />
                            <span className="text-xl font-black tracking-wide text-white">MULTIPLAYER</span>
                        </div>
                    </button>

                    <div className="grid grid-cols-2 gap-4">
                        <button onClick={onDaily} className="py-4 rounded-[20px] bg-[#FCFAF2] shadow-md shadow-[#EBE6DA]/50 hover:bg-[#FDFBF7] active:scale-[0.98] transition-all border border-[#EBE6DA] flex flex-col items-center gap-2 text-[#2D2A26]">
                            <Calendar size={24} />
                            <span className="text-sm font-bold text-center leading-tight">{t(language, 'DAILY_PUZZLE')}</span>
                        </button>
                        <button onClick={onLevels} className="py-4 rounded-[20px] bg-[#FCFAF2] shadow-md shadow-[#EBE6DA]/50 hover:bg-[#FDFBF7] active:scale-[0.98] transition-all border border-[#EBE6DA] flex flex-col items-center gap-2 text-[#2D2A26]">
                            <Grid size={24} />
                            <span className="text-sm font-bold text-center leading-tight">{t(language, 'LEVELS')}</span>
                        </button>
                    </div>
                </motion.div>
            </div>

            <div className="w-full flex justify-center z-20 pb-4 px-4 sticky bottom-0 bg-gradient-to-t from-[#FDFBF7] via-[#FDFBF7] to-transparent pt-10 mt-auto pointer-events-none">
                <Banner id="banner-main-menu" responsive={true} className="w-full max-w-[500px] h-[90px] pointer-events-auto" />
            </div>
        </div>
    );
}
