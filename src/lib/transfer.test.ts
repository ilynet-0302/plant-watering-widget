import { describe, expect, it } from "vitest";
import { mergeImportedPlants, parsePlantExport, PlantTransferError, serializePlantExport } from "./transfer";
import type { Plant } from "./types";

const fern: Plant = {
  id: "fern-1",
  name: "Папрат",
  illustrationId: "fern",
  intervalDays: 4,
  lastWateredAt: "2026-08-24",
  createdAt: "2026-08-20T10:00:00.000Z",
};

describe("plant transfer", () => {
  it("round-trips a valid export", () => {
    expect(parsePlantExport(serializePlantExport([fern]))).toEqual([fern]);
  });

  it("rejects files that are not Полей ме! exports", () => {
    expect(() => parsePlantExport('{"plants":[]}')).toThrow(PlantTransferError);
  });

  it("merges new plants without removing existing ones", () => {
    const cactus: Plant = { ...fern, id: "cactus-1", name: "Кактус", illustrationId: "cactus" };
    const result = mergeImportedPlants([fern], [cactus]);

    expect(result).toMatchObject({ added: 1, updated: 0, unchanged: 0 });
    expect(result.plants).toEqual([fern, cactus]);
  });

  it("updates matching ids and does not duplicate repeated imports", () => {
    const updatedFern: Plant = { ...fern, intervalDays: 6 };
    const first = mergeImportedPlants([fern], [updatedFern]);
    const second = mergeImportedPlants(first.plants, [updatedFern]);

    expect(first).toMatchObject({ added: 0, updated: 1, unchanged: 0 });
    expect(second).toMatchObject({ added: 0, updated: 0, unchanged: 1 });
    expect(second.plants).toHaveLength(1);
  });
});
