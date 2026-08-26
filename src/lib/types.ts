export type IllustrationId = "cactus" | "orchid" | "succulent" | "fern";

export interface Plant {
  id: string;
  name: string;
  illustrationId: IllustrationId;
  intervalDays: number;
  lastWateredAt: string;
  createdAt: string;
}

export interface AppSettings {
  startWithWindows: boolean;
  notifications: boolean;
}

export interface AppData {
  schemaVersion: 1;
  plants: Plant[];
  settings: AppSettings;
  notifiedOn: Record<string, string>;
}

export const DEFAULT_SETTINGS: AppSettings = {
  startWithWindows: true,
  notifications: true,
};
