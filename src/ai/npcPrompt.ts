import { createStoryMaps } from "../game/content";
import type { DialogueRequest } from "../game/types";

export function buildNpcPrompt(request: DialogueRequest): string {
  const npc = request.npc;
  const { factionMap } = createStoryMaps(request.story);
  const trustTier = calculateTrustTier(request.npcRuntimeState.trust, npc.trustThresholds);
  const allowedToolsDesc = buildToolsGuide(request);

  return [
    `【故事】${request.story.title}`,
    request.story.worldIntro,
    "",
    "【当前 NPC】",
    `名字：${npc.name}`,
    `身份：${npc.role}`,
    `阵营：${factionMap[npc.factionId]?.name ?? npc.factionId}`,
    `当前位置：${request.currentLocation.name}`,
    `与玩家关系：${trustTier}`,
    "",
    "【性格与目标】",
    `性格：${npc.personality}`,
    `公开目标：${npc.publicGoal}`,
    `隐藏目标：${npc.hiddenGoal}`,
    `恐惧：${npc.fear}`,
    `秘密：${npc.secret}`,
    "",
    "【世界状态】",
    request.gameStateSummary,
    "",
    "【剧情规则】",
    request.story.rules.judgePrompt,
    request.story.rules.freeProgression,
    "",
    "【可存在的 NPC】",
    request.story.npcs
      .map((n) => `- ${n.id}: ${n.name}，${n.role}，${factionMap[n.factionId]?.name ?? n.factionId}`)
      .join("\n"),
    "",
    "【近期对话】",
    request.recentMessages.length === 0
      ? "（首次相遇）"
      : request.recentMessages
          .slice(-8)
          .map((msg) => `${msg.speaker === "player" ? "玩家" : msg.speaker === "npc" ? npc.name : "系统"}：${msg.text}`)
          .join("\n"),
    "",
    "【玩家输入】",
    request.playerMessage,
    "",
    "【允许的工具与 ID】",
    allowedToolsDesc,
    "",
    "【输出要求】",
    "只输出合法 JSON，不要 Markdown，不要解释。",
    "格式必须为 {\"npcMessage\":\"...\",\"emotion\":\"neutral|suspicious|friendly|angry|afraid|resolved\",\"memoryNote\":\"...\",\"proposedTools\":[]}",
    "proposedTools 只能使用当前 NPC allowedToolIds 中的工具，只能引用本故事包中存在的 ID。",
    "advance_quest 只能推进到当前阶段 + 1。普通建议、玩家承诺或含糊情报不得推进任务。",
    "如果 NPC 明确拒绝授权，不得提出 unlock_location 或设置通行 flag。",
  ].join("\n");
}

function calculateTrustTier(
  trust: number,
  thresholds: { cautious: number; friendly: number; allied: number },
): string {
  if (trust >= thresholds.allied) return "盟友";
  if (trust >= thresholds.friendly) return "友好";
  if (trust > thresholds.cautious) return "中立";
  return "警惕";
}

function buildToolsGuide(request: DialogueRequest): string {
  const guides: Record<string, string> = {
    add_clue: `add_clue: 揭示线索。clueId 可用值：${request.story.clues.map((c) => `${c.id}(${c.title})`).join("、") || "无"}`,
    change_reputation: `change_reputation: 改变阵营声望，delta 范围 -10 到 10。factionId 可用值：${request.story.factions.map((f) => f.id).join("、") || "无"}`,
    unlock_location: `unlock_location: 解锁地点。locationId 可用值：${request.story.locations.map((l) => `${l.id}(${l.name})`).join("、") || "无"}`,
    advance_quest: `advance_quest: 推进任务。questId 可用值：${request.story.quests.map((q) => q.id).join("、") || "无"}`,
    set_flag: "set_flag: 设置全局状态 flag。key 必须清晰表达已发生事实，不要为了让其他工具通过而捏造 flag。",
  };
  return request.npc.allowedToolIds.map((tool) => `- ${guides[tool] ?? tool}`).join("\n");
}
