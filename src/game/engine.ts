import { createStoryMaps, defaultStory } from "./content";
import { getFactionText, getFlagText } from "./displayText";
import type { DialogueMessage, GameState, ProposedToolCall, StoryPackage } from "./types";

export function canVisitLocation(story: StoryPackage, state: GameState, locationId: string): boolean;
export function canVisitLocation(state: GameState, locationId: string): boolean;
export function canVisitLocation(
  storyOrState: StoryPackage | GameState,
  stateOrLocationId: GameState | string,
  maybeLocationId?: string,
): boolean {
  const story = maybeLocationId ? (storyOrState as StoryPackage) : defaultStory;
  const state = maybeLocationId ? (stateOrLocationId as GameState) : (storyOrState as GameState);
  const locationId = maybeLocationId ?? (stateOrLocationId as string);
  const location = createStoryMaps(story).locationMap[locationId];
  if (!location) return false;
  if (!state.locations[locationId]?.isUnlocked) return false;
  if ((location.requiredAccessLevel ?? 0) > state.player.accessLevel) return false;
  if (location.requiredFlags?.some((flag) => !state.flags[flag])) return false;
  return true;
}

export function moveToLocation(story: StoryPackage, state: GameState, locationId: string): GameState;
export function moveToLocation(state: GameState, locationId: string): GameState;
export function moveToLocation(
  storyOrState: StoryPackage | GameState,
  stateOrLocationId: GameState | string,
  maybeLocationId?: string,
): GameState {
  const story = maybeLocationId ? (storyOrState as StoryPackage) : defaultStory;
  const state = maybeLocationId ? (stateOrLocationId as GameState) : (storyOrState as GameState);
  const locationId = maybeLocationId ?? (stateOrLocationId as string);
  if (!canVisitLocation(story, state, locationId)) return state;
  return {
    ...state,
    currentLocationId: locationId,
    locations: {
      ...state.locations,
      [locationId]: {
        ...state.locations[locationId],
        isVisited: true,
      },
    },
  };
}

export function appendDialogue(state: GameState, message: Omit<DialogueMessage, "id" | "timestamp">): GameState {
  return {
    ...state,
    dialogueHistory: [
      ...state.dialogueHistory,
      { ...message, id: crypto.randomUUID(), timestamp: new Date().toISOString() },
    ].slice(-160),
  };
}

function clampReputation(value: number): number {
  return Math.max(-100, Math.min(100, value));
}

function latestReplyDeniesAccess(text: string): boolean {
  const normalized = text.replace(/\s+/g, "").toLowerCase();
  return /refuse|deny|denies|notauthorized|noaccess|cannot.*access|cannotenter|blocked|locked|拒绝|没有授权|无权|不能/.test(normalized);
}

function canAdvanceQuest(state: GameState, questId: string, nextStage: number): boolean {
  const runtime = state.quests[questId];
  return Boolean(runtime) && nextStage === runtime.stage + 1;
}

export function applyToolProposal(story: StoryPackage, state: GameState, npcId: string, proposal: ProposedToolCall, options?: { latestNpcMessage?: string }): GameState;
export function applyToolProposal(state: GameState, npcId: string, proposal: ProposedToolCall, options?: { latestNpcMessage?: string }): GameState;
export function applyToolProposal(
  storyOrState: StoryPackage | GameState,
  stateOrNpcId: GameState | string,
  npcIdOrProposal: string | ProposedToolCall,
  proposalOrOptions?: ProposedToolCall | { latestNpcMessage?: string },
  maybeOptions?: { latestNpcMessage?: string },
): GameState {
  const story = typeof stateOrNpcId === "string" ? defaultStory : (storyOrState as StoryPackage);
  const state = typeof stateOrNpcId === "string" ? (storyOrState as GameState) : (stateOrNpcId as GameState);
  const npcId = typeof stateOrNpcId === "string" ? stateOrNpcId : (npcIdOrProposal as string);
  const proposal = typeof stateOrNpcId === "string" ? (npcIdOrProposal as ProposedToolCall) : (proposalOrOptions as ProposedToolCall);
  const options = typeof stateOrNpcId === "string" ? (proposalOrOptions as { latestNpcMessage?: string } | undefined) : maybeOptions;
  const { clueMap, factionMap, locationMap, npcMap, questMap } = createStoryMaps(story);
  const npc = npcMap[npcId];
  if (!npc) return state;

  switch (proposal.tool) {
    case "add_clue":
      if (!clueMap[proposal.clueId] || state.clues[proposal.clueId]?.discovered) return state;
      return {
        ...state,
        clues: {
          ...state.clues,
          [proposal.clueId]: { discovered: true, discoveredAt: new Date().toISOString() },
        },
      };
    case "change_reputation": {
      if (!factionMap[proposal.factionId]) return state;
      const faction = state.factions[proposal.factionId];
      if (!faction) return state;
      const delta = Math.max(-10, Math.min(10, proposal.delta));
      return {
        ...state,
        factions: {
          ...state.factions,
          [proposal.factionId]: { reputation: clampReputation(faction.reputation + delta) },
        },
      };
    }
    case "unlock_location": {
      const location = locationMap[proposal.locationId];
      if (!location || state.locations[proposal.locationId]?.isUnlocked) return state;
      if (options?.latestNpcMessage && latestReplyDeniesAccess(options.latestNpcMessage)) return state;
      const requiredFlags = location.requiredFlags ?? [];
      const requiredAccess = location.requiredAccessLevel ?? 0;
      return {
        ...state,
        locations: {
          ...state.locations,
          [proposal.locationId]: { ...state.locations[proposal.locationId], isUnlocked: true },
        },
        flags: requiredFlags.length
          ? { ...state.flags, ...Object.fromEntries(requiredFlags.map((flag) => [flag, true])) }
          : state.flags,
        player: requiredAccess > state.player.accessLevel ? { ...state.player, accessLevel: requiredAccess } : state.player,
      };
    }
    case "advance_quest": {
      const quest = questMap[proposal.questId];
      if (!quest || !canAdvanceQuest(state, proposal.questId, proposal.stage)) return state;
      return {
        ...state,
        activeQuestId: proposal.questId,
        quests: {
          ...state.quests,
          [proposal.questId]: {
            stage: proposal.stage,
            completed: proposal.stage >= quest.stages.length - 1,
          },
        },
      };
    }
    case "set_flag":
      return { ...state, flags: { ...state.flags, [proposal.key]: proposal.value } };
    default:
      return state;
  }
}

