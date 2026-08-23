import { SaveData } from '../lib/types';
import { Home, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { t } from '../lib/i18n';
import { Banner } from '../components/Banner';

interface LevelSelectProps {
    saveData: SaveData;
    onSelect: (level: number) => void;
    onBack: () => void;
    language: string;
}

export function LevelSelect({ saveData, onSelect, onBack, language }: LevelSelectProps) {
    const maxLevelToShow = Math.max(100, (Math.floor((saveData.maxUnlockedLevel - 1) / 100) + 1) * 100);
    const levels = Array.from({ length: maxLevelToShow }, (_, i) => i + 1);

    return (
        <div className="w-full h-full flex flex-col bg-[#FDFBF7] text-[#2D2A26] overflow-hidden">
            <div className="p-4 md:p-6 flex items-center gap-4 bg-[#FCFAF2]/80 backdrop-blur sticky top-0 z-10 border-b border-[#EBE6DA] shadow-sm">
                <button onClick={onBack} className="p-3 rounded-full hover:bg-[#FDFBF7] transition text-[#2D2A26]">
                    <Home size={28} strokeWidth={2.5} />
                </button>
                <h2 className="text-2xl font-black text-[#2D2A26] uppercase">{t(language, 'LEVELS')}</h2>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6">
                <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-4 max-w-4xl mx-auto pb-32">
                    {levels.map(lvl => {
                        const isUnlocked = lvl <= saveData.maxUnlockedLevel;
                        const stars = saveData.stars[lvl] || 0;
                        return (
                            <motion.button
                                key={lvl}
                                whileHover={isUnlocked ? { scale: 1.05 } : {}}
                                whileTap={isUnlocked ? { scale: 0.95 } : {}}
                                onClick={() => isUnlocked && onSelect(lvl)}
                                className={`
                                    relative aspect-square rounded-[20px] flex flex-col items-center justify-center font-bold text-xl transition shadow-sm
                                    ${isUnlocked 
                                        ? 'bg-[#FCFAF2] border-2 border-[#EBE6DA] hover:border-[#7C5CFC] text-[#2D2A26] cursor-pointer' 
                                        : 'bg-[#E5E9F0] border-2 border-transparent text-[#827D73] cursor-not-allowed opacity-50'
                                    }
                                `}
                            >
                                {lvl}
                                {isUnlocked && (
                                    <div className="absolute bottom-2 flex gap-0.5">
                                        {[1,2,3].map(s => (
                                            <Star 
                                                key={s} 
                                                size={10} 
                                                className={s <= stars ? "text-[#7C5CFC] fill-[#7C5CFC]" : "text-[#D9DEE8] fill-[#D9DEE8]"} 
                                            />
                                        ))}
                                    </div>
                                )}
                            </motion.button>
                        );
                    })}
                </div>
            </div>

            <div className="absolute bottom-4 left-4 right-4 flex justify-center z-10 pointer-events-none">
                <div className="pointer-events-auto">
                    <Banner id="banner-levels" responsive={true} className="w-full max-w-[500px] h-[90px]" />
                </div>
            </div>
        </div>
    );
}
