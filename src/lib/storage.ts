import { DEFAULT_SETTINGS, type AppData, type IllustrationId, type Plant } from "./types";

const STORAGE_KEY = "polei-me:data:v1";
const VALID_ILLUSTRATIONS = new Set<IllustrationId>(["cactus", "orchid", "succulent", "fern"]);

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function sanitizePlant(value: unknown): Plant | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<Plant>;
  if (
    typeof candidate.id !== "string" ||
    typeof candidate.name !== "string" ||
    !candidate.name.trim() ||
    !VALID_ILLUSTRATIONS.has(candidate.illustrationId as IllustrationId) ||
    typeof candidate.intervalDays !== "number" ||
    !Number.isInteger(candidate.intervalDays) ||
    candidate.intervalDays < 1 ||
    candidate.intervalDays > 365 ||
    !isIsoDate(candidate.lastWateredAt)
  ) {
    return null;
  }

  return {
    id: candidate.id,
    name: candidate.name.trim().slice(0, 60),
    illustrationId: candidate.illustrationId as IllustrationId,
    intervalDays: candidate.intervalDays,
    lastWateredAt: candidate.lastWateredAt,
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : new Date().toISOString(),
  };
}

export function emptyAppData(): AppData {
  return {
    schemaVersion: 1,
    plants: [],
    settings: { ...DEFAULT_SETTINGS },
    notifiedOn: {},
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const plants = Array.isArray(parsed.plants)
      ? parsed.plants.map(sanitizePlant).filter((plant): plant is Plant => plant !== null)
      : [];

    return {
      schemaVersion: 1,
      plants,
      settings: {
        startWithWindows:
          typeof parsed.settings?.startWithWindows === "boolean"
            ? parsed.settings.startWithWindows
            : DEFAULT_SETTINGS.startWithWindows,
        notifications:
          typeof parsed.settings?.notifications === "boolean"
            ? parsed.settings.notifications
            : DEFAULT_SETTINGS.notifications,
      },
      notifiedOn:
        parsed.notifiedOn && typeof parsed.notifiedOn === "object" ? parsed.notifiedOn : {},
    };
  } catch {
    return emptyAppData();
  }
}

export function saveAppData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function createPlantId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `plant-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
