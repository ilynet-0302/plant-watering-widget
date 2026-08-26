import type { IllustrationId } from "./types";

export interface PlantIllustration {
  id: IllustrationId;
  name: string;
  src: string;
  alt: string;
}

export const PLANT_ILLUSTRATIONS: readonly PlantIllustration[] = [
  {
    id: "orchid",
    name: "Орхидея",
    src: "/plants/orchid.png",
    alt: "Ботаническа илюстрация на орхидея в саксия",
  },
  {
    id: "fern",
    name: "Папрат",
    src: "/plants/fern.png",
    alt: "Ботаническа илюстрация на папрат в саксия",
  },
  {
    id: "succulent",
    name: "Сукулент",
    src: "/plants/succulent.png",
    alt: "Ботаническа илюстрация на сукулент в саксия",
  },
  {
    id: "cactus",
    name: "Кактус",
    src: "/plants/cactus.png",
    alt: "Ботаническа илюстрация на кактус в саксия",
  },
] as const;

export function getIllustration(id: IllustrationId): PlantIllustration {
  return PLANT_ILLUSTRATIONS.find((illustration) => illustration.id === id) ?? PLANT_ILLUSTRATIONS[0];
}
