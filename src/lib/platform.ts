import { audio } from "./audio";

declare global {
  interface Window {
    CrazyGames: any;
  }
}

export interface PlatformAdapter {
  init(): Promise<void>;
  gameLoadingStart(): void;
  gameLoadingFinished(): void;
  happytime(): void;
  reportGameCompletedPercentage(percent: number): void;
  leftRoom(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  showInterstitial(): Promise<void>;
  showRewarded(): Promise<boolean>;
  hasAdblock(): Promise<boolean>;
  requestResponsiveBanner(id: string): Promise<void>;
  requestBanner(id: string, width: number, height: number): Promise<void>;
  clearBanner(id: string): void;
  clearAllBanners(): void;
  isAdRunning(): boolean;
  updateRoom(room: string, isJoinable: boolean, inviteParams?: string): void;
  getInviteParam(key: string): string | null;
  setGameContext(level: number): void;
  clearGameContext(): void;
  getUsername(): string;
  isUserAccountAvailable(): boolean;
  getUserToken(): Promise<string | null>;
  showAuthPrompt(): Promise<any>;
  showAccountLinkPrompt(): Promise<string | null>;
  getDataItem(key: string): string | null;
  setDataItem(key: string, value: string): void;
  removeDataItem(key: string): void;
  clearData(): void;
  getAvatarUrl(): string | undefined;
  onRoomJoin(callback: (inviteParams: string) => void): void;
  getSystemLanguage(): string | null;
  isInstantMultiplayer(): boolean;
}

class CrazyGamesAdapter implements PlatformAdapter {
  private sdkLoaded: boolean = false;
  private initPromise: Promise<void> | null = null;
  private isGameplayRunning: boolean = false;
  private _isAdRunning: boolean = false;
  private username: string = "Guest";
  private avatarUrl?: string;
  private roomJoinCallback?: (inviteParams: string) => void;
  private systemLanguage: string | null = null;

  isAdRunning() {
    return this._isAdRunning;
  }

  getUsername() {
    return this.username;
  }

  isUserAccountAvailable(): boolean {
    try {
      return !!(
        this.sdkLoaded && window.CrazyGames?.SDK?.user?.isUserAccountAvailable
      );
    } catch (e) {
      return false;
    }
  }

  async getUserToken(): Promise<string | null> {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.user?.getUserToken) {
      try {
        return await window.CrazyGames.SDK.user.getUserToken();
      } catch (e) {
        console.warn("Failed to get user token", e);
      }
    }
    return null;
  }