export function applyDialogueEffects(story: StoryPackage, state: GameState, npcId: string, tools: ProposedToolCall[], memoryNote?: string, mood?: string, latestNpcMessage?: string): { state: GameState; systemMessages: string[] };
export function applyDialogueEffects(state: GameState, npcId: string, tools: ProposedToolCall[], memoryNote?: string, mood?: string, latestNpcMessage?: string): { state: GameState; systemMessages: string[] };
export function applyDialogueEffects(
  storyOrState: StoryPackage | GameState,
  stateOrNpcId: GameState | string,
  npcIdOrTools: string | ProposedToolCall[],
  toolsOrMemory?: ProposedToolCall[] | string,
  memoryOrMood?: string,
  moodOrLatest?: string,
  maybeLatest?: string,
): { state: GameState; systemMessages: string[] } {
  const story = typeof stateOrNpcId === "string" ? defaultStory : (storyOrState as StoryPackage);
  const state = typeof stateOrNpcId === "string" ? (storyOrState as GameState) : (stateOrNpcId as GameState);
  const npcId = typeof stateOrNpcId === "string" ? stateOrNpcId : (npcIdOrTools as string);
  const tools = typeof stateOrNpcId === "string" ? (npcIdOrTools as ProposedToolCall[]) : (toolsOrMemory as ProposedToolCall[]);
  const memoryNote = typeof stateOrNpcId === "string" ? (toolsOrMemory as string | undefined) : memoryOrMood;
  const mood = typeof stateOrNpcId === "string" ? memoryOrMood : moodOrLatest;
  const latestNpcMessage = typeof stateOrNpcId === "string" ? moodOrLatest : maybeLatest;
  let next = state;
  const systemMessages: string[] = [];

  for (const tool of [...tools].sort((a, b) => toolExecutionOrder(a) - toolExecutionOrder(b))) {
    const previous = next;
    next = applyToolProposal(story, next, npcId, tool, { latestNpcMessage });
    if (next !== previous) systemMessages.push(describeToolEffect(story, tool));
  }

  const npcState = next.npcs[npcId];
  if (!npcState) return { state: next, systemMessages };
  next = {
    ...next,
    npcs: {
      ...next.npcs,
      [npcId]: {
        ...npcState,
        mood: mood ?? npcState.mood,
        hasMetPlayer: true,
        memoryNotes: memoryNote ? [...npcState.memoryNotes, memoryNote].slice(-10) : npcState.memoryNotes,
      },
    },
  };
  return { state: next, systemMessages };
}

function toolExecutionOrder(tool: ProposedToolCall): number {
  switch (tool.tool) {
    case "set_flag":
      return 0;
    case "add_clue":
      return 1;
    case "unlock_location":
      return 2;
    case "advance_quest":
      return 3;
    case "change_reputation":
      return 4;
    default:
      return 99;
  }
}

export function determineEnding(story: StoryPackage, state: GameState, playerMessage: string): string {
  const text = playerMessage.toLowerCase();
  const directMatch = story.endings.find((ending) => text.includes(ending.name.toLowerCase()) || text.includes(ending.id.toLowerCase()));
  if (directMatch) return directMatch.id;
  const clueCount = Object.values(state.clues).filter((clue) => clue.discovered).length;
  if (clueCount >= Math.max(1, Math.floor(story.clues.length * 0.7))) return story.endings[story.endings.length - 1]?.id ?? "";
  return story.endings[0]?.id ?? "";
}

export function describeToolEffect(story: StoryPackage, tool: ProposedToolCall): string {
  const { clueMap, locationMap } = createStoryMaps(story);
  switch (tool.tool) {
    case "add_clue":
      return `Clue acquired: ${clueMap[tool.clueId]?.title ?? tool.clueId}`;
    case "change_reputation":
      return `Reputation changed: ${getFactionText(tool.factionId)} ${tool.delta >= 0 ? "+" : ""}${Math.max(-10, Math.min(10, tool.delta))}`;
    case "unlock_location":
      return `Location unlocked: ${locationMap[tool.locationId]?.name ?? tool.locationId}`;
    case "advance_quest":
      return `Quest advanced to stage ${tool.stage + 1}`;
    case "set_flag":
      return `World state updated: ${getFlagText(tool.key)}`;
    default:
      return "World state updated";
  }
}
