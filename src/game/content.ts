import clues from "../content/clues.json";
import endings from "../content/endings.json";
import factions from "../content/factions.json";
import locations from "../content/locations.json";
import npcs from "../content/npcs.json";
import quests from "../content/quests.json";
import type {
  ClueConfig,
  EndingConfig,
  FactionConfig,
  LocationConfig,
  NpcConfig,
  QuestConfig,
  StoryPackage,
} from "./types";

const now = "2026-04-27T00:00:00.000Z";

export const defaultStory: StoryPackage = {
  id: "star-ring-remnants",
  title: "星环遗民",
  description: "一座失控环城中的短篇调查 MUD。玩家通过对话、线索和阵营选择决定最终治理方案。",
  createdAt: now,
  updatedAt: now,
  sourcePrompt: "内置迁移剧情",
  worldIntro:
    "你在环城医疗舱中醒来。中央 AI 正在收缩城市权限，居民、企业和自治派都在抢夺解释权。找出封锁背后的真相，并决定这座城市的未来。",
  startLocationId: "med_bay",
  startNpcId: "lian",
  locations: locations as LocationConfig[],
  npcs: npcs as NpcConfig[],
  factions: factions as FactionConfig[],
  quests: quests as QuestConfig[],
  endings: endings as EndingConfig[],
  clues: clues as ClueConfig[],
  rules: {
    judgePrompt:
      "完全自由裁判。NPC 可以根据自身目标、玩家表达和已发现事实提出工具调用，但必须遵守剧情包 ID 范围、NPC 工具权限和当前状态。",
    initialFlags: {},
    availableTools: ["add_clue", "change_reputation", "unlock_location", "advance_quest", "set_flag"],
    freeProgression:
      "线索、地点和任务可以按剧情逻辑自由推进。普通建议不得推进任务；NPC 明确拒绝授权时不得解锁地点或设置通行 flag。",
  },
};

export const content = defaultStory;

export function createStoryMaps(story: StoryPackage) {
  return {
    locationMap: Object.fromEntries(story.locations.map((item) => [item.id, item])),
    npcMap: Object.fromEntries(story.npcs.map((item) => [item.id, item])),
    factionMap: Object.fromEntries(story.factions.map((item) => [item.id, item])),
    questMap: Object.fromEntries(story.quests.map((item) => [item.id, item])),
    clueMap: Object.fromEntries(story.clues.map((item) => [item.id, item])),
    endingMap: Object.fromEntries(story.endings.map((item) => [item.id, item])),
  };
}

const maps = createStoryMaps(defaultStory);
export const locationMap = maps.locationMap;
export const npcMap = maps.npcMap;
export const factionMap = maps.factionMap;
export const questMap = maps.questMap;
export const clueMap = maps.clueMap;
export const endingMap = maps.endingMap;
