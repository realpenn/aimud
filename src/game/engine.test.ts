import { defaultStory } from "./content";
import { applyDialogueEffects, applyToolProposal, canVisitLocation } from "./engine";
import { createInitialGameState } from "./state";

describe("generic engine rules", () => {
  it("requires unlock state and access checks before visiting", () => {
    const state = createInitialGameState(defaultStory);
    expect(canVisitLocation(defaultStory, state, defaultStory.startLocationId)).toBe(true);
    expect(canVisitLocation(defaultStory, state, "eco_dome")).toBe(false);
  });

  it("clamps reputation changes and validates faction ids", () => {
    const state = createInitialGameState(defaultStory);
    const next = applyToolProposal(defaultStory, state, "kline", {
      tool: "change_reputation",
      factionId: "corporate_order",
      delta: 99,
      reason: "test",
    });
    expect(next.factions.corporate_order.reputation).toBe(10);
  });

  it("allows adjudicated tools even when npc generation permissions omit them", () => {
    const state = createInitialGameState(defaultStory);
    const next = applyToolProposal(defaultStory, state, "mira", {
      tool: "add_clue",
      clueId: "clue_corporate_coverup",
      reason: "judge approved",
    });
    expect(next.clues.clue_corporate_coverup.discovered).toBe(true);
  });

  it("prevents quest skipping", () => {
    const state = createInitialGameState(defaultStory);
    const next = applyToolProposal(defaultStory, state, "lian", {
      tool: "advance_quest",
      questId: "trace_signal",
      stage: 2,
      reason: "skip",
    });
    expect(next.quests.trace_signal.stage).toBe(0);
  });

  it("ignores duplicate clue discovery", () => {
    const state = createInitialGameState(defaultStory);
    state.clues.clue_ai_lockdown.discovered = true;
    const next = applyToolProposal(defaultStory, state, "lian", {
      tool: "add_clue",
      clueId: "clue_ai_lockdown",
      reason: "duplicate",
    });
    expect(next).toBe(state);
  });

  it("applies dialogue tools in dependency order", () => {
    const state = createInitialGameState(defaultStory);
    const result = applyDialogueEffects(defaultStory, state, "lian", [
      { tool: "unlock_location", locationId: "lower_market", reason: "opened" },
      { tool: "set_flag", key: "met_lian", value: true, reason: "met" },
    ]);

    expect(result.state.flags.met_lian).toBe(true);
    expect(result.state.locations.lower_market.isUnlocked).toBe(true);
    expect(canVisitLocation(defaultStory, result.state, "lower_market")).toBe(true);
  });

  it("blocks location unlock when latest NPC reply explicitly denies access", () => {
    const state = createInitialGameState(defaultStory);
    const next = applyToolProposal(
      defaultStory,
      state,
      "lian",
      { tool: "unlock_location", locationId: "lower_market", reason: "test" },
      { latestNpcMessage: "I cannot give you access." },
    );
    expect(next).toBe(state);
  });

});
