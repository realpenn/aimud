import { Router } from "express";
import { buildNpcPrompt } from "../src/ai/npcPrompt";
import { parseDialogueResponse } from "../src/ai/toolParser";
import type { DialogueRequest, DialogueResponse, GameState, ProposedToolCall, StoryPackage } from "../src/game/types";

type JsonRecord = Record<string, unknown>;

function extractJsonObject(raw: string): string | undefined {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced) return fenced;
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  return firstBrace >= 0 && lastBrace > firstBrace ? trimmed.slice(firstBrace, lastBrace + 1) : trimmed || undefined;
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasEquivalentTool(tools: ProposedToolCall[], candidate: ProposedToolCall): boolean {
  return tools.some((tool) => JSON.stringify(tool) === JSON.stringify(candidate));
}

function parseAdjudicatedTools(raw: string): ProposedToolCall[] {
  const json = extractJsonObject(raw);
  if (!json) return [];
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!isRecord(parsed)) return [];
    const candidate = parsed.proposedTools ?? parsed.approvedTools ?? parsed.finalTools ?? parsed.tools ?? [];
    return parseDialogueResponse(JSON.stringify({ npcMessage: "tool adjudication", emotion: "neutral", proposedTools: candidate })).response.proposedTools;
  } catch {
    return [];
  }
}

function latestReplyDeniesAccess(text: string): boolean {
  return /不(给|会|能|准|允许)|拒绝|没有授权|无权|进不去|不能进入|不可通行/.test(text.replace(/\s+/g, ""));
}

export function filterTools(story: StoryPackage, state: GameState, request: DialogueRequest, response: DialogueResponse): ProposedToolCall[] {
  const locationIds = new Set(story.locations.map((item) => item.id));
  const factionIds = new Set(story.factions.map((item) => item.id));
  const questIds = new Set(story.quests.map((item) => item.id));
  const clueIds = new Set(story.clues.map((item) => item.id));
  const denied = latestReplyDeniesAccess(response.npcMessage);
  const next: ProposedToolCall[] = [];

  for (const tool of response.proposedTools) {
    if (hasEquivalentTool(next, tool)) continue;
    if (tool.tool === "add_clue" && (!clueIds.has(tool.clueId) || state.clues[tool.clueId]?.discovered)) continue;
    if (tool.tool === "change_reputation" && !factionIds.has(tool.factionId)) continue;
    if (tool.tool === "unlock_location" && (denied || !locationIds.has(tool.locationId) || state.locations[tool.locationId]?.isUnlocked)) continue;
    if (tool.tool === "advance_quest") {
      const quest = state.quests[tool.questId];
      if (!questIds.has(tool.questId) || !quest || tool.stage !== quest.stage + 1) continue;
    }
    if (tool.tool === "set_flag" && !tool.key.trim()) continue;
    next.push(tool.tool === "change_reputation" ? { ...tool, delta: Math.max(-10, Math.min(10, tool.delta)) } : tool);
  }

  return next;
}

async function adjudicateDialogueTools(params: {
  apiKey: string;
  dialogueRequest: DialogueRequest;
  state: GameState;
  response: DialogueResponse;
}): Promise<ProposedToolCall[]> {
  const prompt = [
    `你是《${params.dialogueRequest.story.title}》的通用工具裁判。`,
    "只输出 JSON：{\"proposedTools\":[...]}。",
    "你是全局裁判，不是 NPC 本人。你可以根据 NPC 最新回复补齐 add_clue/change_reputation/unlock_location/advance_quest/set_flag，即使原 NPC allowedToolIds 没有列出该工具。",
    "只能引用故事包存在的 ID。",
    "NPC 明确拒绝授权时不得 unlock_location，也不得设置通行 flag。",
    "普通建议、闲聊、玩家承诺不得 advance_quest；任务只能推进到当前 stage + 1。",
    "如果 NPC 明确邀请、约定、指示或同意玩家前往某个已存在地点，例如“放学后天台见”，应输出 unlock_location 到该地点；若路径中有未解锁的中间地点，也应一并输出 unlock_location。",
    params.dialogueRequest.story.rules.judgePrompt,
    params.dialogueRequest.story.rules.freeProgression,
    `story ids: ${JSON.stringify({
      locations: params.dialogueRequest.story.locations.map((item) => item.id),
      npcs: params.dialogueRequest.story.npcs.map((item) => item.id),
      factions: params.dialogueRequest.story.factions.map((item) => item.id),
      quests: params.dialogueRequest.story.quests.map((item) => item.id),
      clues: params.dialogueRequest.story.clues.map((item) => item.id),
      endings: params.dialogueRequest.story.endings.map((item) => item.id),
    })}`,
    `current state: ${JSON.stringify({
      location: params.state.currentLocationId,
      activeQuestId: params.state.activeQuestId,
      quests: params.state.quests,
      clues: params.state.clues,
      flags: params.state.flags,
      factions: params.state.factions,
    })}`,
    `npc: ${params.dialogueRequest.npc.id}, allowedTools: ${params.dialogueRequest.npc.allowedToolIds.join(",")}`,
    `player: ${params.dialogueRequest.playerMessage}`,
    `npc reply: ${params.response.npcMessage}`,
    `raw proposedTools: ${JSON.stringify(params.response.proposedTools)}`,
  ].join("\n");

  const completion = await fetch(`${process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com"}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${params.apiKey}` },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
      stream: false,
      messages: [
        { role: "system", content: "你只做工具裁判，只输出 JSON。" },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!completion.ok) return params.response.proposedTools;
  const payload = (await completion.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = payload.choices?.[0]?.message?.content?.trim();
  return raw ? parseAdjudicatedTools(raw) : params.response.proposedTools;
}

function parseSuggestionRaw(raw: string): string[] {
  const json = extractJsonObject(raw) ?? raw;
  try {
    const parsed = JSON.parse(json) as unknown;
    const values = Array.isArray(parsed)
      ? parsed
      : isRecord(parsed) && Array.isArray(parsed.suggestions)
        ? parsed.suggestions
        : [];
    return values.filter((item): item is string => typeof item === "string").slice(0, 3);
  } catch {
    return raw.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim()).filter(Boolean).slice(0, 3);
  }
}

