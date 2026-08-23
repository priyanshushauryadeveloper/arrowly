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
  const [saveData, setSaveData] = useState<SaveData>(() => Storage.load());
  const [screen, setScreen] = useState<Screen>(() => {
    try {
      const initialSave = Storage.load();
      if (initialSave.maxUnlockedLevel === 1 && !initialSave.bestMoves[1]) {
        return "GAME";
      }
    } catch (e) {}
    return "MENU";
  });
  const [currentLevel, setCurrentLevel] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | undefined>();

  useEffect(() => {
    let isInitialized = false;

    const finishInit = () => {
      if (isInitialized) return;
      isInitialized = true;

      try {
        platform.gameLoadingFinished();

        const urlParams = new URLSearchParams(window.location.search);
        const roomCode = urlParams.get("room");
        if (roomCode) {
          setInviteCode(roomCode);
          setScreen("MULTIPLAYER");
        }

        platform.onRoomJoin((inviteParams) => {
          let code = null;
          try {
            const parsed = JSON.parse(inviteParams);
            code = parsed.room || parsed.roomId || parsed.roomName;
          } catch (e) {
            const params = new URLSearchParams(inviteParams);
            code = params.get("room");
          }

          if (code) {
            setInviteCode(code);
            setScreen("MULTIPLAYER");
          }
        });

        const sysLang = platform.getSystemLanguage();
        const save = Storage.load();

        if (sysLang && save.settings.language !== sysLang) {
          save.settings.language = sysLang as any;
          Storage.save(save);
        }
        setSaveData(save);

        const percent = Math.min(100, Math.floor(save.maxUnlockedLevel));
        platform.reportGameCompletedPercentage(percent);

        const isInstant = platform.isInstantMultiplayer();
        if (isInstant) {
          setScreen("MULTIPLAYER");
        }
      } catch (err) {
        console.warn("[App] Error in finishInit:", err);
      }
    };

    // Fallback: If SDK takes too long, stop loading overlay anyway
    const timeout = setTimeout(() => {
      finishInit();
    }, 1000);

    platform
      .init()
      .then(() => {
        clearTimeout(timeout);
        finishInit();
      })
      .catch(() => {
        clearTimeout(timeout);
        finishInit();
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
