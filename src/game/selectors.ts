import { createStoryMaps, defaultStory } from "./content";
import type { DialogueMessage, GameState, LocationConfig, NpcConfig, StoryPackage } from "./types";

export function getCurrentLocation(story: StoryPackage, state: GameState): LocationConfig;
export function getCurrentLocation(state: GameState): LocationConfig;
export function getCurrentLocation(storyOrState: StoryPackage | GameState, maybeState?: GameState): LocationConfig {
  const story = maybeState ? (storyOrState as StoryPackage) : defaultStory;
  const state = maybeState ?? (storyOrState as GameState);
  return createStoryMaps(story).locationMap[state.currentLocationId] ?? story.locations[0];
}

export function getLocationNpcs(story: StoryPackage, state: GameState): NpcConfig[];
export function getLocationNpcs(state: GameState): NpcConfig[];
export function getLocationNpcs(storyOrState: StoryPackage | GameState, maybeState?: GameState): NpcConfig[] {
  const story = maybeState ? (storyOrState as StoryPackage) : defaultStory;
  const state = maybeState ?? (storyOrState as GameState);
  const { npcMap } = createStoryMaps(story);
  return getCurrentLocation(story, state).npcIds.map((id) => npcMap[id]).filter(Boolean);
}

export function getAvailableLocations(story: StoryPackage, state: GameState): LocationConfig[] {
  return story.locations.filter((location) => state.locations[location.id]?.isUnlocked);
}

export function getRecentMessages(state: GameState, npcId?: string): DialogueMessage[] {
  const relevant = npcId
    ? state.dialogueHistory.filter((message) => message.npcId === npcId || message.speaker !== "npc")
    : state.dialogueHistory;
  return relevant.slice(-12);
}

export function getQuestStageText(story: StoryPackage, state: GameState): string;
export function getQuestStageText(state: GameState): string;
export function getQuestStageText(storyOrState: StoryPackage | GameState, maybeState?: GameState): string {
  const story = maybeState ? (storyOrState as StoryPackage) : defaultStory;
  const state = maybeState ?? (storyOrState as GameState);
  const { questMap } = createStoryMaps(story);
  const questId = state.activeQuestId || story.quests[0]?.id;
  const runtime = questId ? state.quests[questId] : undefined;
  const quest = questId ? questMap[questId] : undefined;
  if (!runtime || !quest) return "No active quest";
  return formatQuestStage(quest.stages[runtime.stage]) ?? "Quest completed";
}

export function formatQuestStage(stage: unknown): string | undefined {
  if (typeof stage === "string") return stage;
  if (!stage || typeof stage !== "object" || Array.isArray(stage)) return undefined;
  const record = stage as { title?: unknown; description?: unknown; goal?: unknown; hint?: unknown };
  const title = typeof record.title === "string" ? record.title : undefined;
  const description = typeof record.description === "string" ? record.description : undefined;
  const goal = typeof record.goal === "string" ? record.goal : undefined;
  const hint = typeof record.hint === "string" ? record.hint : undefined;
  return [title, description, goal ? `目标：${goal}` : undefined, hint ? `提示：${hint}` : undefined]
    .filter(Boolean)
    .join("\n");
}

export function getDiscoveredClues(story: StoryPackage, state: GameState) {
  return story.clues
    .filter((clue) => state.clues[clue.id]?.discovered)
    .map((clue) => ({
      ...clue,
      discoveredAt: state.clues[clue.id]?.discoveredAt,
    }));
}

export function summarizeGameState(story: StoryPackage, state: GameState): string {
  const currentLocation = getCurrentLocation(story, state).name;
  const questStage = getQuestStageText(story, state);
  const clues = getDiscoveredClues(story, state).map((item) => item.title).join(", ");
  const reputations = story.factions
    .map((faction) => `${faction.name}:${state.factions[faction.id]?.reputation ?? faction.defaultReputation}`)
    .join("; ");
  return [
    `Story: ${story.title}`,
    `Location: ${currentLocation}`,
    `Quest: ${questStage}`,
    `Clues: ${clues || "none"}`,
    `Reputation: ${reputations || "none"}`,
    `flags: ${JSON.stringify(state.flags)}`,
  ].join("; ");
}
