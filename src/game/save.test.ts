import { createInitialGameState } from "./state";
import { serializeSave } from "./save";
import { defaultStory } from "./content";

describe("save serialization", () => {
  it("serializes schema version 2 with story scoped state", () => {
    const state = createInitialGameState(defaultStory);
    const save = serializeSave(state);
    expect(save.schemaVersion).toBe(2);
    expect(save.gameState.storyId).toBe(defaultStory.id);
  });
});
