import type { DialogueResult, DialogueResponse, Emotion, ProposedToolCall, ToolId } from "../game/types";

type JsonRecord = Record<string, unknown>;

const validEmotions = new Set<Emotion>(["neutral", "suspicious", "friendly", "angry", "afraid", "resolved"]);
const emotionAliases: Record<string, Emotion> = {
  neutral: "neutral",
  "中立": "neutral",
  "冷静": "neutral",
  suspicious: "suspicious",
  "警惕": "suspicious",
  "警觉": "suspicious",
  "警惕_专注": "suspicious",
  friendly: "friendly",
  "友好": "friendly",
  "温和": "friendly",
  angry: "angry",
  "愤怒": "angry",
  afraid: "afraid",
  "害怕": "afraid",
  "恐惧": "afraid",
  "焦虑": "afraid",
  resolved: "resolved",
  "坚定": "resolved",
  "决绝": "resolved",
  "专注": "resolved",
};
const validToolIds = new Set<ToolId>([
  "add_clue",
  "change_reputation",
  "unlock_location",
  "advance_quest",
  "set_flag",
]);
function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function extractJsonCandidate(raw: string): string | undefined {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced) return fenced;

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed || undefined;
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function normalizeEmotion(value: unknown): Emotion {
  if (typeof value !== "string") return "neutral";
  const trimmed = value.trim();
  if (!trimmed) return "neutral";

  const alias = emotionAliases[trimmed] ?? emotionAliases[trimmed.toLowerCase()];
  if (alias) return alias;

  return validEmotions.has(trimmed as Emotion) ? (trimmed as Emotion) : "neutral";
}

function readStringField(record: JsonRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return undefined;
}

function readNumberField(record: JsonRecord, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }
  return undefined;
}

function resolveClueId(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value;
}

function normalizeToolCall(candidate: unknown): ProposedToolCall | undefined {
  if (!isRecord(candidate)) return undefined;

  const params = isRecord(candidate.params) ? candidate.params : {};
  const merged = { ...params, ...candidate };
  const tool = readStringField(merged, "tool", "toolId", "name");
  if (!tool || !validToolIds.has(tool as ToolId)) return undefined;

  const reason = readStringField(merged, "reason", "description") ?? "AI proposed tool";

  switch (tool) {
    case "add_clue": {
      const clueId = resolveClueId(readStringField(merged, "clueId", "clue"));
      if (!clueId) return undefined;
      return { tool, clueId, reason };
    }
    case "change_reputation": {
      const factionId = readStringField(merged, "factionId", "faction");
      const delta = readNumberField(merged, "delta");
      if (!factionId || delta === undefined) return undefined;
      return { tool, factionId, delta, reason };
    }
    case "unlock_location": {
      const locationId = readStringField(merged, "locationId", "location");
      if (!locationId) return undefined;
      return { tool, locationId, reason };
    }
    case "advance_quest": {
      const questId = readStringField(merged, "questId", "quest");
      const stage = readNumberField(merged, "stage");
      if (!questId || stage === undefined) return undefined;
      return { tool, questId, stage, reason };
    }
    case "set_flag": {
      const key = readStringField(merged, "key");
      const value = merged.value;
      if (!key) return undefined;
      const valueType = typeof value;
      if (!["boolean", "number", "string"].includes(valueType)) return undefined;
      return { tool, key, value: value as boolean | number | string, reason };
    }
    default:
      return undefined;
  }
}

function extractLegacyToolCalls(raw: string): JsonRecord[] {
  const matches: JsonRecord[] = [];
  const pattern =
    /"(add_clue|change_reputation|unlock_location|advance_quest|set_flag)"\s*:\s*(\{(?:[^{}"]|"[^"\\]*(?:\\.[^"\\]*)*")*\})/g;

  for (const match of raw.matchAll(pattern)) {
    const tool = match[1];
    const payload = tryParseJson(match[2]);
    if (tool && isRecord(payload)) {
      matches.push({
        tool,
        ...payload,
      });
    }
  }

  return matches;
}

function normalizeProposedTools(value: unknown, raw: string): ProposedToolCall[] {
  let candidates: unknown[] = [];

  if (Array.isArray(value)) {
    candidates = value;
  } else if (isRecord(value)) {
    if (typeof value.tool === "string") {
      candidates = [value];
    } else {
      const legacyCandidates = extractLegacyToolCalls(raw);
      candidates =
        legacyCandidates.length > 0
          ? legacyCandidates
          : Object.entries(value).map(([tool, payload]) =>
              isRecord(payload)
                ? {
                    tool,
                    ...payload,
                  }
                : undefined,
            );
    }
  }

  const seen = new Set<string>();
  return candidates
    .map((candidate) => normalizeToolCall(candidate))
    .filter((proposal): proposal is ProposedToolCall => Boolean(proposal))
    .filter((proposal) => {
      const key = JSON.stringify(proposal);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeDialogueResponse(candidate: unknown, raw: string): DialogueResponse | undefined {
  if (!isRecord(candidate)) return undefined;

  const npcMessage = readStringField(candidate, "npcMessage");
  if (!npcMessage) return undefined;

  const proposedTools = normalizeProposedTools(candidate.proposedTools, raw);
  const memoryNote = readStringField(candidate, "memoryNote");

  return {
    npcMessage,
    emotion: normalizeEmotion(candidate.emotion),
    ...(memoryNote ? { memoryNote } : {}),
    proposedTools,
  };
}

function extractLooseString(raw: string, key: string): string | undefined {
  const nextKeyPattern = key === "npcMessage" ? "emotion" : key === "emotion" ? "memoryNote|proposedTools" : "proposedTools";
  const pattern = new RegExp(`"${key}"\\s*:\\s*"([\\s\\S]*?)"\\s*[,，]\\s*"(${nextKeyPattern})"`);
  const match = raw.match(pattern);
  const value = match?.[1]?.trim();
  if (!value) return undefined;
  return value.replace(/^"+|"+$/g, "").trim();
}

function extractLooseTools(raw: string): ProposedToolCall[] {
  const keyIndex = raw.indexOf('"proposedTools"');
  if (keyIndex < 0) return [];
  const start = raw.indexOf("[", keyIndex);
  if (start < 0) return [];

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < raw.length; index += 1) {
    const char = raw[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') inString = true;
    if (char === "[") depth += 1;
    if (char === "]") depth -= 1;
    if (depth === 0) {
      const parsed = tryParseJson(raw.slice(start, index + 1));
      return normalizeProposedTools(parsed, raw);
    }
  }
  return [];
}

function normalizeLooseDialogueResponse(raw: string): DialogueResponse | undefined {
  const npcMessage = extractLooseString(raw, "npcMessage");
  if (!npcMessage) return undefined;
  return {
    npcMessage,
    emotion: normalizeEmotion(extractLooseString(raw, "emotion")),
    ...(extractLooseString(raw, "memoryNote") ? { memoryNote: extractLooseString(raw, "memoryNote") } : {}),
    proposedTools: extractLooseTools(raw),
  };
}

export function parseDialogueResponse(raw: string): DialogueResult {
  const candidate = extractJsonCandidate(raw);
  const parsed = candidate ? tryParseJson(candidate) : undefined;
  const normalized = parsed ? normalizeDialogueResponse(parsed, raw) : normalizeLooseDialogueResponse(raw);

  if (normalized) {
    return {
      raw,
      response: normalized,
    };
  }

  return {
    raw,
    degraded: true,
    response: {
      npcMessage: raw.trim() || "通讯里只有一段模糊噪声。",
      emotion: "neutral",
      proposedTools: [],
    },
  };
}
