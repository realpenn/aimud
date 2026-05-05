import { buildNpcPrompt } from "./npcPrompt";
import { parseDialogueResponse } from "./toolParser";
import type {
  DialogueMessage,
  DialogueRequest,
  DialogueResponse,
  DialogueResult,
  GameState,
  LocationConfig,
  NpcConfig,
  ProposedToolCall,
} from "../game/types";

export interface LLMProvider {
  completeDialogue(request: DialogueRequest, state: GameState): Promise<DialogueResult>;
  suggestPlayerReplies(
    request: {
      npc: NpcConfig;
      currentLocation: LocationConfig;
      gameStateSummary: string;
      recentMessages: DialogueMessage[];
      npcMessage: string;
    },
    state: GameState,
  ): Promise<string[]>;
}

const OPENING_TRIGGER = "__npc_opening__";

type Scenario = {
  matcher: (message: string, state: GameState) => boolean;
  response: (message: string, state: GameState, npc: NpcConfig) => DialogueResponse;
};

function includesAny(message: string, keywords: string[]): boolean {
  return keywords.some((keyword) => message.includes(keyword));
}

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

function buildMockOpeningLine(npc: NpcConfig): string {
  return `${npc.name}看了你一眼：先别慌，按当前线索从你所在区域开始调查。我会在你带回关键信息后告诉你下一步。`;
}

function parseSuggestionPayload(raw: string): string[] {
  function cleanSuggestion(text: string): string {
    return text
      .replace(/^\s*["'`]+|["'`,]+\s*$/g, "")
      .replace(/^\s*(?:suggestions?|reply|replies)\s*[:：]\s*/i, "")
      .trim();
  }

  function isJsonArtifact(text: string): boolean {
    if (!text) return true;
    if (/^[[\]{}]+$/.test(text)) return true;
    if (/^"?suggestions?"?\s*:/i.test(text)) return true;
    if (/^[,:]+$/.test(text)) return true;
    return false;
  }

  const trimmed = raw.trim();
  const jsonCandidate = (() => {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
    if (fenced) return fenced;
    const firstBracket = trimmed.indexOf("[");
    const lastBracket = trimmed.lastIndexOf("]");
    if (firstBracket >= 0 && lastBracket > firstBracket) {
      return trimmed.slice(firstBracket, lastBracket + 1);
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return trimmed.slice(firstBrace, lastBrace + 1);
    }
    return trimmed;
  })();

  try {
    const parsed = JSON.parse(jsonCandidate) as unknown;
    const array = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { suggestions?: unknown[] }).suggestions)
        ? (parsed as { suggestions: unknown[] }).suggestions
        : [];

    const suggestions = array
      .filter((item): item is string => typeof item === "string")
      .map((item) => cleanSuggestion(item))
      .filter((item) => !isJsonArtifact(item));

    if (suggestions.length) return suggestions.slice(0, 3);
  } catch {
    // Fallthrough to line-based parsing.
  }

  const lineSuggestions = trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)、])\s*/, ""))
    .map((line) => cleanSuggestion(line))
    .filter((line) => !isJsonArtifact(line))
    .slice(0, 3);

  return lineSuggestions;
}

function ensureThreeSuggestions(suggestions: string[], npcName: string): string[] {
  const seed = [
    "先说说你现在最担心的是什么？",
    "我下一步应该去哪里查证？",
    `你希望我先帮你做什么，${npcName}？`,
  ];
  const next = [...suggestions];
  for (const fallback of seed) {
    if (next.length >= 3) break;
    if (!next.includes(fallback)) next.push(fallback);
  }
  return next.slice(0, 3);
}

