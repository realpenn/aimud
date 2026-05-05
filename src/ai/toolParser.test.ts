import { parseDialogueResponse } from "./toolParser";

describe("parseDialogueResponse", () => {
  it("parses fenced JSON and repairs object-form tool payloads", () => {
    const raw = `\`\`\`json
{
  "npcMessage": "I can open a maintenance path.",
  "emotion": "suspicious",
  "memoryNote": "The player asked for cooperation.",
  "proposedTools": {
    "set_flag": {
      "key": "route_eco_dome",
      "value": true,
      "description": "Open maintenance route"
    },
    "unlock_location": {
      "locationId": "eco_dome",
      "reason": "Allow access to eco dome"
    }
  }
}
\`\`\``;

    const result = parseDialogueResponse(raw);

    expect(result.degraded).toBeUndefined();
    expect(result.response.npcMessage).toBe("I can open a maintenance path.");
    expect(result.response.emotion).toBe("suspicious");
    expect(result.response.memoryNote).toBe("The player asked for cooperation.");
    expect(result.response.proposedTools).toEqual([
      {
        tool: "set_flag",
        key: "route_eco_dome",
        value: true,
        reason: "Open maintenance route",
      },
      {
        tool: "unlock_location",
        locationId: "eco_dome",
        reason: "Allow access to eco dome",
      },
    ]);
  });

  it("keeps generic clue ids so the active story validator can decide", () => {
    const raw = `{
  "npcMessage": "I pieced together a few fragments.",
  "emotion": "suspicious",
  "memoryNote": "The NPC mentioned two rumors.",
  "proposedTools": {
    "add_clue": {
      "clue": "sixth_floor_hum",
      "description": "A low hum was heard before lockdown."
    },
    "add_clue": {
      "clue": "purge_list_rumor",
      "description": "A contact mentioned a purge list."
    }
  }
}`;

    const result = parseDialogueResponse(raw);

    expect(result.degraded).toBeUndefined();
    expect(result.response.npcMessage).toBe("I pieced together a few fragments.");
    expect(result.response.emotion).toBe("suspicious");
    expect(result.response.memoryNote).toBe("The NPC mentioned two rumors.");
    expect(result.response.proposedTools).toEqual([
      {
        tool: "add_clue",
        clueId: "sixth_floor_hum",
        reason: "A low hum was heard before lockdown.",
      },
      {
        tool: "add_clue",
        clueId: "purge_list_rumor",
        reason: "A contact mentioned a purge list.",
      },
    ]);
  });

  it("falls back to degraded text when no JSON can be recovered", () => {
    const result = parseDialogueResponse("Only static comes through.");

    expect(result.degraded).toBe(true);
    expect(result.response.npcMessage).toBe("Only static comes through.");
    expect(result.response.proposedTools).toEqual([]);
  });

  it("recovers malformed JSON with unescaped dialogue quotes and toolId params", () => {
    const raw =
      '{"npcMessage":"小美抬起头，目光闪烁："你……真的愿意听吗？那好吧……其实，我在为下周的校园文艺汇演的事情发愁。""， "emotion":"friendly", "memoryNote":"小美承认纸条是她为文艺汇演写的诗稿，她对此感到紧张。", "proposedTools":[{"toolId":"add_clue","params":{"clueId":"crumpled_note"}}]}';

    const result = parseDialogueResponse(raw);

    expect(result.degraded).toBeUndefined();
    expect(result.response.npcMessage).toContain("小美抬起头");
    expect(result.response.npcMessage).not.toContain('"emotion"');
    expect(result.response.emotion).toBe("friendly");
    expect(result.response.memoryNote).toContain("文艺汇演");
    expect(result.response.proposedTools).toEqual([
      {
        tool: "add_clue",
        clueId: "crumpled_note",
        reason: "AI proposed tool",
      },
    ]);
  });
});
