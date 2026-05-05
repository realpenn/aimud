import { defaultStory } from "./content";
import type { GameState, StoryPackage } from "./types";

export function createInitialGameState(story: StoryPackage = defaultStory): GameState {
  const activeQuest = story.quests[0];
  return {
    storyId: story.id,
    activeQuestId: activeQuest?.id ?? "main",
    player: {
      name: "访客",
      accessLevel: 1,
      insight: 1,
      tech: 1,
      influence: 1,
      inventory: [],
    },
    currentLocationId: story.startLocationId,
    locations: Object.fromEntries(
      story.locations.map((location) => [
        location.id,
        {
          isUnlocked: location.id === story.startLocationId,
          isVisited: location.id === story.startLocationId,
        },
      ]),
    ),
    npcs: Object.fromEntries(
      story.npcs.map((npc) => [
        npc.id,
        {
          trust: 0,
          mood: "neutral",
          memoryNotes: [],
          hasMetPlayer: false,
        },
      ]),
    ),
    factions: Object.fromEntries(
      story.factions.map((faction) => [
        faction.id,
        {
          reputation: faction.defaultReputation,
        },
      ]),
    ),
    quests: Object.fromEntries(
      story.quests.map((quest) => [
        quest.id,
        {
          stage: 0,
          completed: false,
        },
      ]),
    ),
    clues: Object.fromEntries(
      story.clues.map((clue) => [
        clue.id,
        {
          discovered: false,
        },
      ]),
    ),
    flags: { ...story.rules.initialFlags },
    dialogueHistory: [
      {
        id: "boot-sequence",
        speaker: "system",
        text: story.worldIntro,
        timestamp: new Date().toISOString(),
      },
    ],
  };
}
