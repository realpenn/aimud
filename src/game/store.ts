import { create } from "zustand";
import { llmProvider } from "../ai/llmProvider";
import { createStoryMaps, defaultStory } from "./content";
import { applyDialogueEffects, appendDialogue, determineEnding, moveToLocation } from "./engine";
import { getCurrentLocation, getRecentMessages, summarizeGameState } from "./selectors";
import { clearSave, loadGame, saveGame } from "./save";
import { createInitialGameState } from "./state";
import {
  deleteStory,
  duplicateStory,
  fallbackStorySummary,
  fetchStories,
  fetchStory,
  generateStory,
  patchStory,
} from "./storyApi";
import type { DialogueMessage, GameState, StoryPackage, StorySummary } from "./types";

type AppState = {
  story: StoryPackage;
  stories: StorySummary[];
  gameState: GameState;
  selectedNpcId?: string;
  loading: boolean;
  suggestionLoading: boolean;
  storyLoading: boolean;
  generatingStory: boolean;
  playerSuggestions: string[];
  bootMode: "menu" | "play";
  mobileTab: "dialogue" | "map" | "quests" | "status";
  banner?: string;
  loadStoryLibrary: () => Promise<void>;
  startStory: (storyId: string, mode?: "continue" | "new") => Promise<void>;
  generateAndStartStory: (prompt: string) => Promise<void>;
  renameStory: (storyId: string, title: string) => Promise<void>;
  duplicateStory: (storyId: string) => Promise<void>;
  deleteStory: (storyId: string) => Promise<void>;
  backToLibrary: () => Promise<void>;
  startNewGame: () => Promise<void>;
  continueGame: () => Promise<void>;
  setSelectedNpcId: (npcId?: string) => Promise<void>;
  movePlayer: (locationId: string) => void;
  setMobileTab: (tab: AppState["mobileTab"]) => void;
  dismissBanner: () => void;
  sendMessage: (message: string) => Promise<void>;
  useSuggestedReply: (message: string) => Promise<void>;
};

const OPENING_TRIGGER = "__NPC_OPENING__";

function buildNpcOpeningPrompt(): string {
  return `${OPENING_TRIGGER} 玩家刚与你照面但还没有开口。请主动说 1-2 句中文，引导玩家下一步。proposedTools 必须为空数组。`;
}

function systemMessage(text: string, npcId?: string): Omit<DialogueMessage, "id" | "timestamp"> {
  return { speaker: "system", npcId, text };
}

async function generatePlayerSuggestions(
  story: StoryPackage,
  state: GameState,
  npcId: string,
  npcMessage: string,
): Promise<string[]> {
  const { npcMap } = createStoryMaps(story);
  const npc = npcMap[npcId];
  if (!npc || !npcMessage.trim()) return [];

  return llmProvider.suggestPlayerReplies(
    {
      npc,
      currentLocation: getCurrentLocation(story, state),
      gameStateSummary: summarizeGameState(story, state),
      recentMessages: getRecentMessages(state, npcId),
      npcMessage,
    },
    state,
  );
}

function selectStartNpc(story: StoryPackage, state: GameState): string | undefined {
  const location = getCurrentLocation(story, state);
  return location.npcIds[0] ?? story.startNpcId;
}