  async showAuthPrompt(): Promise<any> {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.user?.showAuthPrompt) {
      try {
        const user = await window.CrazyGames.SDK.user.showAuthPrompt();
        if (user) {
          if (user.username) this.username = user.username;
          if (user.profilePictureUrl) this.avatarUrl = user.profilePictureUrl;
        }
        return user;
      } catch (e) {
        console.warn("Failed to show auth prompt", e);
      }
    }
    return null;
  }

  getDataItem(key: string): string | null {
    console.log(`[Platform] getDataItem called for key: "${key}" (sdkLoaded=${this.sdkLoaded})`);
    if (this.sdkLoaded && window.CrazyGames?.SDK?.data?.getItem) {
      try {
        let data = window.CrazyGames.SDK.data.getItem(key);
        console.log(`[Platform] CrazyGames.SDK.data.getItem result:`, data ? `${data.length} chars` : "null");
        if (!data) {
          try {
            data = localStorage.getItem(key);
            if (data) {
              console.log(`[Platform] Migrating data from localStorage to CrazyGames SDK storage`);
              window.CrazyGames.SDK.data.setItem(key, data);
            }
          } catch (e) {
            console.warn(`[Platform] Failed localStorage migration check:`, e);
          }
        }
        return data;
      } catch (e) {
        console.warn("[Platform] Failed to get data item via CrazyGames SDK", e);
      }
    }
    try {
      const data = localStorage.getItem(key);
      console.log(`[Platform] localStorage.getItem result:`, data ? `${data.length} chars` : "null");
      return data;
    } catch (e) {
      console.error(`[Platform] localStorage.getItem failed:`, e);
    }
    return null;
  }

  setDataItem(key: string, value: string): void {
    console.log(`[Platform] setDataItem called for key: "${key}" (${value.length} chars, sdkLoaded=${this.sdkLoaded})`);
    if (this.sdkLoaded && window.CrazyGames?.SDK?.data?.setItem) {
      try {
        window.CrazyGames.SDK.data.setItem(key, value);
        return;
      } catch (e) {
        console.warn("[Platform] Failed to set data item via CrazyGames SDK", e);
      }
    }
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.error(`[Platform] localStorage.setItem failed:`, e);
    }
  }

  removeDataItem(key: string): void {
    console.log(`[Platform] removeDataItem called for key: "${key}"`);
    if (this.sdkLoaded && window.CrazyGames?.SDK?.data?.removeItem) {
      try {
        window.CrazyGames.SDK.data.removeItem(key);
        return;
      } catch (e) {
        console.warn("[Platform] Failed to remove data item", e);
      }
    }
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.error(`[Platform] localStorage.removeItem failed:`, e);
    }
  }

  clearData(): void {
    console.log(`[Platform] clearData called`);
    if (this.sdkLoaded && window.CrazyGames?.SDK?.data?.clear) {
      try {
        window.CrazyGames.SDK.data.clear();
        return;
      } catch (e) {
        console.warn("[Platform] Failed to clear data", e);
      }
    }
    try {
      localStorage.clear();
    } catch (e) {
      console.error(`[Platform] localStorage.clear failed:`, e);
    }
  }

  async showAccountLinkPrompt(): Promise<string | null> {
    console.log(`[Platform] showAccountLinkPrompt called (sdkLoaded=${this.sdkLoaded})`);
    if (this.sdkLoaded && window.CrazyGames?.SDK?.user?.showAccountLinkPrompt) {
      try {
        const res = await window.CrazyGames.SDK.user.showAccountLinkPrompt();
        console.log(`[Platform] showAccountLinkPrompt result:`, res);
        return res?.response || null; // "yes" or "no"
      } catch (e) {
        console.warn("[Platform] Failed to show account link prompt", e);
      }
    }
    return null;
  }

  getAvatarUrl() {
    return this.avatarUrl;
  }

  onRoomJoin(callback: (inviteParams: string) => void) {
    console.log(`[Platform] onRoomJoin listener registered`);
    this.roomJoinCallback = callback;
  }

  getSystemLanguage(): string | null {
    console.log(`[Platform] getSystemLanguage returning:`, this.systemLanguage);
    return this.systemLanguage;
  }

  isInstantMultiplayer(): boolean {
    if (!this.sdkLoaded) return false;
    try {
      const isInstant = !!window.CrazyGames?.SDK?.game?.isInstantMultiplayer;
      return isInstant;
    } catch (e) {
      return false;
    }
  }

  async init() {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise(async (resolve) => {
      // Helper to poll for window.CrazyGames presence if script is loading
      const waitForSDK = async (maxMs: number = 1200): Promise<boolean> => {
        const start = Date.now();
        while (Date.now() - start < maxMs) {
          if (typeof window !== "undefined" && window.CrazyGames?.SDK) {
            return true;
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        return typeof window !== "undefined" && !!window.CrazyGames?.SDK;
      };

      const hasSDK = await waitForSDK(1200);

      if (hasSDK && window.CrazyGames?.SDK) {
        try {
          // Initialize CrazyGames SDK v3
          if (typeof window.CrazyGames.SDK.init === "function") {
            await window.CrazyGames.SDK.init();
          }
          this.sdkLoaded = true;

          // Notify CrazyGames loading started
          this.gameLoadingStart();

          // Fetch user data safely
          try {
            if (window.CrazyGames.SDK.user?.getUser) {
              const user = await window.CrazyGames.SDK.user.getUser();
              if (user) {
                if (user.username) this.username = user.username;
                if (user.profilePictureUrl) this.avatarUrl = user.profilePictureUrl;
              }
            }
          } catch (e) {
            // User data fetch is optional
          }

          // Register auth listener
          try {
            if (window.CrazyGames.SDK.user?.addAuthListener) {
              window.CrazyGames.SDK.user.addAuthListener(async () => {
                try {
                  const u = await window.CrazyGames.SDK.user.getUser();
                  if (u?.username) this.username = u.username;
                  if (u?.profilePictureUrl) this.avatarUrl = u.profilePictureUrl;
                } catch (e) {}
              });
            }
          } catch (e) {}

          // Read system language
          try {
            const sysInfo = window.CrazyGames.SDK.user?.systemInfo;
            if (sysInfo && sysInfo.countryCode) {
              const code = sysInfo.countryCode.toLowerCase();
              if (["fr", "it", "de", "es"].includes(code)) {
                this.systemLanguage = code;
              } else if (["mx", "ar", "co", "cl", "pe", "ve"].includes(code)) {
                this.systemLanguage = "es";
              } else if (["ch", "at"].includes(code)) {
                this.systemLanguage = "de";
              } else {
                this.systemLanguage = "en";
              }
            }
          } catch (e) {}

          // Audio settings listener
          try {
            if (window.CrazyGames.SDK.game?.addSettingsChangeListener) {
              window.CrazyGames.SDK.game.addSettingsChangeListener((newSettings: any) => {
                if (newSettings && typeof newSettings.muteAudio !== "undefined") {
                  if (newSettings.muteAudio) {
                    audio.setEnabled(false);
                    audio.setMusicEnabled(false);
                    audio.suspend();
                  } else {
                    audio.setEnabled(true);
                  }
                }
              });
            }
          } catch (e) {}

          // Room join listener
          try {
            if (window.CrazyGames.SDK.game?.addJoinRoomListener) {
              window.CrazyGames.SDK.game.addJoinRoomListener((inviteParams: any) => {
                if (this.roomJoinCallback && inviteParams) {
                  this.roomJoinCallback(
                    typeof inviteParams === "object" ? JSON.stringify(inviteParams) : inviteParams
                  );
                }
              });
            }

            if (window.CrazyGames.SDK.game?.inviteParams) {
              setTimeout(() => {
                if (this.roomJoinCallback && window.CrazyGames?.SDK?.game?.inviteParams) {
                  const ip = window.CrazyGames.SDK.game.inviteParams;
                  this.roomJoinCallback(typeof ip === "object" ? JSON.stringify(ip) : ip);
                }
              }, 300);
            }
          } catch (e) {}
        } catch (e: any) {
          const errStr = typeof e === 'object' ? JSON.stringify(e) : String(e);
          if (e?.code === "sdkDisabled" || errStr.includes("sdkDisabled")) {
            // Expected in local/preview environments without QA tool
            console.log("[Platform] CrazyGames SDK disabled on this domain (expected).");
          } else {
            console.warn("[Platform] CrazyGames SDK init notice:", e);
          }
        }
      }

      resolve();
    });

    return this.initPromise;
  }

  gameLoadingStart() {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.loadingStart) {
      try {
        window.CrazyGames.SDK.game.loadingStart();
      } catch (e) {}
    }
  }

  gameLoadingFinished() {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.loadingStop) {
      try {
        window.CrazyGames.SDK.game.loadingStop();
      } catch (e) {}
    }
  }

  happytime() {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.happytime) {
      try {
        window.CrazyGames.SDK.game.happytime();
      } catch (e) {}
    }
  }

  reportGameCompletedPercentage(percent: number) {
    if (
      this.sdkLoaded &&
      window.CrazyGames?.SDK?.game?.reportGameCompletedPercentage
    ) {
      try {
        window.CrazyGames.SDK.game.reportGameCompletedPercentage(percent);
      } catch (e) {}
    }
  }

  gameplayStart() {
    if (this.isGameplayRunning) return;
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.gameplayStart) {
      try {
        this.isGameplayRunning = true;
        window.CrazyGames.SDK.game.gameplayStart();
      } catch (e) {}
    }
  }

  gameplayStop() {
    if (!this.isGameplayRunning) return;
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.gameplayStop) {
      try {
        this.isGameplayRunning = false;
        window.CrazyGames.SDK.game.gameplayStop();
      } catch (e) {}
    }
  }

  setGameContext(level: number) {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.setGameContext) {
      try {
        window.CrazyGames.SDK.game.setGameContext({ level: level.toString() });
      } catch (e) {}
    }
  }

  clearGameContext() {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.clearGameContext) {
      try {
        window.CrazyGames.SDK.game.clearGameContext();
      } catch (e) {}
    }
  }

  updateRoom(room: string, isJoinable: boolean, inviteParams: string = "") {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.updateRoom) {
      let parsedParams = {};
      try {
        parsedParams = JSON.parse(inviteParams);
      } catch (e) {
        if (inviteParams && inviteParams.startsWith("?room=")) {
          parsedParams = { room: inviteParams.split("=")[1] };
        } else if (inviteParams) {
          parsedParams = { param: inviteParams };
        }
      }
      try {
        window.CrazyGames.SDK.game.updateRoom({
          roomId: room,
          isJoinable,
          inviteParams: parsedParams,
        });
      } catch (e) {}
    }
  }

  leftRoom() {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.leftRoom) {
      try {
        window.CrazyGames.SDK.game.leftRoom();
      } catch (e) {}
    }
  }

  showInviteButton(inviteParams: string = "") {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.showInviteButton) {
      let parsedParams = {};
      try {
        parsedParams = JSON.parse(inviteParams);
      } catch (e) {
        if (inviteParams && inviteParams.startsWith("?room=")) {
          parsedParams = { room: inviteParams.split("=")[1] };
        } else if (inviteParams) {
          parsedParams = { param: inviteParams };
        }
      }
      try {
        window.CrazyGames.SDK.game.showInviteButton({ inviteParams: parsedParams });
      } catch (e) {}
    }
  }

  inviteLink(inviteParams: string = ""): string {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.inviteLink) {
      let parsedParams = {};
      try {
        parsedParams = JSON.parse(inviteParams);
      } catch (e) {
        if (inviteParams && inviteParams.startsWith("?room=")) {
          parsedParams = { room: inviteParams.split("=")[1] };
        } else if (inviteParams) {
          parsedParams = { param: inviteParams };
        }
      }
      try {
        return window.CrazyGames.SDK.game.inviteLink({ inviteParams: parsedParams });
      } catch (e) {
        return "";
      }
    }
    return "";
  }

  getInviteParam(key: string): string | null {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.game?.getInviteParam) {
      try {
        return window.CrazyGames.SDK.game.getInviteParam(key) || null;
      } catch (e) {}
    }
    return null;
  }

  async hasAdblock(): Promise<boolean> {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.ad?.hasAdblock) {
      try {
        return await window.CrazyGames.SDK.ad.hasAdblock();
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  async showInterstitial(): Promise<void> {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise((resolve) => {
        try {
          window.CrazyGames.SDK.ad.requestAd("midgame", {
            adStarted: () => {
              this._isAdRunning = true;
              if (document.pointerLockElement) document.exitPointerLock();
              this.gameplayStop();
              audio.suspend();
            },
            adError: () => {
              if (this._isAdRunning) this.resumeAfterAd();
              resolve();
            },
            adFinished: () => {
              if (this._isAdRunning) this.resumeAfterAd();
              resolve();
            },
          });
        } catch (e) {
          resolve();
        }
      });
    }
    return Promise.resolve();
  }

  async showRewarded(): Promise<boolean> {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise((resolve) => {
        try {
          window.CrazyGames.SDK.ad.requestAd("rewarded", {
            adStarted: () => {
              this._isAdRunning = true;
              if (document.pointerLockElement) document.exitPointerLock();
              this.gameplayStop();
              audio.suspend();
            },
            adError: () => {
              if (this._isAdRunning) this.resumeAfterAd();
              resolve(false);
            },
            adFinished: () => {
              if (this._isAdRunning) this.resumeAfterAd();
              resolve(true);
            },
          });
        } catch (e) {
          resolve(true);
        }
      });
    }
    return true;
  }

  private resumeAfterAd() {
    audio.resume();
    this.gameplayStart();
    this._isAdRunning = false;
  }

  async requestResponsiveBanner(id: string): Promise<void> {
    if (
      this.sdkLoaded &&
      window.CrazyGames?.SDK?.banner?.requestResponsiveBanner
    ) {
      try {
        await window.CrazyGames.SDK.banner.requestResponsiveBanner(id);
      } catch (e) {
        console.warn("requestResponsiveBanner failed:", e);
      }
    }
  }

  async requestBanner(
    id: string,
    width: number,
    height: number,
  ): Promise<void> {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.banner?.requestBanner) {
      try {
        await window.CrazyGames.SDK.banner.requestBanner({ id, width, height });
      } catch (e) {
        console.warn("requestBanner failed:", e);
      }
    }
  }

  clearBanner(id: string): void {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.banner?.clearBanner) {
      try {
        window.CrazyGames.SDK.banner.clearBanner(id);
      } catch (e) {
        console.warn("clearBanner failed:", e);
      }
    }
  }

  clearAllBanners(): void {
    if (this.sdkLoaded && window.CrazyGames?.SDK?.banner?.clearAllBanners) {
      try {
        window.CrazyGames.SDK.banner.clearAllBanners();
      } catch (e) {
        console.warn("clearAllBanners failed:", e);
      }
    }
  }
}

export function getPlatformAdapter(): PlatformAdapter {
  return new CrazyGamesAdapter();
}

export const platform = getPlatformAdapter();