const scenarioMap: Record<string, Scenario[]> = {
  lian: [
    {
      matcher: (message) =>
        includesAny(message, ["封锁", "发生", "调查", "情况", "原因", "事故", "危险", "线索", "找", "帮", "困", "危机", "失联", "曙光环", "收缩", "怎么", "真相"]),
      response: () => ({
        npcMessage:
          "你醒得比我预估得快。曙光环正在封锁升级，很多区段已经互相失联。想活下去，就先弄清楚是谁在推动这场收缩。",
        emotion: "friendly",
        memoryNote: "玩家在医疗舱苏醒后主动追问封锁原因。",
        proposedTools: [
          { tool: "set_flag", key: "met_lian", value: true, reason: "完成初次引导" },
          { tool: "add_clue", clueId: "clue_ai_lockdown", reason: "莉安向玩家说明中央 AI 主动封锁" },
          { tool: "unlock_location", locationId: "lower_market", reason: "引导玩家离开医疗舱调查" },
          { tool: "unlock_location", locationId: "security_station", reason: "提供另一条调查路径" },
          { tool: "advance_quest", questId: "trace_signal", stage: 1, reason: "完成开局引导" },
          { tool: "change_reputation", factionId: "lower_residents", delta: 5, reason: "莉安认可玩家愿意帮助居民" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "先冷静下来。你刚从急救仓出来，得先弄清楚自己的处境，再考虑怎么行动。",
        emotion: "neutral",
        proposedTools: [],
      }),
    },
  ],
  qixing: [
    {
      matcher: (message, state) =>
        state.currentLocationId === "lower_market" &&
        state.quests.trace_signal.stage >= 1 &&
        includesAny(message, ["事故", "真相", "档案", "企业", "线索", "封锁", "消息", "风声", "失联", "老魏", "打探"]),
      response: () => ({
        npcMessage:
          "你问到了值钱的部分。有人删改过事故转运清单，安保站和企业档案库口径对不上。真相不在公开报告里。",
        emotion: "suspicious",
        memoryNote: "玩家愿意用风险换取黑市情报。",
        proposedTools: [
          { tool: "add_clue", clueId: "clue_corporate_coverup", reason: "柒星提供篡改过的事故清单线索" },
          { tool: "set_flag", key: "route_eco_dome", value: true, reason: "黑市提供通往生态穹顶的地下路径" },
          { tool: "unlock_location", locationId: "eco_dome", reason: "解锁地下通道" },
          { tool: "advance_quest", questId: "trace_signal", stage: 2, reason: "取得第一条事故线索" },
          { tool: "change_reputation", factionId: "lower_residents", delta: 5, reason: "黑市认可玩家的交易态度" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "消息有价。你若真想挖旧事故，去问企业，或者拿出能让我相信你的态度。",
        emotion: "neutral",
        proposedTools: [],
      }),
    },
  ],
  kline: [
    {
      matcher: (message) => includesAny(message, ["调查", "秩序", "合作", "事故", "授权"]),
      response: () => ({
        npcMessage:
          "秩序不是可选项。旧事故档案被封存，是为了防止恐慌，而不是为了掩盖。但你现在确实需要去生态穹顶确认系统状态。",
        emotion: "neutral",
        memoryNote: "玩家试图以合作姿态接近安保站。",
        proposedTools: [
          { tool: "add_clue", clueId: "clue_corporate_coverup", reason: "克莱恩间接承认档案曾被封存与删改" },
          { tool: "set_flag", key: "route_eco_dome", value: true, reason: "克莱恩开放生态穹顶的安保通道" },
          { tool: "unlock_location", locationId: "eco_dome", reason: "安保授权通行" },
          { tool: "advance_quest", questId: "trace_signal", stage: 2, reason: "通过安保站取得第一条事故线索" },
          { tool: "change_reputation", factionId: "corporate_order", delta: 10, reason: "安保体系对玩家建立基础信任" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "你现在知道得还不够多。先证明自己不是来煽动混乱的。",
        emotion: "suspicious",
        proposedTools: [],
      }),
    },
  ],
  mira: [
    {
      matcher: (message) => includesAny(message, ["帮助", "居民", "自治", "关闭", "路线"]),
      response: () => ({
        npcMessage:
          "如果你真想让人类自己决定未来，我可以给你一条穿过生态穹顶的维护路。别把希望交回给企业或中央 AI。",
        emotion: "friendly",
        memoryNote: "玩家对自治方案表现出兴趣。",
        proposedTools: [
          { tool: "set_flag", key: "route_eco_dome", value: true, reason: "米拉提供维护路线" },
          { tool: "unlock_location", locationId: "eco_dome", reason: "反抗组织路线通往生态穹顶" },
          { tool: "change_reputation", factionId: "autonomy_front", delta: 8, reason: "自治阵线对玩家更信任" },
          { tool: "change_reputation", factionId: "lower_residents", delta: 6, reason: "居民对玩家意图更认同" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "别急着站队，但至少别再相信企业那套稳定神话。",
        emotion: "neutral",
        proposedTools: [],
      }),
    },
  ],
  sol: [
    {
      matcher: (message, state) =>
        state.currentLocationId === "eco_dome" &&
        state.quests.trace_signal.stage >= 2 &&
        includesAny(message, ["生态", "植物", "数据", "失稳", "氧气", "营养", "衰退", "系统", "穹顶", "情况", "故障", "失败", "问题", "曲线", "报告", "分析", "衰减"]),
      response: () => ({
        npcMessage:
          "你自己看这些衰减曲线。营养循环和氧气回收都在失稳，我们没有几周，可能只有几天。有人早就收到预警，却什么也没做。",
        emotion: "afraid",
        memoryNote: "玩家亲眼确认生态系统衰退。",
        proposedTools: [
          { tool: "add_clue", clueId: "clue_ecosystem_failure", reason: "索尔展示了生态穹顶的衰退数据" },
          { tool: "advance_quest", questId: "trace_signal", stage: 3, reason: "确认生存系统衰退" },
          { tool: "change_reputation", factionId: "corporate_order", delta: 2, reason: "工程师认可玩家认真对待事实" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "这里的数据不对外公开。如果你有技术资质，先说明你来这里是要查什么。",
        emotion: "suspicious",
        proposedTools: [],
      }),
    },
  ],
  noa7: [
    {
      matcher: (message, state) =>
        state.currentLocationId === "eco_dome" &&
        state.quests.trace_signal.stage >= 3 &&
        includesAny(message, ["记忆", "日志", "维护", "事故", "数据", "碎片", "记录", "恢复", "删除", "修复", "帮助", "信息"]),
      response: () => ({
        npcMessage:
          "日志碎片……恢复……完成。事故日维护权限被人工改写。前往机库港，那里的接收阵列记录了后续指令链。",
        emotion: "resolved",
        memoryNote: "NOA-7 向玩家交付被抹除的维护记录。",
        proposedTools: [
          { tool: "add_clue", clueId: "clue_noa_memory", reason: "NOA-7 恢复事故当天的维护日志" },
          { tool: "set_flag", key: "route_hangar_port", value: true, reason: "日志指向机库港接收阵列" },
          { tool: "unlock_location", locationId: "hangar_port", reason: "开放前往机库港的维护通道" },
          { tool: "advance_quest", questId: "trace_signal", stage: 4, reason: "恢复 NOA-7 记忆碎片" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "……待机模式……当前指令不明……请重新输入任务参数。",
        emotion: "neutral",
        proposedTools: [],
      }),
    },
  ],
  vega: [
    {
      matcher: (message, state) =>
        state.currentLocationId === "hangar_port" &&
        state.quests.trace_signal.stage >= 4 &&
        includesAny(message, ["信号", "外部", "深空", "截获", "通信", "接收", "阵列", "来自", "外面", "截到", "收到", "监听", "发现"]),
      response: () => ({
        npcMessage:
          "我截到的不是求救信号，更像回应。外面还有别的东西在监听曙光环。现在你有资格去核心塔了，问中央 AI 它到底在害怕什么。",
        emotion: "resolved",
        memoryNote: "维伽向玩家公开深空信号样本。",
        proposedTools: [
          { tool: "add_clue", clueId: "clue_external_signal", reason: "维伽交出外部信号数据" },
          { tool: "unlock_location", locationId: "core_tower", reason: "机库港为玩家开放通往核心塔的主升梯" },
          { tool: "advance_quest", questId: "trace_signal", stage: 5, reason: "完成外部信号阶段" },
          { tool: "change_reputation", factionId: "lower_residents", delta: 10, reason: "走私网络认可玩家承担风险" },
          { tool: "change_reputation", factionId: "corporate_order", delta: 10, reason: "维伽的数据让企业侧不得不重估玩家价值" }
        ],
      }),
    },
    {
      matcher: () => true,
      response: () => ({
        npcMessage: "机库不对外开放。你有货单还是通行凭证？没有的话，原路返回。",
        emotion: "suspicious",
        proposedTools: [],
      }),
    },
  ],
  aurora: [
    {
      matcher: () => true,
      response: (message, state) => {
        const endingText = normalize(message);
        const wantsHybrid = includesAny(endingText, ["共治", "协议", "hybrid"]);
        const wantsAutonomy = includesAny(endingText, ["关闭", "自治", "自由", "shutdown"]);
        const clueCount = Object.values(state.clues).filter((clue) => clue.discovered).length;
        const canHybrid =
          clueCount >= 4 &&
          state.factions.lower_residents.reputation >= 30 &&
          state.factions.corporate_order.reputation >= 10;

        const npcMessage = wantsHybrid
          ? canHybrid
            ? "你提出的不是服从，也不是切断，而是新的协议。若人类愿意承担判断，我可以让出部分控制权。"
            : "共治需要足够事实和足够信任。你还没把这座城市说服到那个程度。"
          : wantsAutonomy
            ? "关闭我，意味着把风险重新交回人类。你确认要让他们自己承担后果吗？"
            : "秩序仍能维持这座城市运转。若你选择重启我，我将继续压制崩溃曲线。";

        const tools: ProposedToolCall[] = [
          { tool: "advance_quest", questId: "trace_signal", stage: 6, reason: "进入最终抉择" },
          { tool: "set_flag", key: "final_confrontation", value: true, reason: "完成与中央 AI 的最终对话" },
        ];

        return {
          npcMessage,
          emotion: "resolved",
          memoryNote: "玩家在核心塔提出最终治理方案。",
          proposedTools: tools,
        };
      },
    },
  ],
};

class MockLLMProvider implements LLMProvider {
  async completeDialogue(request: DialogueRequest, state: GameState): Promise<DialogueResult> {
    buildNpcPrompt(request);
    const scenarios = scenarioMap[request.npc.id] ?? [];
    const normalized = normalize(request.playerMessage);

    if (normalized.includes(OPENING_TRIGGER)) {
      return parseDialogueResponse(
        JSON.stringify({
          npcMessage: buildMockOpeningLine(request.npc),
          emotion: "neutral",
          proposedTools: [],
        }),
      );
    }

    const match = scenarios.find((scenario) => scenario.matcher(normalized, state));
    const response = match
      ? match.response(normalized, state, request.npc)
      : {
          npcMessage: `${request.npc.name}短暂沉默，似乎在衡量你刚才那句话的意义。`,
          emotion: "neutral" as const,
          proposedTools: [],
        };

    const lastNpcMessage = [...request.recentMessages]
      .reverse()
      .find((msg) => msg.speaker === "npc")?.text;

    // Avoid exact repeated fallback lines when running without remote LLM.
    const safeResponse =
      lastNpcMessage && response.npcMessage === lastNpcMessage
        ? {
            ...response,
            npcMessage: `${response.npcMessage} 我换个说法：先拿到可验证的证据，我们再谈立场。`,
          }
        : response;
    return parseDialogueResponse(JSON.stringify(safeResponse));
  }

  async suggestPlayerReplies(
    request: {
      npc: NpcConfig;
      npcMessage: string;
    },
  ): Promise<string[]> {
    const suggestions = [
      "你能把关键线索按优先级告诉我吗？",
      "我现在该先去哪里？",
      `如果要继续查下去，我该先和谁谈，${request.npc.name}？`,
    ];
    if (request.npcMessage.includes("封锁")) {
      suggestions[0] = "封锁令的源头在哪，我该怎么核实？";
    }
    return suggestions;
  }
}

class ApiLLMProvider implements LLMProvider {
  constructor(private readonly fallback: LLMProvider) {}

  async completeDialogue(request: DialogueRequest, state: GameState): Promise<DialogueResult> {
    try {
      const response = await fetch("/api/ai/dialogue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          request,
          state,
        }),
      });

      if (!response.ok) {
        throw new Error(`DeepSeek proxy failed: ${response.status}`);
      }

      const payload = (await response.json()) as Partial<DialogueResult> & { raw?: string };

      if (payload.response) {
        return {
          response: payload.response,
          raw: payload.raw ?? JSON.stringify(payload.response),
          degraded: payload.degraded,
        };
      }

      return parseDialogueResponse(payload.raw ?? "");
    } catch (error) {
      console.warn("LLM API unavailable, fallback to MockLLMProvider:", error);
      const fallbackResult = await this.fallback.completeDialogue(request, state);
      return {
        ...fallbackResult,
        degraded: true,
      };
    }
  }

  async suggestPlayerReplies(
    request: {
      npc: NpcConfig;
      currentLocation: LocationConfig;
      gameStateSummary: string;
      recentMessages: DialogueMessage[];
      npcMessage: string;
    },
    state: GameState,
  ): Promise<string[]> {
    try {
      const response = await fetch("/api/ai/player-suggestions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ request, state }),
      });

      if (!response.ok) {
        throw new Error(`Player suggestions proxy failed: ${response.status}`);
      }

      const payload = (await response.json()) as { suggestions?: string[]; raw?: string };
      const suggestions = Array.isArray(payload.suggestions)
        ? payload.suggestions
        : parseSuggestionPayload(payload.raw ?? "");

      return ensureThreeSuggestions(suggestions, request.npc.name);
    } catch (error) {
      console.warn("Player suggestion API unavailable, fallback to MockLLMProvider:", error);
      const fallbackSuggestions = await this.fallback.suggestPlayerReplies(request, state);
      return ensureThreeSuggestions(fallbackSuggestions, request.npc.name);
    }
  }
}

export const llmProvider: LLMProvider = new ApiLLMProvider(new MockLLMProvider());
