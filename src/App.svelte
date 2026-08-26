<script lang="ts">
  import { onMount } from "svelte";
  import {
    ArrowLeft,
    Bell,
    Download,
    Droplet,
    EyeOff,
    LoaderCircle,
    Plus,
    RotateCcw,
    Settings,
    Share2,
    Sparkles,
    Upload,
    X,
  } from "@lucide/svelte";
  import PlantForm from "./lib/components/PlantForm.svelte";
  import PlantRow from "./lib/components/PlantRow.svelte";
  import { getIllustration } from "./lib/illustrations";
  import {
    hideWidget,
    initializeDesktopBehavior,
    isTauri,
    readPlantImport,
    readAutostartEnabled,
    savePlantExport,
    sendWateringNotification,
    setAutostartEnabled,
  } from "./lib/native";
  import { getWateringStatus, sortPlantsByUrgency, todayIso } from "./lib/schedule";
  import { createPlantId, emptyAppData, loadAppData, saveAppData } from "./lib/storage";
  import {
    mergeImportedPlants,
    parsePlantExport,
    PlantTransferError,
    serializePlantExport,
  } from "./lib/transfer";
  import type { AppData, AppSettings, Plant } from "./lib/types";

  type View = "plants" | "form" | "settings";

  let data: AppData = emptyAppData();
  let view: View = "plants";
  let editingPlant: Plant | null = null;
  let toastMessage = "";
  let toastActionLabel = "";
  let toastAction: (() => void) | null = null;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let autostartAvailable = isTauri();
  let nativeError = "";
  let transferBusy: "import" | "export" | null = null;
  let transferError = "";

  $: sortedPlants = sortPlantsByUrgency(data.plants);
  $: duePlants = sortedPlants.filter((plant) => getWateringStatus(plant).daysUntil <= 0);
  $: todaySummary = duePlants.length === 0
    ? data.plants.length === 0
      ? "Добави първото си растение"
      : "Всички растения са спокойни"
    : duePlants.length === 1
      ? "1 растение чака вода"
      : `${duePlants.length} растения чакат вода`;

  function persist(next: AppData): void {
    data = next;
    saveAppData(data);
  }

  function showToast(message: string, actionLabel = "", action: (() => void) | null = null): void {
    if (toastTimer) clearTimeout(toastTimer);
    toastMessage = message;
    toastActionLabel = actionLabel;
    toastAction = action;
    toastTimer = setTimeout(() => {
      toastMessage = "";
      toastAction = null;
    }, 5000);
  }

  function openNewPlant(): void {
    editingPlant = null;
    view = "form";
  }

  function editPlant(id: string): void {
    editingPlant = data.plants.find((plant) => plant.id === id) ?? null;
    view = "form";
  }

  function savePlant(value: Omit<Plant, "id" | "createdAt">): void {
    if (editingPlant) {
      persist({
        ...data,
        plants: data.plants.map((plant) => (plant.id === editingPlant?.id ? { ...plant, ...value } : plant)),
      });
      showToast("Промените са запазени.");
    } else {
      persist({
        ...data,
        plants: [
          ...data.plants,
          { ...value, id: createPlantId(), createdAt: new Date().toISOString() },
        ],
      });
      showToast("Растението е добавено.");
    }
    view = "plants";
    editingPlant = null;
  }

  function waterPlant(id: string): void {
    const target = data.plants.find((plant) => plant.id === id);
    if (!target) return;
    const previousDate = target.lastWateredAt;
    persist({
      ...data,
      plants: data.plants.map((plant) => (plant.id === id ? { ...plant, lastWateredAt: todayIso() } : plant)),
    });
    showToast(`Поливането на ${target.name} е отбелязано.`, "Отмени", () => {
      persist({
        ...data,
        plants: data.plants.map((plant) => (plant.id === id ? { ...plant, lastWateredAt: previousDate } : plant)),
      });
    });
  }

  function deletePlant(id: string): void {
    const target = data.plants.find((plant) => plant.id === id);
    if (!target) return;
    const originalIndex = data.plants.findIndex((plant) => plant.id === id);
    persist({ ...data, plants: data.plants.filter((plant) => plant.id !== id) });
    showToast("Растението е изтрито.", "Върни", () => {
      const restored = [...data.plants];
      restored.splice(Math.max(0, originalIndex), 0, target);
      persist({ ...data, plants: restored });
    });
  }

  async function exportPlants(): Promise<void> {
    if (!data.plants.length || transferBusy) return;
    transferBusy = "export";
    transferError = "";
    try {
      const saved = await savePlantExport(
        serializePlantExport(data.plants),
        `polei-me-cvetya-${todayIso()}.json`,
      );
      if (saved) {
        showToast(
          data.plants.length === 1
            ? "1 цвете е експортирано."
            : `${data.plants.length} цветя са експортирани.`,
        );
      }
    } catch {
      transferError = "Файлът не можа да бъде запазен. Избери друго място и опитай отново.";
    } finally {
      transferBusy = null;
    }
  }

  async function importPlants(): Promise<void> {
    if (transferBusy) return;
    transferBusy = "import";
    transferError = "";
    try {
      const contents = await readPlantImport();
      if (contents === null) return;
      const imported = parsePlantExport(contents);
      if (!imported.length) {
        showToast("Файлът не съдържа цветя.");
        return;
      }

      const result = mergeImportedPlants(data.plants, imported);
      persist({ ...data, plants: result.plants });
      if (result.added === 0 && result.updated === 0) {
        showToast("Всички цветя от файла вече са тук.");
      } else {
        showToast(`Добавени: ${result.added} · обновени: ${result.updated}.`);
      }
    } catch (error) {
      transferError = error instanceof PlantTransferError
        ? error.message
        : "Файлът не можа да бъде прочетен. Опитай с друг export от „Полей ме!“.";
    } finally {
      transferBusy = null;
    }
  }

  async function updateSetting(key: keyof AppSettings, enabled: boolean): Promise<void> {
    nativeError = "";
    try {
      if (key === "startWithWindows") await setAutostartEnabled(enabled);
      persist({ ...data, settings: { ...data.settings, [key]: enabled } });
      if (key === "notifications" && enabled) await checkNotifications();
    } catch {
      nativeError = "Настройката не можа да се промени. Опитай отново след инсталиране на приложението.";
    }
  }

  async function checkNotifications(): Promise<void> {
    if (!data.settings.notifications) return;
    const today = todayIso();
    const waiting = data.plants.filter(
      (plant) => getWateringStatus(plant).daysUntil <= 0 && data.notifiedOn[plant.id] !== today,
    );
    if (!waiting.length) return;
    try {
      const sent = await sendWateringNotification(waiting);
      if (!sent) return;
      persist({
        ...data,
        notifiedOn: {
          ...data.notifiedOn,
          ...Object.fromEntries(waiting.map((plant) => [plant.id, today])),
        },
      });
    } catch {
      // Notifications remain optional; the visible widget still shows every due plant.
    }
  }

  async function hide(): Promise<void> {
    await hideWidget();
  }

  onMount(() => {
    data = loadAppData();
    let notificationInterval: ReturnType<typeof setInterval>;

    void (async () => {
      try {
        await initializeDesktopBehavior();
        if (isTauri()) {
          const enabled = await readAutostartEnabled();
          if (data.settings.startWithWindows && !enabled) await setAutostartEnabled(true);
        }
      } catch {
        autostartAvailable = false;
      }
      await checkNotifications();
      notificationInterval = setInterval(() => void checkNotifications(), 60_000);
    })();

    return () => {
      if (notificationInterval) clearInterval(notificationInterval);
      if (toastTimer) clearTimeout(toastTimer);
    };
  });
