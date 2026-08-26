<script lang="ts">
  import { Check, Droplets } from "@lucide/svelte";
  import { PLANT_ILLUSTRATIONS } from "../illustrations";
  import { todayIso } from "../schedule";
  import type { IllustrationId, Plant } from "../types";

  export let plant: Plant | null = null;
  export let onSave: (value: Omit<Plant, "id" | "createdAt">) => void;
  export let onCancel: () => void;

  let name = plant?.name ?? "";
  let illustrationId: IllustrationId = plant?.illustrationId ?? "orchid";
  let intervalDays = plant?.intervalDays ?? 7;
  let lastWateredAt = plant?.lastWateredAt ?? todayIso();
  let errors: { name?: string; intervalDays?: string; lastWateredAt?: string } = {};

  function validate(): boolean {
    errors = {};
    if (!name.trim()) errors.name = "Въведи име на растението.";
    if (!Number.isInteger(Number(intervalDays)) || Number(intervalDays) < 1 || Number(intervalDays) > 365) {
      errors.intervalDays = "Интервалът трябва да е между 1 и 365 дни.";
    }
    if (!lastWateredAt) errors.lastWateredAt = "Избери кога е било последното поливане.";
    return Object.keys(errors).length === 0;
  }

  function submit(): void {
    if (!validate()) return;
    onSave({
      name: name.trim(),
      illustrationId,
      intervalDays: Number(intervalDays),
      lastWateredAt,
    });
  }
</script>

<form class="plant-form" on:submit|preventDefault={submit} novalidate>
  <div class="field-group">
    <label for="plant-name">Име на растението</label>
    <input
      id="plant-name"
      class:error-field={errors.name}
      bind:value={name}
      maxlength="60"
      autocomplete="off"
      aria-describedby={errors.name ? "plant-name-error" : undefined}
      placeholder="Например: Орхидеята до прозореца"
      on:blur={validate}
    />
    {#if errors.name}<p class="field-error" id="plant-name-error">{errors.name}</p>{/if}
  </div>

  <fieldset class="illustration-fieldset">
    <legend>Избери илюстрация</legend>
    <div class="illustration-picker">
      {#each PLANT_ILLUSTRATIONS as illustration}
        <button
          type="button"
          class:selected={illustrationId === illustration.id}
          class="illustration-option"
          aria-pressed={illustrationId === illustration.id}
          on:click={() => (illustrationId = illustration.id)}
        >
          <img src={illustration.src} alt="" />
          <span>{illustration.name}</span>
          {#if illustrationId === illustration.id}
            <span class="selection-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
          {/if}
        </button>
      {/each}
    </div>
  </fieldset>

  <div class="form-row">
    <div class="field-group">
      <label for="watering-interval">Поливай на всеки</label>
      <div class="number-field">
        <input
          id="watering-interval"
          class:error-field={errors.intervalDays}
          type="number"
          min="1"
          max="365"
          step="1"
          bind:value={intervalDays}
          aria-describedby={errors.intervalDays ? "watering-interval-error" : undefined}
          on:blur={validate}
        />
        <span>дни</span>
      </div>
      {#if errors.intervalDays}<p class="field-error" id="watering-interval-error">{errors.intervalDays}</p>{/if}
    </div>

    <div class="field-group">
      <label for="last-watered">Последно поливане</label>
      <input
        id="last-watered"
        class:error-field={errors.lastWateredAt}
        type="date"
        bind:value={lastWateredAt}
        max={todayIso()}
        aria-describedby={errors.lastWateredAt ? "last-watered-error" : undefined}
        on:blur={validate}
      />
      {#if errors.lastWateredAt}<p class="field-error" id="last-watered-error">{errors.lastWateredAt}</p>{/if}
    </div>
  </div>

  <aside class="schedule-preview" aria-label="Как работи графикът">
    <Droplets size={20} aria-hidden="true" />
    <p>След „Полях го“ следващата дата ще се изчисли автоматично според този интервал.</p>
  </aside>

  <div class="form-actions">
    <button type="button" class="button secondary-button" on:click={onCancel}>Отказ</button>
    <button type="submit" class="button primary-button">{plant ? "Запази промените" : "Добави растение"}</button>
  </div>
</form>
