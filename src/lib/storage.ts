import { SaveData } from "./types";
import { platform } from "./platform";

const SAVE_KEY = "arrowflow_save_v2";

let inMemorySave: SaveData | null = null;

const getBrowserLang = () => {
  try {
    const lang = navigator.language?.split("-")[0]?.toLowerCase();
    if (["en", "fr", "it", "de", "es"].includes(lang)) return lang;
  } catch (e) {}
  return "en";
};

const defaultSave: SaveData = {
  maxUnlockedLevel: 1,
  stars: {},
  bestMoves: {},
  totalScore: 0,
  settings: {
    sound: true,
    music: true,
    haptic: true,
    showGrid: true,
    language: getBrowserLang(),
  },
  hints: 3,
  daily: {
    lastDate: "",
    completed: false,
    streak: 0,
    bestMoves: 0,
  },
};

export const Storage = {
  load(): SaveData {
    if (inMemorySave) {
      return { ...inMemorySave };
    }

    try {
      const data = platform.getDataItem(SAVE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        const merged: SaveData = {
          ...defaultSave,
          ...parsed,
          stars: parsed.stars || {},
          bestMoves: parsed.bestMoves || {},
          settings: {
            ...defaultSave.settings,
            ...(parsed.settings || {}),
          },
          daily: {
            ...defaultSave.daily,
            ...(parsed.daily || {}),
          },
        };
        inMemorySave = { ...merged };
        return merged;
      }
    } catch (e) {
      console.warn("[Storage] Failed to load save data, using default:", e);
    }
    
    inMemorySave = { ...defaultSave };
    return { ...defaultSave };
  },
  save(data: SaveData) {
    inMemorySave = { ...data };
    try {
      const serialized = JSON.stringify(data);
      platform.setDataItem(SAVE_KEY, serialized);
    } catch (e) {
      console.warn("[Storage] Failed to serialize or persist save data:", e);
    }
  },
};

