import { applyToolProposal } from "../src/game/engine";
import type { GameState, ProposedToolCall, StoryPackage } from "../src/game/types";

export function executeTool(
  story: StoryPackage,
  state: GameState,
  npcId: string,
  proposal: ProposedToolCall,
  options?: { validateOnly?: boolean; logReason?: (msg: string) => void },
): GameState {
  const log = options?.logReason || (() => {});
  const npc = story.npcs.find((item) => item.id === npcId);
  if (!npc) {
    log(`NPC not found: ${npcId}`);
    return state;
  }
  if (options?.validateOnly) return state;
  return applyToolProposal(story, state, npcId, proposal);
}

export function executeBatch(
  story: StoryPackage,
  state: GameState,
  proposals: Array<{ npcId: string; tool: ProposedToolCall }>,
): GameState {
  let result = state;
  for (const { npcId, tool } of proposals) result = executeTool(story, result, npcId, tool);
  return result;
}
