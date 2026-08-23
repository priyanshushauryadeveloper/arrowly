import { useState } from 'react';
import { SaveData } from '../lib/types';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronRight, AlertTriangle } from 'lucide-react';
import { t } from '../lib/i18n';
import { platform } from '../lib/platform';

interface SettingsModalProps {
    saveData: SaveData;
    onUpdate: (data: SaveData) => void;
    onClose: () => void;
}

type View = 'MAIN' | 'ABOUT' | 'PRIVACY' | 'DATA' | 'RESET_CONFIRM';

export function SettingsModal({ saveData, onUpdate, onClose }: SettingsModalProps) {
    const [view, setView] = useState<View>('MAIN');

    const toggleSetting = (key: keyof SaveData['settings']) => {
        onUpdate({
            ...saveData,
            settings: {
                ...saveData.settings,
                [key]: !saveData.settings[key]
            }
        });
    };

    const handleReset = () => {
        onUpdate({
            ...saveData,
            maxUnlockedLevel: 1,
            stars: {},
            totalScore: 0,
            daily: { lastDate: '', completed: false, streak: 0, bestMoves: 0 }
        });
        setView('MAIN');
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2D2A26]/40 backdrop-blur-sm p-4">
            <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="bg-[#FFFFFF] w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden border border-[#EBE6DA]"
            >
                <div className="p-6 pb-4 border-b border-[#EBE6DA] flex items-center justify-between">
                    <h2 className="text-xl font-bold text-[#2D2A26]">
                        {view === 'MAIN' ? t(saveData.settings.language, 'SETTINGS') : view === 'ABOUT' ? t(saveData.settings.language, 'ABOUT_TITLE') : view === 'PRIVACY' ? t(saveData.settings.language, 'PRIVACY_TITLE') : view === 'DATA' ? t(saveData.settings.language, 'PRIVACY_RIGHTS_TITLE') : t(saveData.settings.language, 'RESET_PROGRESS')}
                    </h2>
                    <button onClick={() => view === 'MAIN' ? onClose() : setView('MAIN')} className="p-2 rounded-full hover:bg-[#FDFBF7] text-[#827D73] transition">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6 max-h-[60vh] overflow-y-auto">
                    {view === 'MAIN' && (
                        <div className="space-y-6">
                            <div className="space-y-3">
                                {['sound', 'music', 'haptic'].map((key) => (
                                    <div key={key} className="flex items-center justify-between p-4 rounded-2xl bg-[#FDFBF7]">
                                        <span className="font-semibold text-[#2D2A26] capitalize">{t(saveData.settings.language, key.toUpperCase() as any)}</span>
                                        <button 
                                            onClick={() => toggleSetting(key as any)}
                                            className={`w-14 h-8 rounded-full p-1 transition-colors ${saveData.settings[key as keyof SaveData['settings']] ? 'bg-[#25B88A]' : 'bg-[#EBE6DA]'}`}
                                        >
                                            <div className={`w-6 h-6 bg-[#FCFAF2] rounded-full shadow-sm transition-transform ${saveData.settings[key as keyof SaveData['settings']] ? 'translate-x-6' : 'translate-x-0'}`} />
                                        </button>
                                    </div>
                                ))}

                                <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FDFBF7]">
                                    <span className="font-semibold text-[#2D2A26] capitalize">{t(saveData.settings.language, 'LANGUAGE')}</span>
                                    <select 
                                        value={saveData.settings.language}
                                        onChange={(e) => onUpdate({ ...saveData, settings: { ...saveData.settings, language: e.target.value } })}
                                        className="bg-[#FCFAF2] border border-[#EBE6DA] text-[#2D2A26] text-sm font-bold rounded-xl py-2 px-3 focus:outline-none focus:ring-2 focus:ring-[#7C5CFC]"
                                    >
                                        <option value="en">English</option>
                                        <option value="fr">Français</option>
                                        <option value="it">Italiano</option>
                                        <option value="de">Deutsch</option>
                                        <option value="es">Español</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <button onClick={() => setView('ABOUT')} className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-[#FDFBF7] text-[#2D2A26] font-semibold transition">
                                    {t(saveData.settings.language, 'ABOUT')} <ChevronRight size={20} className="text-[#827D73]" />
                                </button>
                                <button onClick={() => setView('PRIVACY')} className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-[#FDFBF7] text-[#2D2A26] font-semibold transition">
                                    {t(saveData.settings.language, 'PRIVACY_TITLE')} <ChevronRight size={20} className="text-[#827D73]" />
                                </button>
                                <button onClick={() => setView('DATA')} className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-[#FDFBF7] text-[#2D2A26] font-semibold transition">
                                    {t(saveData.settings.language, 'PRIVACY_RIGHTS_TITLE')} <ChevronRight size={20} className="text-[#827D73]" />
                                </button>
                            </div>

                            <div className="pt-4 border-t border-[#EBE6DA]">
                                <button onClick={() => setView('RESET_CONFIRM')} className="w-full flex items-center justify-center p-4 rounded-2xl text-[#FF667D] font-bold hover:bg-[#FF667D]/10 transition">
                                    {t(saveData.settings.language, 'RESET_PROGRESS')}
                                </button>
                            </div>

                            <div className="pt-4 border-t border-[#EBE6DA]">
                                <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FDFBF7]">
                                    <div className="flex items-center gap-3">
                                        {platform.getAvatarUrl() ? (
                                            <img src={platform.getAvatarUrl()} alt="Avatar" className="w-10 h-10 rounded-full" />
                                        ) : (
                                            <div className="w-10 h-10 rounded-full bg-[#EBE6DA] flex items-center justify-center font-bold text-[#827D73]">
                                                ?
                                            </div>
                                        )}
                                        <div className="flex flex-col">
                                            <span className="font-semibold text-[#2D2A26]">{platform.getUsername() || 'Guest'}</span>
                                            {platform.isUserAccountAvailable() && platform.getUsername() === 'Guest' && (
                                                <span className="text-xs text-[#7C5CFC] font-bold cursor-pointer" onClick={() => platform.showAuthPrompt().then(() => window.location.reload())}>
                                                    Log In or Register
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {platform.isUserAccountAvailable() && platform.getUsername() !== 'Guest' && (
                                        <button onClick={() => platform.showAccountLinkPrompt()} className="text-xs px-3 py-1.5 rounded-full bg-[#EBE6DA] text-[#2D2A26] font-bold">
                                            Link Acc
                                        </button>
                                    )}
                                </div>
                            </div>
                            
                            <div className="text-center text-[#827D73] text-xs font-medium mt-4">
                                Version 1.0.0
                            </div>
                        </div>
                    )}

                    {view === 'ABOUT' && (
                        <div className="space-y-4 text-[#2D2A26]">
                            <h3 className="font-bold text-lg text-[#7C5CFC]">Arrowly</h3>
                            <p className="font-semibold text-sm text-[#827D73]">{t(saveData.settings.language, 'ARROWLY_DESC')}</p>
                            <p className="text-sm mt-4 leading-relaxed">
                                {t(saveData.settings.language, 'ABOUT_TEXT')}
                            </p>
                            <div className="mt-6 p-4 rounded-xl bg-[#FDFBF7] border border-[#EBE6DA]">
                                <p className="text-xs text-[#827D73] leading-relaxed">
                                    <strong>{t(saveData.settings.language, 'TRANSPARENCY')}</strong> {t(saveData.settings.language, 'TRANSPARENCY_TEXT')}
                                </p>
                            </div>
                            <div className="mt-4 pt-4 border-t border-[#EBE6DA] text-sm">
                                <p><strong>{t(saveData.settings.language, 'DEVELOPER')}:</strong> Priyanshu Shaurya</p>
                                <p><strong>{t(saveData.settings.language, 'SUPPORT')}:</strong> priyanshushaurya0@gmail.com</p>
                            </div>
                        </div>
                    )}

                    {view === 'PRIVACY' && (
                        <div className="space-y-4 text-[#2D2A26] text-sm leading-relaxed">
                            <p><strong>{t(saveData.settings.language, 'PRIVACY_TITLE')}</strong></p>
                            <p>{t(saveData.settings.language, 'PRIVACY_P1')}</p>
                            <p>{t(saveData.settings.language, 'PRIVACY_P2')}</p>
                        </div>
                    )}

                    {view === 'DATA' && (
                        <div className="space-y-4 text-[#2D2A26] text-sm leading-relaxed">
                            <p><strong>Privacy Rights & Data</strong></p>
                            <p>{t(saveData.settings.language, 'DATA_P1')}</p>
                            <p>{t(saveData.settings.language, 'DATA_P2')}</p>
                        </div>
                    )}

                    {view === 'RESET_CONFIRM' && (
                        <div className="flex flex-col items-center text-center space-y-6 py-4">
                            <div className="w-16 h-16 rounded-full bg-[#FF667D]/10 flex items-center justify-center text-[#FF667D]">
                                <AlertTriangle size={32} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-[#2D2A26] mb-2">{t(saveData.settings.language, 'RESET_CONFIRM_TITLE')}</h3>
                                <p className="text-[#827D73] text-sm">{t(saveData.settings.language, 'RESET_CONFIRM_DESC')}</p>
                            </div>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setView('MAIN')} className="flex-1 py-4 rounded-2xl bg-[#FDFBF7] text-[#2D2A26] font-bold hover:bg-[#EBE6DA] transition">
                                    Cancel
                                </button>
                                <button onClick={handleReset} className="flex-1 py-4 rounded-2xl bg-[#FF667D] text-white font-bold hover:bg-[#ff4f68] transition">
                                    Reset
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
}
