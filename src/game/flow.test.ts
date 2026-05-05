import { defaultStory } from "./content";
import { applyDialogueEffects } from "./engine";
import { getQuestStageText, summarizeGameState } from "./selectors";
import { createInitialGameState } from "./state";

describe("story package flow", () => {
  it("summarizes and advances the active quest for the selected story", () => {
    const state = createInitialGameState(defaultStory);
    expect(summarizeGameState(defaultStory, state)).toContain(defaultStory.title);
    const next = applyDialogueEffects(defaultStory, state, "lian", [
      { tool: "advance_quest", questId: "trace_signal", stage: 1, reason: "start" },
    ]).state;
    expect(getQuestStageText(defaultStory, next)).toBe(defaultStory.quests[0].stages[1]);
  });
});
