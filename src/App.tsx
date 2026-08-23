import { useState, useEffect } from "react";
import { AnimatePresence } from "motion/react";
import { MainMenu } from "./screens/MainMenu";
import { GameScreen } from "./screens/GameScreen";
import { LevelSelect } from "./screens/LevelSelect";
import { SettingsModal } from "./components/SettingsModal";
import { DailyScreen } from "./screens/DailyScreen";
import { MultiplayerScreen } from "./screens/MultiplayerScreen";
import { MultiplayerGameScreen } from "./screens/MultiplayerGameScreen";
import { Storage } from "./lib/storage";
import { SaveData } from "./lib/types";
import { platform } from "./lib/platform";
import { audio } from "./lib/audio";

type Screen =
  "MENU" | "LEVELS" | "GAME" | "DAILY" | "MULTIPLAYER" | "MULTIPLAYER_GAME";

export default function App() {
  const [screen, setScreen] = useState<Screen>("MENU");
  const [saveData, setSaveData] = useState<SaveData | null>(null);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | undefined>();

  useEffect(() => {
    let isInitialized = false;
    console.log("[App] Mounting App component, starting initialization sequence...");

    const finishInit = (source: string) => {
      console.log(`[App] finishInit called from source: "${source}" (isInitialized=${isInitialized})`);
      if (isInitialized) return;
      isInitialized = true;

      try {
        console.log("[App] Invoking platform.gameLoadingFinished()...");
        platform.gameLoadingFinished();

        const urlParams = new URLSearchParams(window.location.search);
        const roomCode = urlParams.get("room");
        console.log(`[App] URL room search param:`, roomCode);
        if (roomCode) {
          setInviteCode(roomCode);
          setScreen("MULTIPLAYER");
        }

        platform.onRoomJoin((inviteParams) => {
          console.log("[App] onRoomJoin callback received params:", inviteParams);
          let code = null;
          try {
            const parsed = JSON.parse(inviteParams);
            code = parsed.room || parsed.roomId || parsed.roomName;
          } catch (e) {
            const params = new URLSearchParams(inviteParams);
            code = params.get("room");
          }

          if (code) {
            console.log("[App] Setting inviteCode from onRoomJoin:", code);
            setInviteCode(code);
            setScreen("MULTIPLAYER");
          }
        });

        console.log("[App] Loading save data via Storage.load()...");
        const sysLang = platform.getSystemLanguage();
        const save = Storage.load();
        console.log("[App] Loaded save data:", save, "system language:", sysLang);

        if (sysLang && save.settings.language !== sysLang) {
          console.log(`[App] Updating save language from ${save.settings.language} to ${sysLang}`);
          save.settings.language = sysLang as any;
          Storage.save(save);
        }
        setSaveData(save);

        const percent = Math.min(100, Math.floor(save.maxUnlockedLevel));
        console.log(`[App] Reporting game completed percentage: ${percent}%`);
        platform.reportGameCompletedPercentage(percent);

        const isInstant = platform.isInstantMultiplayer();
        console.log(`[App] Instant multiplayer check: ${isInstant}`);
        if (isInstant) {
          console.log("[App] Navigating to MULTIPLAYER screen due to instant multiplayer flag");
          setScreen("MULTIPLAYER");
        } else if (save.maxUnlockedLevel === 1 && !save.bestMoves[1]) {
          console.log("[App] New player detected (level 1 unfinished), jumping directly to level 1");
          setCurrentLevel(1);
          setScreen("GAME");
        } else {
          console.log("[App] Retaining MENU screen");
        }
      } catch (err) {
        console.error("[App] Error encountered during finishInit:", err);
        // Ensure state is set even if an error occurs to prevent blank screen
        try {
          const fallbackSave = Storage.load();
          setSaveData(fallbackSave);
        } catch (storageErr) {
          console.error("[App] Fallback Storage.load failed:", storageErr);
        }
      }
    };

    // Fallback: If SDK takes too long, just start the game anyway
    console.log("[App] Setting fallback 2000ms initialization timer...");
    const timeout = setTimeout(() => {
      console.warn("[App] 2000ms fallback timeout fired! Initializing game now.");
      finishInit("fallback_timeout");
    }, 2000);

    platform
      .init()
      .then(() => {
        console.log("[App] platform.init() promise resolved successfully");
        clearTimeout(timeout);
        finishInit("platform_init_resolved");
      })
      .catch((initErr) => {
        console.error("[App] platform.init() promise rejected with error:", initErr);
        clearTimeout(timeout);
        finishInit("platform_init_rejected");
      });

    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("button")) {
        audio.init();
        audio.resume();
        audio.playTap();
      }
    };
    document.addEventListener("click", handleGlobalClick);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("click", handleGlobalClick);
    };
  }, []);

  useEffect(() => {
    if (saveData) {
      audio.setEnabled(saveData.settings.sound);
      audio.setMusicEnabled(saveData.settings.music);
    }
  }, [saveData]);

  // Prevent default scrolling behavior for game keys (Space, Arrows)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
          e.code,
        )
      ) {
        // Only prevent if not typing in an input (though we don't have many)
        const target = e.target as HTMLElement;
        if (target.tagName !== "INPUT" && target.tagName !== "TEXTAREA") {
          e.preventDefault();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  if (!saveData) {
    return (
      <div
        id="app-loading-screen"
        className="w-full h-full flex flex-col items-center justify-center bg-[#FDFBF7] text-[#2C2825]"
      >
        <div className="w-10 h-10 border-4 border-[#E5E0D8] border-t-[#2C2825] rounded-full animate-spin mb-4" />
        <span className="text-sm font-medium tracking-wide opacity-70">
          Loading Arrowly...
        </span>
      </div>
    );
  }

  const handlePlay = () => {
    audio.init();
    setCurrentLevel(saveData.maxUnlockedLevel);
    setScreen("GAME");
  };

  const handlePlayDaily = () => {
    audio.init();
    setCurrentLevel(0); // 0 indicates daily challenge
    setScreen("GAME");
  };

  const handleUpdateSave = (data: SaveData) => {
    setSaveData(data);
    Storage.save(data);

    // Assume 100 levels for completion, max percent 100
    const percent = Math.min(100, Math.floor(data.maxUnlockedLevel));
    platform.reportGameCompletedPercentage(percent);
  };

  const handleWin = async (stars: number, moves: number) => {
    setSaveData((prev) => {
      if (!prev) return prev;

      if (currentLevel === 0) {
        // Daily Challenge win
        const today = new Date().toISOString().split("T")[0];
        const isNewCompletion =
          prev.daily.lastDate !== today || !prev.daily.completed;
        const newStreak = isNewCompletion
          ? prev.daily.streak + 1
          : prev.daily.streak;

        const newData = {
          ...prev,
          daily: {
            lastDate: today,
            completed: true,
            streak: newStreak,
            bestMoves:
              prev.daily.bestMoves === 0 || moves < prev.daily.bestMoves
                ? moves
                : prev.daily.bestMoves,
          },
        };
        Storage.save(newData);
        return newData;
      } else {
        // Standard Level win
        const newStars = Math.max(prev.stars[currentLevel] || 0, stars);
        const nextUnlocked = Math.max(prev.maxUnlockedLevel, currentLevel + 1);

        const existingBest = prev.bestMoves[currentLevel];
        const newBest = existingBest ? Math.min(existingBest, moves) : moves;

        const newData = {
          ...prev,
          stars: { ...prev.stars, [currentLevel]: newStars },
          bestMoves: { ...prev.bestMoves, [currentLevel]: newBest },
          maxUnlockedLevel: nextUnlocked,
          totalScore: prev.totalScore + stars * 100,
        };
        Storage.save(newData);
        return newData;
      }
    });

    // CrazyGames automatically handles frequency and timing logic
    await platform.showInterstitial();

    if (currentLevel === 0) {
      setScreen("DAILY");
    } else {
      setCurrentLevel((lvl) => lvl + 1);
    }
  };

  return (
    <div className="w-full h-[100dvh] bg-[#FDFBF7] overflow-hidden select-none">
      {screen === "MENU" && (
        <MainMenu
          onPlay={handlePlay}
          onMultiplayer={() => {
            audio.init();
            setScreen("MULTIPLAYER");
          }}
          onLevels={() => {
            audio.init();
            setScreen("LEVELS");
          }}
          onDaily={() => {
            audio.init();
            setScreen("DAILY");
          }}
          onSettings={() => setShowSettings(true)}
          currentLevel={saveData.maxUnlockedLevel}
          language={saveData.settings.language}
        />
      )}
      {screen === "LEVELS" && (
        <LevelSelect
          saveData={saveData}
          onSelect={(lvl) => {
            setCurrentLevel(lvl);
            setScreen("GAME");
          }}
          onBack={() => setScreen("MENU")}
          language={saveData.settings.language}
        />
      )}
      {screen === "DAILY" && (
        <DailyScreen
          saveData={saveData}
          onPlay={handlePlayDaily}
          onBack={() => setScreen("MENU")}
          language={saveData.settings.language}
        />
      )}
      {screen === "MULTIPLAYER" && (
        <MultiplayerScreen
          initialInviteCode={inviteCode}
          onMatchFound={() => setScreen("MULTIPLAYER_GAME")}
          onBack={() => {
            setInviteCode(undefined);
            setScreen("MENU");
          }}
        />
      )}
      {screen === "MULTIPLAYER_GAME" && (
        <MultiplayerGameScreen
          onBack={() => {
            setInviteCode(undefined);
            setScreen("MENU");
          }}
        />
      )}
      {screen === "GAME" && (
        <GameScreen
          levelIndex={currentLevel}
          saveData={saveData}
          onUpdateSave={handleUpdateSave}
          onBack={() => setScreen("MENU")}
          onWin={handleWin}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      <AnimatePresence>
        {showSettings && (
          <SettingsModal
            saveData={saveData}
            onUpdate={handleUpdateSave}
            onClose={() => setShowSettings(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
