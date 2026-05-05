import { createInitialGameState } from "./state";
import type { GameState, SaveFile, StoryPackage } from "./types";

const API_BASE = "";

export function serializeSave(gameState: GameState): SaveFile {
  return {
    schemaVersion: 2,
    savedAt: new Date().toISOString(),
    gameState,
  };
}

export async function saveGame(gameState: GameState): Promise<void> {
  await fetch(`${API_BASE}/api/stories/${encodeURIComponent(gameState.storyId)}/save`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gameState }),
  });
}

export async function loadGame(story: StoryPackage): Promise<GameState> {
  const response = await fetch(`${API_BASE}/api/stories/${encodeURIComponent(story.id)}/save`);
  if (!response.ok) return createInitialGameState(story);
  const parsed = (await response.json()) as Partial<SaveFile>;
  if (parsed.schemaVersion !== 2 || !parsed.gameState) return createInitialGameState(story);
  return parsed.gameState;
}

export async function clearSave(storyId: string): Promise<void> {
  await fetch(`${API_BASE}/api/stories/${encodeURIComponent(storyId)}/save`, { method: "DELETE" });
}