function ensureSuggestionCount(suggestions: string[]): string[] {
  const fallback = ["你最担心的是什么？", "我下一步该去哪里？", "谁还知道这件事？"];
  const next = [...suggestions];
  for (const item of fallback) if (next.length < 3 && !next.includes(item)) next.push(item);
  return next.slice(0, 3);
}

export function createAiRoutes() {
  const router = Router();

  router.get("/health", (_request, response) => {
    response.json({
      ok: true,
      model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
      timestamp: new Date().toISOString(),
    });
  });

  router.post("/dialogue", async (request, response) => {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      response.status(500).json({ error: "DEEPSEEK_API_KEY is not configured" });
      return;
    }

    const body = request.body as { request?: DialogueRequest; state?: GameState; story?: StoryPackage };
    if (!body.request || !body.state) {
      response.status(400).json({ error: "Missing request or state in payload" });
      return;
    }

    try {
      const dialogueRequest = { ...body.request, story: body.request.story ?? body.story };
      if (!dialogueRequest.story) {
        response.status(400).json({ error: "Missing story in payload" });
        return;
      }
      const completion = await fetch(`${process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com"}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
          stream: false,
          messages: [
            { role: "system", content: "你是文字 MUD 的 NPC 对话引擎。只输出 DialogueResponse JSON。" },
            { role: "user", content: buildNpcPrompt(dialogueRequest) },
          ],
        }),
      });
      if (!completion.ok) {
        response.status(completion.status).json({ error: `DeepSeek returned ${completion.status}`, detail: (await completion.text()).slice(0, 200) });
        return;
      }
      const payload = (await completion.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const raw = payload.choices?.[0]?.message?.content?.trim();
      if (!raw) {
        response.status(502).json({ error: "DeepSeek returned an empty response" });
        return;
      }
      const dialogueResult = parseDialogueResponse(raw);
      const adjudicatedTools = await adjudicateDialogueTools({ apiKey, dialogueRequest, state: body.state, response: dialogueResult.response });
      dialogueResult.response = {
        ...dialogueResult.response,
        proposedTools: filterTools(dialogueRequest.story, body.state, dialogueRequest, {
          ...dialogueResult.response,
          proposedTools: adjudicatedTools,
        }),
      };
      response.json(dialogueResult);
    } catch (error) {
      response.status(500).json({ error: error instanceof Error ? error.message : "Unknown error in AI dialogue" });
    }
  });

  router.post("/player-suggestions", async (request, response) => {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      response.status(500).json({ error: "DEEPSEEK_API_KEY is not configured" });
      return;
    }
    const body = request.body as { request?: { npc?: { name?: string; role?: string }; currentLocation?: { name?: string }; gameStateSummary?: string; recentMessages?: Array<{ speaker?: string; text?: string }>; npcMessage?: string } };
    if (!body.request?.npcMessage) {
      response.status(400).json({ error: "Missing request or npcMessage in payload" });
      return;
    }
    const req = body.request;
    const completion = await fetch(`${process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com"}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
        stream: false,
        messages: [
          { role: "system", content: "根据 NPC 最新发言生成 3 条玩家可能回复。只输出 JSON：{\"suggestions\":[...]}" },
          { role: "user", content: JSON.stringify(req) },
        ],
      }),
    });
    if (!completion.ok) {
      response.status(completion.status).json({ error: `DeepSeek returned ${completion.status}` });
      return;
    }
    const payload = (await completion.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = payload.choices?.[0]?.message?.content?.trim() ?? "";
    response.json({ raw, suggestions: ensureSuggestionCount(parseSuggestionRaw(raw)) });
  });

  return router;
}
