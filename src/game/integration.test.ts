import { defaultStory } from "./content";
import { appendDialogue, applyDialogueEffects, moveToLocation } from "./engine";
import { createInitialGameState } from "./state";

describe("generic game integration", () => {
  it("creates independent state for a story package", () => {
    const state = createInitialGameState(defaultStory);
    expect(state.storyId).toBe(defaultStory.id);
    expect(state.currentLocationId).toBe(defaultStory.startLocationId);
    expect(Object.keys(state.quests)).toEqual(defaultStory.quests.map((quest) => quest.id));
  });

  it("moves after a location is unlocked", () => {
    const state = createInitialGameState(defaultStory);
    const unlocked = applyDialogueEffects(defaultStory, state, "lian", [
      { tool: "unlock_location", locationId: "lower_market", reason: "opened" },
    ]).state;
    const moved = moveToLocation(defaultStory, unlocked, "lower_market");
    expect(moved.currentLocationId).toBe("lower_market");
  });

  it("keeps dialogue history bounded", () => {
    let state = createInitialGameState(defaultStory);
    for (let index = 0; index < 200; index += 1) {
      state = appendDialogue(state, { speaker: "system", text: `Message ${index}` });
    }
    expect(state.dialogueHistory.length).toBe(160);
    expect(state.dialogueHistory[0].text).toContain("Message 40");
  });
});
