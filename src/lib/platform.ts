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
    try {
      const isInstant = !!window.CrazyGames?.SDK?.game?.isInstantMultiplayer;
      console.log(`[Platform] isInstantMultiplayer:`, isInstant);
      return isInstant;
    } catch (e) {
      console.warn(`[Platform] isInstantMultiplayer check failed:`, e);
      return false;
    }
  }

  async init() {
    if (this.initPromise) {
      console.log("[Platform] init already called, returning existing promise");
      return this.initPromise;
    }

    console.log("[Platform] Initializing Platform Adapter...");
    this.initPromise = new Promise(async (resolve) => {
      const hostname = window.location.hostname;
      const isLocalOrPreview =
        hostname.includes("run.app") ||
        hostname.includes("localhost") ||
        hostname.includes("127.0.0.1");

      console.log(`[Platform] Current hostname: "${hostname}", isLocalOrPreview: ${isLocalOrPreview}`);

      if (isLocalOrPreview) {
        console.log(
          "[Platform] Running on development or preview domain. CrazyGames SDK disabled.",
        );
        resolve();
        return;
      }

      // Intercept console.error to suppress sdkDisabled message
      const originalConsoleError = console.error;
      console.error = (...args: any[]) => {
        const isSdkDisabled = args.some((arg) => {
          if (typeof arg === "string" && arg.includes("sdkDisabled"))
            return true;
          if (arg && typeof arg === "object" && arg.code === "sdkDisabled")
            return true;
          try {
            if (
              arg &&
              typeof arg === "object" &&
              JSON.stringify(arg).includes("sdkDisabled")
            )
              return true;
          } catch (e) {}
          return false;
        });

        if (isSdkDisabled) {
          console.warn(
            "[Platform] CrazyGames SDK is disabled on this domain. Running in local test mode.",
          );
          return;
        }
        originalConsoleError.apply(console, args);
      };

      console.log("[Platform] Checking for window.CrazyGames presence...", {
        hasWindowCrazyGames: typeof window.CrazyGames !== "undefined",
        hasSDK: !!window.CrazyGames?.SDK,
      });

      if (typeof window.CrazyGames !== "undefined" && window.CrazyGames.SDK) {
        try {
          console.log("[Platform] Calling window.CrazyGames.SDK.init()...");
          await window.CrazyGames.SDK.init();
          console.log("[Platform] CrazyGames SDK successfully initialized!");
          this.sdkLoaded = true;

          // Get User Data
          const fetchUserData = async () => {
            try {
              console.log("[Platform] Fetching CrazyGames user data...");
              const user = await window.CrazyGames.SDK.user.getUser();
              console.log("[Platform] User data received:", user);
              if (user) {
                if (user.username) this.username = user.username;
                if (user.profilePictureUrl)
                  this.avatarUrl = user.profilePictureUrl;
              }
            } catch (e) {
              console.warn("[Platform] Failed to get user data", e);
            }
          };
          await fetchUserData();

          // Listen for auth changes (user logs in while playing)
          try {
            console.log("[Platform] Registering user auth listener...");
            window.CrazyGames.SDK.user.addAuthListener(fetchUserData);
          } catch (e) {
            console.warn("[Platform] Failed to add auth listener", e);
          }

          try {
            console.log("[Platform] Reading CrazyGames systemInfo...");
            const sysInfo = window.CrazyGames.SDK.user.systemInfo;
            console.log("[Platform] systemInfo:", sysInfo);
            if (sysInfo && sysInfo.countryCode) {
              const code = sysInfo.countryCode.toLowerCase();
              if (["fr", "it", "de", "es"].includes(code))
                this.systemLanguage = code;
              else if (["mx", "ar", "co", "cl", "pe", "ve"].includes(code))
                this.systemLanguage = "es";
              else if (["ch", "at"].includes(code)) this.systemLanguage = "de";
              else this.systemLanguage = "en";
              console.log(`[Platform] Resolved system language: ${this.systemLanguage} from country code: ${code}`);
            }
          } catch (e) {
            console.warn("[Platform] Failed to get system language", e);
          }

          try {
            console.log("[Platform] Registering settings change listener...");
            window.CrazyGames.SDK.game.addSettingsChangeListener(
              (newSettings: any) => {
                console.log("CrazyGames settings updated:", newSettings);
                if (
                  newSettings &&
                  typeof newSettings.muteAudio !== "undefined"
                ) {
                  if (newSettings.muteAudio) {
                    audio.setEnabled(false);
                    audio.setMusicEnabled(false);
                    audio.suspend();
                  } else {
                    audio.setEnabled(true);
                  }
                }
              },
            );
          } catch (e) {
            console.warn("[Platform] Failed to add settings listener", e);
          }

          try {
            console.log("[Platform] Registering join room listener...");
            window.CrazyGames.SDK.game.addJoinRoomListener(
              (inviteParams: any) => {
                console.log("[Platform] CrazyGames join room event triggered with params:", inviteParams);
                if (this.roomJoinCallback && inviteParams) {
                  this.roomJoinCallback(
                    typeof inviteParams === "object"
                      ? JSON.stringify(inviteParams)
                      : inviteParams,
                  );
                }
              },
            );

            // Check if started from invite
            if (window.CrazyGames.SDK.game.inviteParams) {
              console.log("[Platform] Initial inviteParams detected:", window.CrazyGames.SDK.game.inviteParams);
              setTimeout(() => {
                if (this.roomJoinCallback) {
                  this.roomJoinCallback(
                    typeof window.CrazyGames.SDK.game.inviteParams === "object"
                      ? JSON.stringify(window.CrazyGames.SDK.game.inviteParams)
                      : window.CrazyGames.SDK.game.inviteParams,
                  );
                }
              }, 500);
            }
          } catch (e) {
            console.warn("[Platform] Failed to register room join listener", e);
          }
        } catch (e: any) {
          if (e?.code === "sdkDisabled") {
            console.warn(
              "[Platform] CrazyGames SDK is disabled on this domain. Running in local test mode.",
            );
          } else {
            console.error("[Platform] CrazyGames SDK init failed:", e);
          }
        }
      } else {
        console.log("[Platform] window.CrazyGames not present on window object");
      }

      // Restore console.error after initialization finishes
      setTimeout(() => {
        console.error = originalConsoleError;
      }, 2000);

      console.log("[Platform] Platform initialization sequence finished, resolving initPromise");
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
    if (this.sdkLoaded) {
      this.isGameplayRunning = true;
      window.CrazyGames.SDK.game.gameplayStart();
    }
  }

  gameplayStop() {
    if (!this.isGameplayRunning) return;
    if (this.sdkLoaded) {
      this.isGameplayRunning = false;
      window.CrazyGames.SDK.game.gameplayStop();
    }
  }

  setGameContext(level: number) {
    if (this.sdkLoaded) {
      window.CrazyGames.SDK.game.setGameContext({ level: level.toString() });
    }
  }

  clearGameContext() {
    if (this.sdkLoaded) {
      window.CrazyGames.SDK.game.clearGameContext();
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
        console.warn("hasAdblock failed:", e);
        return false;
      }
    }
    return false;
  }

  async showInterstitial(): Promise<void> {
    if (this.sdkLoaded) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd("midgame", {
          adStarted: () => {
            console.log("Ad started");
            this._isAdRunning = true;
            if (document.pointerLockElement) document.exitPointerLock();
            this.gameplayStop();
            audio.suspend();
          },
          adError: (error: any) => {
            console.log("Ad error", error);
            if (this._isAdRunning) this.resumeAfterAd();
            resolve();
          },
          adFinished: () => {
            console.log("Ad finished");
            if (this._isAdRunning) this.resumeAfterAd();
            resolve();
          },
        });
      });
    }
    return Promise.resolve();
  }

  async showRewarded(): Promise<boolean> {
    if (this.sdkLoaded) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd("rewarded", {
          adStarted: () => {
            console.log("Ad started");
            this._isAdRunning = true;
            if (document.pointerLockElement) document.exitPointerLock();
            this.gameplayStop();
            audio.suspend();
          },
          adError: (error: any) => {
            console.log("Ad error", error);
            if (this._isAdRunning) this.resumeAfterAd();
            resolve(false);
          },
          adFinished: () => {
            console.log("Ad finished");
            if (this._isAdRunning) this.resumeAfterAd();
            resolve(true);
          },
        });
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