</script>

<svelte:head><title>Полей ме!</title></svelte:head>

<div class="app-shell">
  {#if view === "plants"}
    <header class="widget-header">
      <div class="drag-region" data-tauri-drag-region>
        <span class="brand-mark" aria-hidden="true"><Droplet size={21} fill="currentColor" /></span>
        <span class="brand-name">Полей ме!</span>
      </div>
      <div class="header-actions">
        <button class="icon-button header-button" type="button" aria-label="Настройки" on:click={() => (view = "settings")}>
          <Settings size={19} aria-hidden="true" />
        </button>
        <button class="icon-button header-button" type="button" aria-label="Скрий върху десктопа" on:click={hide}>
          <EyeOff size={19} aria-hidden="true" />
        </button>
        <button class="icon-button add-button" type="button" aria-label="Добави растение" on:click={openNewPlant}>
          <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
    </header>

    <section class="today-summary" class:has-due={duePlants.length > 0} aria-label="Обобщение за днес">
      <div class="summary-icon" aria-hidden="true"><Droplet size={19} fill="currentColor" /></div>
      <div>
        <p class="summary-label">Днес</p>
        <p class="summary-text">{todaySummary}</p>
      </div>
    </section>

    <main class="plant-list" id="main-content">
      {#if sortedPlants.length === 0}
        <section class="empty-state">
          <div class="empty-art" aria-hidden="true">
            <img src={getIllustration("fern").src} alt="" />
            <span class="empty-drop"><Droplet size={24} fill="currentColor" /></span>
          </div>
          <div class="empty-copy">
            <h1>Тук ще расте твоят график</h1>
            <p>Добави растение, избери картинка и кажи през колко дни има нужда от вода.</p>
          </div>
          <button class="button primary-button empty-action" type="button" on:click={openNewPlant}>
            <Plus size={18} aria-hidden="true" />
            Добави първото растение
          </button>
        </section>
      {:else}
        {#each sortedPlants as plant (plant.id)}
          <PlantRow {plant} onWater={waterPlant} onEdit={editPlant} onDelete={deletePlant} />
        {/each}
      {/if}
    </main>

    <footer class="widget-footer">
      <span class="status-dot" aria-hidden="true"></span>
      Стартира с Windows · стои върху десктопа
    </footer>
  {:else}
    <header class="view-header">
      <button class="icon-button back-button" type="button" aria-label="Назад към растенията" on:click={() => (view = "plants")}>
        <ArrowLeft size={20} aria-hidden="true" />
      </button>
      <div class="view-title" data-tauri-drag-region>
        <p>{view === "settings" ? "Настройки" : editingPlant ? "Редактирай растение" : "Ново растение"}</p>
      </div>
      <button class="icon-button header-button" type="button" aria-label="Скрий върху десктопа" on:click={hide}>
        <X size={20} aria-hidden="true" />
      </button>
    </header>

    <main class="view-content">
      {#if view === "form"}
        {#key editingPlant?.id ?? "new-plant"}
          <PlantForm plant={editingPlant} onSave={savePlant} onCancel={() => (view = "plants")} />
        {/key}
      {:else}
        <section class="settings-view">
          <div class="settings-intro">
            <span class="settings-art" aria-hidden="true"><Sparkles size={22} /></span>
            <div>
              <h1>Тих помощник за растенията</h1>
              <p>Работи локално и показва напомняния само когато има растение за поливане.</p>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-icon" aria-hidden="true"><RotateCcw size={19} /></div>
            <div class="setting-copy">
              <label for="autostart-toggle">Стартирай с Windows</label>
              <p>Widget-ът се връща на десктопа след рестарт.</p>
            </div>
            <input
              id="autostart-toggle"
              class="toggle"
              type="checkbox"
              checked={data.settings.startWithWindows}
              disabled={!autostartAvailable}
              on:change={(event) => void updateSetting("startWithWindows", event.currentTarget.checked)}
            />
          </div>

          <div class="setting-row">
            <div class="setting-icon" aria-hidden="true"><Bell size={19} /></div>
            <div class="setting-copy">
              <label for="notification-toggle">Windows известия</label>
              <p>Едно известие на ден за чакащите растения.</p>
            </div>
            <input
              id="notification-toggle"
              class="toggle"
              type="checkbox"
              checked={data.settings.notifications}
              on:change={(event) => void updateSetting("notifications", event.currentTarget.checked)}
            />
          </div>

          <section class="transfer-section" aria-labelledby="transfer-title" aria-busy={transferBusy !== null}>
            <div class="transfer-heading">
              <div class="setting-icon transfer-icon" aria-hidden="true"><Share2 size={19} /></div>
              <div class="setting-copy">
                <h2 id="transfer-title">Споделяне на цветята</h2>
                <p>Прехвърля името, картинката, графика и последното поливане.</p>
              </div>
            </div>

            <div class="transfer-actions">
              <button
                class="button secondary-button transfer-button"
                type="button"
                disabled={!data.plants.length || transferBusy !== null}
                title={data.plants.length ? "Запази файл за колега" : "Първо добави цвете"}
                on:click={() => void exportPlants()}
              >
                {#if transferBusy === "export"}<LoaderCircle class="spinner" size={18} aria-hidden="true" />{:else}<Upload size={18} aria-hidden="true" />{/if}
                {transferBusy === "export" ? "Експортиране…" : "Експорт"}
              </button>
              <button
                class="button primary-button transfer-button"
                type="button"
                disabled={transferBusy !== null}
                on:click={() => void importPlants()}
              >
                {#if transferBusy === "import"}<LoaderCircle class="spinner" size={18} aria-hidden="true" />{:else}<Download size={18} aria-hidden="true" />{/if}
                {transferBusy === "import" ? "Импортиране…" : "Импорт"}
              </button>
            </div>

            <p class="transfer-hint">
              Import запазва наличните цветя и не създава копия при повторно добавяне на същия файл.
            </p>
          </section>

          {#if nativeError}<p class="settings-error" role="alert">{nativeError}</p>{/if}
          {#if transferError}<p class="settings-error" role="alert">{transferError}</p>{/if}

          <aside class="desktop-note">
            <Droplet size={19} fill="currentColor" aria-hidden="true" />
            <p>Прозорецът стои под нормалните приложения. Скрий го от заглавната лента и го върни от иконата до часовника.</p>
          </aside>
        </section>
      {/if}
    </main>
  {/if}

  {#if toastMessage}
    <div class="toast" role="status" aria-live="polite">
      <span>{toastMessage}</span>
      {#if toastAction}
        <button
          type="button"
          on:click={() => {
            toastAction?.();
            toastMessage = "";
            toastAction = null;
          }}>{toastActionLabel}</button
        >
      {/if}
    </div>
  {/if}
</div>
