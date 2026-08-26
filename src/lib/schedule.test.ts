import { describe, expect, it } from "vitest";
import { addDays, daysBetween, getWateringStatus, sortPlantsByUrgency, todayIso } from "./schedule";
import type { Plant } from "./types";

function plant(overrides: Partial<Plant>): Plant {
  return {
    id: "one",
    name: "Орхидея",
    illustrationId: "orchid",
    intervalDays: 7,
    lastWateredAt: "2026-08-19",
    createdAt: "2026-08-19T09:00:00.000Z",
    ...overrides,
  };
}

describe("watering schedule", () => {
  it("calculates due dates with calendar days", () => {
    expect(addDays("2026-08-19", 7)).toBe("2026-08-26");
    expect(daysBetween("2026-08-26", "2026-08-28")).toBe(2);
  });

  it("labels plants due today", () => {
    const status = getWateringStatus(plant({}), new Date(2026, 7, 26, 9));
    expect(status.state).toBe("today");
    expect(status.label).toBe("Полей днес");
  });

  it("sorts overdue plants first", () => {
    const plants = [
      plant({ id: "later", name: "Кактус", lastWateredAt: "2026-08-25", intervalDays: 14 }),
      plant({ id: "late", name: "Папрат", lastWateredAt: "2026-08-10", intervalDays: 5 }),
    ];
    expect(sortPlantsByUrgency(plants, new Date(2026, 7, 26))[0].id).toBe("late");
  });

  it("uses local calendar dates", () => {
    expect(todayIso(new Date(2026, 7, 26, 23, 59))).toBe("2026-08-26");
  });
});