export const useGameStore = create<AppState>((set, get) => ({
  story: defaultStory,
  stories: [fallbackStorySummary()],
  gameState: createInitialGameState(defaultStory),
  selectedNpcId: undefined,
  loading: false,
  suggestionLoading: false,
  storyLoading: false,
  generatingStory: false,
  playerSuggestions: [],
  bootMode: "menu",
  mobileTab: "dialogue",
  banner: undefined,
  loadStoryLibrary: async () => {
    set({ storyLoading: true });
    try {
      set({ stories: await fetchStories(), storyLoading: false, banner: undefined });
    } catch {
      set({ stories: [fallbackStorySummary()], storyLoading: false, banner: "故事服务不可用，已显示内置剧情。" });
    }
  },
  startStory: async (storyId, mode = "continue") => {
    set({ storyLoading: true, playerSuggestions: [], suggestionLoading: false });
    try {
      const story = storyId === defaultStory.id ? await fetchStory(storyId).catch(() => defaultStory) : await fetchStory(storyId);
      const gameState = mode === "new" ? createInitialGameState(story) : await loadGame(story);
      if (mode === "new") await clearSave(story.id);
      set({
        story,
        gameState,
        bootMode: "play",
        selectedNpcId: selectStartNpc(story, gameState),
        storyLoading: false,
        banner: mode === "new" ? "新进度已开始。" : "进度已载入。",
      });
    } catch (error) {
      set({ storyLoading: false, banner: error instanceof Error ? error.message : "无法载入故事。" });
    }
  },
  generateAndStartStory: async (prompt) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    set({ generatingStory: true, banner: undefined });
    try {
      const story = await generateStory(trimmed);
      const gameState = createInitialGameState(story);
      await saveGame(gameState);
      set({
        story,
        gameState,
        bootMode: "play",
        selectedNpcId: selectStartNpc(story, gameState),
        generatingStory: false,
        stories: await fetchStories(),
        banner: "AI 剧情已生成并保存。",
      });
    } catch (error) {
      set({ generatingStory: false, banner: error instanceof Error ? error.message : "剧情生成失败。" });
    }
  },
  renameStory: async (storyId, title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    await patchStory(storyId, { title: trimmed });
    await get().loadStoryLibrary();
  },
  duplicateStory: async (storyId) => {
    await duplicateStory(storyId);
    await get().loadStoryLibrary();
  },
  deleteStory: async (storyId) => {
    try {
      await deleteStory(storyId);
      await get().loadStoryLibrary();
      if (get().story.id === storyId) set({ bootMode: "menu" });
    } catch (error) {
      set({ banner: error instanceof Error ? error.message : "删除失败。" });
    }
  },
  backToLibrary: async () => {
    set({ bootMode: "menu", selectedNpcId: undefined, playerSuggestions: [] });
    await get().loadStoryLibrary();
  },
  startNewGame: async () => {
    await get().startStory(get().story.id, "new");
  },
  continueGame: async () => {
    await get().startStory(get().story.id, "continue");
  },
  setSelectedNpcId: async (selectedNpcId) => {
    set({ selectedNpcId, playerSuggestions: [], suggestionLoading: false });
    if (!selectedNpcId) return;

    const snapshot = get();
    const { gameState, story } = snapshot;
    const npcState = gameState.npcs[selectedNpcId];
    const hasNpcSpoken = gameState.dialogueHistory.some(
      (message) => message.speaker === "npc" && message.npcId === selectedNpcId,
    );
    if (snapshot.loading || npcState?.hasMetPlayer || hasNpcSpoken) return;

    const npc = createStoryMaps(story).npcMap[selectedNpcId];
    if (!npc) return;

    set({ loading: true });
    try {
      const result = await llmProvider.completeDialogue(
        {
          story,
          gameStateSummary: summarizeGameState(story, gameState),
          currentLocation: getCurrentLocation(story, gameState),
          npc,
          npcRuntimeState: gameState.npcs[selectedNpcId],
          recentMessages: getRecentMessages(gameState, selectedNpcId),
          playerMessage: buildNpcOpeningPrompt(),
        },
        gameState,
      );

      const openingText = result.response.npcMessage.trim();
      if (!openingText) {
        set({ loading: false });
        return;
      }

      const withOpening = appendDialogue(gameState, {
        speaker: "npc",
        npcId: selectedNpcId,
        text: openingText,
        emotion: result.response.emotion,
      });

      const next: GameState = {
        ...withOpening,
        npcs: {
          ...withOpening.npcs,
          [selectedNpcId]: {
            ...withOpening.npcs[selectedNpcId],
            hasMetPlayer: true,
            mood: result.response.emotion,
          },
        },
      };

      await saveGame(next);
      set({
        gameState: next,
        loading: false,
        suggestionLoading: true,
        playerSuggestions: [],
        banner: result.degraded ? "当前处于本地降级对话模式。" : undefined,
      });

      const suggestions = await generatePlayerSuggestions(story, next, selectedNpcId, openingText);
      if (get().selectedNpcId !== selectedNpcId) return;
      set({ playerSuggestions: suggestions, suggestionLoading: false });
    } catch {
      set({ loading: false, suggestionLoading: false });
    }
  },
  setMobileTab: (mobileTab) => set({ mobileTab }),
  dismissBanner: () => set({ banner: undefined }),
  movePlayer: (locationId) => {
    const { story, gameState } = get();
    const next = moveToLocation(story, gameState, locationId);
    if (next === gameState) return;
    const nextWithLog = appendDialogue(next, systemMessage(`你移动到了 ${getCurrentLocation(story, next).name}。`));
    void saveGame(nextWithLog);
    set({
      gameState: nextWithLog,
      selectedNpcId: selectStartNpc(story, nextWithLog),
      playerSuggestions: [],
      suggestionLoading: false,
      banner: `已抵达 ${getCurrentLocation(story, nextWithLog).name}`,
    });
  },
  sendMessage: async (message) => {
    const trimmed = message.trim();
    if (!trimmed) return;

    const { story, gameState, selectedNpcId } = get();
    if (!selectedNpcId) {
      set({ banner: "先选择一名 NPC 再开始对话。" });
      return;
    }

    const npc = createStoryMaps(story).npcMap[selectedNpcId];
    if (!npc) return;

    const withPlayer = appendDialogue(gameState, {
      speaker: "player",
      npcId: selectedNpcId,
      text: trimmed,
    });
    set({ gameState: withPlayer, loading: true, playerSuggestions: [], suggestionLoading: false });

    try {
      const result = await llmProvider.completeDialogue(
        {
          story,
          gameStateSummary: summarizeGameState(story, withPlayer),
          currentLocation: getCurrentLocation(story, withPlayer),
          npc,
          npcRuntimeState: withPlayer.npcs[selectedNpcId],
          recentMessages: getRecentMessages(withPlayer, selectedNpcId),
          playerMessage: trimmed,
        },
        withPlayer,
      );

      let next = appendDialogue(withPlayer, {
        speaker: "npc",
        npcId: selectedNpcId,
        text: result.response.npcMessage,
        emotion: result.response.emotion,
      });

      const applied = applyDialogueEffects(
        story,
        next,
        selectedNpcId,
        result.response.proposedTools,
        result.response.memoryNote,
        result.response.emotion,
        result.response.npcMessage,
      );
      next = applied.state;
      for (const text of applied.systemMessages) next = appendDialogue(next, systemMessage(text, selectedNpcId));

      const activeQuest = story.quests.find((quest) => quest.id === next.activeQuestId);
      if (activeQuest && next.quests[activeQuest.id]?.completed && !next.endingUnlocked && story.endings.length) {
        const ending = determineEnding(story, next, trimmed);
        next = { ...next, endingUnlocked: ending };
        const endingConfig = story.endings.find((item) => item.id === ending);
        next = appendDialogue(next, systemMessage(`结局已解锁：${endingConfig?.name ?? ending}`, selectedNpcId));
      }

      await saveGame(next);
      set({
        gameState: next,
        loading: false,
        suggestionLoading: true,
        playerSuggestions: [],
        banner: result.degraded ? "当前使用本地降级对话。" : undefined,
      });

      const suggestions = await generatePlayerSuggestions(story, next, selectedNpcId, result.response.npcMessage);
      if (get().selectedNpcId !== selectedNpcId) return;
      set({ playerSuggestions: suggestions, suggestionLoading: false });
    } catch {
      const failed = appendDialogue(withPlayer, {
        speaker: "npc",
        npcId: selectedNpcId,
        text: "通讯短暂失真，对方没有给出有效回应。",
        emotion: "neutral",
      });
      set({
        gameState: failed,
        loading: false,
        suggestionLoading: false,
        playerSuggestions: [],
        banner: "NPC 暂时沉默，世界状态未发生变化。",
      });
    }
  },
  useSuggestedReply: async (message) => {
    const payload = message.trim();
    if (!payload || get().loading) return;
    await get().sendMessage(payload);
  },
}));

export function getEndingSummary(story: StoryPackage, endingId?: string): string | undefined {
  if (!endingId) return undefined;
  const ending = story.endings.find((item) => item.id === endingId);
  return ending ? `${ending.name}：${ending.description}` : endingId;
}
