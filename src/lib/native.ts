import type { Plant } from "./types";

export function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

export async function initializeDesktopBehavior(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("ensure_desktop_behavior");
}

export async function hideWidget(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("hide_widget");
}

export async function readAutostartEnabled(): Promise<boolean> {
  if (!isTauri()) return false;
  const { isEnabled } = await import("@tauri-apps/plugin-autostart");
  return isEnabled();
}

export async function setAutostartEnabled(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  const { disable, enable } = await import("@tauri-apps/plugin-autostart");
  if (enabled) await enable();
  else await disable();
}

export async function savePlantExport(contents: string, defaultFileName: string): Promise<boolean> {
  if (isTauri()) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const path = await save({
      title: "Експорт на цветята",
      defaultPath: defaultFileName,
      filters: [{ name: "Полей ме!", extensions: ["json"] }],
    });
    if (!path) return false;
    await writeTextFile(path, contents);
    return true;
  }

  const blob = new Blob([contents], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = defaultFileName;
  anchor.click();
  URL.revokeObjectURL(url);
  return true;
}

export async function readPlantImport(): Promise<string | null> {
  if (isTauri()) {
    const [{ open }, { readTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const path = await open({
      title: "Импорт на цветята",
      multiple: false,
      directory: false,
      filters: [{ name: "Полей ме!", extensions: ["json"] }],
    });
    if (typeof path !== "string") return null;
    return readTextFile(path);
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      file.text().then(resolve, reject);
    }, { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}

export async function sendWateringNotification(plants: readonly Plant[]): Promise<boolean> {
  if (!plants.length) return false;
  const title = plants.length === 1 ? `Време е за ${plants[0].name}` : `${plants.length} растения чакат вода`;
  const body = plants.length === 1 ? "Отвори „Полей ме!“ и отбележи поливането." : plants.map((plant) => plant.name).join(", ");

  if (isTauri()) {
    const { isPermissionGranted, requestPermission, sendNotification } = await import(
      "@tauri-apps/plugin-notification"
    );
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (!granted) return false;
    sendNotification({ title, body });
    return true;
  }

  if (!("Notification" in window)) return false;
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") return false;
  new Notification(title, { body });
  return true;
}
