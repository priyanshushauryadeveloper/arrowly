import { SaveData } from "./types";
import { platform } from "./platform";

const SAVE_KEY = "arrowflow_save_v2";

let inMemorySave: SaveData | null = null;

const getBrowserLang = () => {
  try {
    const lang = navigator.language.split("-")[0].toLowerCase();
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
    console.log("[Storage] Loading save data...");
    if (inMemorySave && !platform.isUserAccountAvailable()) {
      console.log("[Storage] Using in-memory save data fallback:", inMemorySave);
    }

    try {
      const data = platform.getDataItem(SAVE_KEY);
      if (data) {
        console.log(`[Storage] Raw save data retrieved from platform (${data.length} bytes):`, data);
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
        };
        console.log("[Storage] Successfully parsed and merged save data:", merged);
        return merged;
      } else {
        console.log("[Storage] No existing save data found, returning defaultSave:", defaultSave);
      }
    } catch (e) {
      console.error("[Storage] Failed to load or parse save data, falling back to defaultSave:", e);
    }
    return { ...defaultSave };
  },
  save(data: SaveData) {
    inMemorySave = { ...data };
    console.log("[Storage] Saving save data:", data);

    try {
      const serialized = JSON.stringify(data);
      platform.setDataItem(SAVE_KEY, serialized);
      console.log(`[Storage] Save data saved successfully (${serialized.length} bytes)`);
    } catch (e) {
      console.error("[Storage] Failed to serialize or persist save data:", e);
    }
  },
};
