import { makeStoryId, validateStoryPackage } from "../src/game/story";
import type { StoryPackage } from "../src/game/types";

function extractJsonObject(raw: string): string | undefined {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced) return fenced;
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  return first >= 0 && last > first ? trimmed.slice(first, last + 1) : undefined;
}

function fallbackStory(prompt: string): StoryPackage {
  const now = new Date().toISOString();
  const id = makeStoryId(prompt);
  return {
    id,
    title: prompt.trim().slice(0, 24) || "新剧情",
    description: `根据提示生成的短篇文字 MUD：${prompt.trim()}`,
    createdAt: now,
    updatedAt: now,
    sourcePrompt: prompt,
    worldIntro: `你进入了一个围绕「${prompt.trim()}」展开的短篇故事。通过询问角色、探索地点和收集线索，找出真相并做出选择。`,
    startLocationId: "start",
    startNpcId: "guide",
    locations: [
      {
        id: "start",
        name: "起点",
        region: "opening",
        description: "故事从这里开始。空气里有尚未说出口的秘密。",
        x: 30,
        y: 50,
        connectedLocationIds: ["hidden_place"],
        npcIds: ["guide"],
      },
      {
        id: "hidden_place",
        name: "隐秘地点",
        region: "mystery",
        description: "真相的一部分被藏在这里，只有获得明确线索后才适合进入。",
        x: 70,
        y: 50,
        connectedLocationIds: ["start"],
        npcIds: ["witness"],
      },
    ],
    npcs: [
      {
        id: "guide",
        name: "引路人",
        role: "知情者",
        factionId: "locals",
        personality: "谨慎、观察力强，不会轻易交出全部真相。",
        publicGoal: "确认玩家是否值得信任。",
        hiddenGoal: "保护真正的目击者。",
        fear: "秘密被鲁莽公开。",
        secret: "知道通往隐秘地点的入口。",
        trustThresholds: { cautious: 0, friendly: 5, allied: 10 },
        allowedToolIds: ["add_clue", "unlock_location", "advance_quest", "set_flag", "change_reputation"],
      },
      {
        id: "witness",
        name: "目击者",
        role: "关键证人",
        factionId: "locals",
        personality: "紧张但渴望被理解。",
        publicGoal: "避免卷入冲突。",
        hiddenGoal: "让玩家知道真相。",
        fear: "被幕后者发现。",
        secret: "掌握最后证据。",
        trustThresholds: { cautious: 0, friendly: 5, allied: 10 },
        allowedToolIds: ["add_clue", "advance_quest", "change_reputation", "set_flag"],
      },
    ],
    factions: [
      { id: "locals", name: "当地人", description: "直接承受事件影响的人。", defaultReputation: 0 },
      { id: "hidden_power", name: "幕后势力", description: "试图控制真相的一方。", defaultReputation: 0 },
    ],
    quests: [
      {
        id: "main",
        name: "查明真相",
        stages: ["确认当前处境", "取得第一条关键线索", "找到目击者", "做出最终选择"],
      },
    ],
    clues: [
      { id: "first_clue", title: "异常痕迹", description: "证明事情并非表面所见。" },
      { id: "final_evidence", title: "最终证据", description: "足以支持玩家做出结局选择。" },
    ],
    endings: [
      { id: "reveal_truth", name: "公开真相", description: "玩家选择让所有人面对事实。" },
      { id: "quiet_resolution", name: "静默解决", description: "玩家选择保护当事人并私下化解危机。" },
    ],
    rules: {
      judgePrompt: "自由裁判，重视玩家语言和当前事实。",
      initialFlags: {},
      availableTools: ["add_clue", "change_reputation", "unlock_location", "advance_quest", "set_flag"],
      freeProgression: "NPC 明确给出入口、证据或承诺时才改变世界状态。普通建议不推进任务。",
    },
  };
}

async function callDeepSeek(prompt: string, repairErrors?: string[]): Promise<unknown> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) return fallbackStory(prompt);

  const schemaHint = [
    "生成一个完整短篇文字 MUD StoryPackage JSON。",
    "字段：id,title,description,createdAt,updatedAt,sourcePrompt,worldIntro,startLocationId,startNpcId,locations,npcs,factions,quests,clues,endings,rules。",
    "locations 每项含 id,name,region,description,x,y,connectedLocationIds,npcIds。",
    "npcs 每项含 id,name,role,factionId,personality,publicGoal,hiddenGoal,fear,secret,trustThresholds,allowedToolIds。",
    "quests 至少一个，每个 stages 至少 3 项。所有引用 ID 必须存在。不生成图片字段。",
    "allowedToolIds 只能包含 add_clue/change_reputation/unlock_location/advance_quest/set_flag。",
    repairErrors?.length ? `修复这些校验错误：${repairErrors.join("; ")}` : "",
    `玩家提示词：${prompt}`,
  ].join("\n");

  const response = await fetch(`${process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com"}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
      stream: false,
      messages: [
        { role: "system", content: "你只输出合法 JSON，不要 Markdown，不要解释。" },
        { role: "user", content: schemaHint },
      ],
    }),
  });
  if (!response.ok) throw new Error(`DeepSeek returned ${response.status}`);
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = payload.choices?.[0]?.message?.content ?? "";
  const json = extractJsonObject(raw);
  return json ? JSON.parse(json) : {};
}

export async function generateStoryPackage(prompt: string): Promise<StoryPackage> {
  const first = await callDeepSeek(prompt);
  const firstValidated = validateStoryPackage(first);
  if (firstValidated.ok) return normalizeGeneratedStory(firstValidated.story, prompt);

  const repaired = await callDeepSeek(prompt, firstValidated.errors);
  const repairedValidated = validateStoryPackage(repaired);
  if (!repairedValidated.ok) throw new Error(repairedValidated.errors.join("; "));
  return normalizeGeneratedStory(repairedValidated.story, prompt);
}

function normalizeGeneratedStory(story: StoryPackage, prompt: string): StoryPackage {
  const now = new Date().toISOString();
  return {
    ...story,
    id: makeStoryId(story.id || story.title || prompt),
    sourcePrompt: prompt,
    createdAt: story.createdAt || now,
    updatedAt: now,
  };
}
