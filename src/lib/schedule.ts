import type { Plant } from "./types";

const DAY_MS = 86_400_000;

export type WateringState = "overdue" | "today" | "soon" | "later";

export interface WateringStatus {
  daysUntil: number;
  dueDate: string;
  state: WateringState;
  label: string;
  dateLabel: string;
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function toLocalIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayIso(now = new Date()): string {
  return toLocalIso(now);
}

export function addDays(value: string, days: number): string {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + days);
  return toLocalIso(date);
}

export function daysBetween(from: string, to: string): number {
  const fromDate = parseLocalDate(from);
  const toDate = parseLocalDate(to);
  const fromUtc = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const toUtc = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((toUtc - fromUtc) / DAY_MS);
}

function pluralDays(value: number): string {
  return value === 1 ? "ден" : "дни";
}

export function getWateringStatus(plant: Plant, now = new Date()): WateringStatus {
  const dueDate = addDays(plant.lastWateredAt, plant.intervalDays);
  const daysUntil = daysBetween(todayIso(now), dueDate);
  let state: WateringState;
  let label: string;

  if (daysUntil < 0) {
    const lateBy = Math.abs(daysUntil);
    state = "overdue";
    label = `Просрочено с ${lateBy} ${pluralDays(lateBy)}`;
  } else if (daysUntil === 0) {
    state = "today";
    label = "Полей днес";
  } else if (daysUntil === 1) {
    state = "soon";
    label = "Утре";
  } else {
    state = daysUntil <= 3 ? "soon" : "later";
    label = `След ${daysUntil} дни`;
  }

  return {
    daysUntil,
    dueDate,
    state,
    label,
    dateLabel: new Intl.DateTimeFormat("bg-BG", {
      day: "numeric",
      month: "short",
    }).format(parseLocalDate(dueDate)),
  };
}

export function sortPlantsByUrgency(plants: readonly Plant[], now = new Date()): Plant[] {
  return [...plants].sort((left, right) => {
    const leftStatus = getWateringStatus(left, now);
    const rightStatus = getWateringStatus(right, now);
    return leftStatus.daysUntil - rightStatus.daysUntil || left.name.localeCompare(right.name, "bg");
  });
}
