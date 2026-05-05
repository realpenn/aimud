import { defaultStory } from "../src/game/content";
import type { ContentBundle, StoryPackage } from "../src/game/types";
import { readStory } from "./storyStore";

export async function loadStory(storyId: string): Promise<StoryPackage> {
  return readStory(storyId);
}

export function loadContent(): ContentBundle {
  return {
    locations: defaultStory.locations,
    npcs: defaultStory.npcs,
    factions: defaultStory.factions,
    quests: defaultStory.quests,
    endings: defaultStory.endings,
    clues: defaultStory.clues,
  };
}

export function invalidateCache(): void {
  // File-backed stories are read on demand.
}
