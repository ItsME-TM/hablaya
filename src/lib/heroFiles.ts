import { HERO_MODELS } from "../data/heroes.ts";

let checking: Promise<Set<string>> | null = null;

/**
 * Which hero models are actually on the server (the .glb files are added by hand, see README).
 * Asks once per page with HEAD requests; a hero whose file is missing shows "Coming soon" in the wardrobe.
 */
export function availableHeroes(): Promise<Set<string>> {
  if (!checking) {
    checking = Promise.all(
      HERO_MODELS.map((hero) =>
        fetch(hero.file, { method: "HEAD" })
          .then((response) => (response.ok ? hero.id : null))
          .catch(() => null),
      ),
    ).then((ids) => new Set(ids.filter((id): id is string => id !== null)));
  }
  return checking;
}
