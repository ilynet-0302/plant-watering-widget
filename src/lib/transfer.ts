import { sanitizePlant } from "./storage";
import type { Plant } from "./types";

const EXPORT_FORMAT = "polei-me-plants";
const EXPORT_VERSION = 1;
const MAX_FILE_LENGTH = 1_000_000;
const MAX_PLANTS = 500;

interface PlantExportFile {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  exportedAt: string;
  plants: Plant[];
}

export interface PlantMergeResult {
  plants: Plant[];
  added: number;
  updated: number;
  unchanged: number;
}

export class PlantTransferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlantTransferError";
  }
}

export function serializePlantExport(plants: readonly Plant[]): string {
  const payload: PlantExportFile = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    plants: [...plants],
  };

  return JSON.stringify(payload, null, 2);
}

export function parsePlantExport(raw: string): Plant[] {
  if (raw.length > MAX_FILE_LENGTH) {
    throw new PlantTransferError("Файлът е прекалено голям за списък с цветя.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new PlantTransferError("Файлът не е валиден export от „Полей ме!“.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new PlantTransferError("Файлът не е валиден export от „Полей ме!“.");
  }

  const candidate = parsed as Partial<PlantExportFile>;
  if (
    candidate.format !== EXPORT_FORMAT ||
    candidate.version !== EXPORT_VERSION ||
    !Array.isArray(candidate.plants)
  ) {
    throw new PlantTransferError("Файлът е от непозната или неподдържана версия.");
  }

  if (candidate.plants.length > MAX_PLANTS) {
    throw new PlantTransferError(`Файлът съдържа повече от ${MAX_PLANTS} цветя.`);
  }

  const plants = candidate.plants.map(sanitizePlant);
  if (plants.some((plant) => plant === null)) {
    throw new PlantTransferError("Някои цветя във файла имат невалидни данни.");
  }

  const validPlants = plants as Plant[];
  if (new Set(validPlants.map((plant) => plant.id)).size !== validPlants.length) {
    throw new PlantTransferError("Файлът съдържа повтарящи се цветя.");
  }

  return validPlants;
}

function plantsMatch(left: Plant, right: Plant): boolean {
  return (
    left.id === right.id &&
    left.name === right.name &&
    left.illustrationId === right.illustrationId &&
    left.intervalDays === right.intervalDays &&
    left.lastWateredAt === right.lastWateredAt &&
    left.createdAt === right.createdAt
  );
}

export function mergeImportedPlants(
  existing: readonly Plant[],
  imported: readonly Plant[],
): PlantMergeResult {
  const plants = [...existing];
  const indexById = new Map(plants.map((plant, index) => [plant.id, index]));
  let added = 0;
  let updated = 0;
  let unchanged = 0;

  for (const plant of imported) {
    const existingIndex = indexById.get(plant.id);
    if (existingIndex === undefined) {
      indexById.set(plant.id, plants.length);
      plants.push(plant);
      added += 1;
    } else if (plantsMatch(plants[existingIndex], plant)) {
      unchanged += 1;
    } else {
      plants[existingIndex] = plant;
      updated += 1;
    }
  }

  return { plants, added, updated, unchanged };
}
