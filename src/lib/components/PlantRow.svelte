<script lang="ts">
  import { CalendarDays, Droplet, Pencil, Trash2 } from "@lucide/svelte";
  import { getIllustration } from "../illustrations";
  import { getWateringStatus } from "../schedule";
  import type { Plant } from "../types";

  export let plant: Plant;
  export let onWater: (id: string) => void;
  export let onEdit: (id: string) => void;
  export let onDelete: (id: string) => void;

  $: illustration = getIllustration(plant.illustrationId);
  $: status = getWateringStatus(plant);
</script>

<article class="plant-row" data-state={status.state}>
  <div class="plant-art-wrap">
    <img class="plant-art" src={illustration.src} alt={illustration.alt} />
  </div>

  <div class="plant-content">
    <div class="plant-title-line">
      <h2>{plant.name}</h2>
      <div class="plant-menu">
        <button class="icon-button quiet-button" type="button" aria-label={`Редактирай ${plant.name}`} on:click={() => onEdit(plant.id)}>
          <Pencil size={17} aria-hidden="true" />
        </button>
        <button class="icon-button quiet-button danger-hover" type="button" aria-label={`Изтрий ${plant.name}`} on:click={() => onDelete(plant.id)}>
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>
    </div>

    <p class="watering-status">
      <Droplet size={17} fill="currentColor" aria-hidden="true" />
      <span>{status.label}</span>
      <span class="due-date">· {status.dateLabel}</span>
    </p>

    <p class="watering-interval">
      <CalendarDays size={16} aria-hidden="true" />
      На всеки {plant.intervalDays} {plant.intervalDays === 1 ? "ден" : "дни"}
    </p>
  </div>

  <button
    class="water-button"
    type="button"
    title="Полях го"
    on:click={() => onWater(plant.id)}
    aria-label={`Отбележи ${plant.name} като поляно`}
  >
    <Droplet size={18} fill="currentColor" aria-hidden="true" />
    <span>Полях го</span>
  </button>
</article>
