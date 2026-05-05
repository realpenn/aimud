import { defaultStory } from "../src/game/content";
import { createInitialGameState } from "../src/game/state";
import { filterTools } from "./aiRoutes";
import { createStoryRoutes } from "./storyRoutes";

describe("server route factories", () => {
  it("creates story routes", () => {
    expect(createStoryRoutes()).toBeTruthy();
  });

  it("keeps global judge unlocks even when npc allowed tools omit unlock_location", () => {
    const state = createInitialGameState(defaultStory);
    const npc = { ...defaultStory.npcs[0], allowedToolIds: ["add_clue" as const] };
    const tools = filterTools(
      defaultStory,
      state,
      {
        story: defaultStory,
        gameStateSummary: "",
        currentLocation: defaultStory.locations[0],
        npc,
        npcRuntimeState: state.npcs[npc.id],
        recentMessages: [],
        playerMessage: "我去天台等你。",
      },
      {
        npcMessage: "放学后我们在下层集市见。",
        emotion: "friendly",
        proposedTools: [{ tool: "unlock_location", locationId: "lower_market", reason: "NPC invited player there" }],
      },
    );

    expect(tools).toEqual([{ tool: "unlock_location", locationId: "lower_market", reason: "NPC invited player there" }]);
  });
});
