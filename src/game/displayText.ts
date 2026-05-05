import type { Emotion, ToolId } from "./types";

const emotionTextMap: Record<Emotion, string> = {
  neutral: "平静",
  suspicious: "怀疑",
  friendly: "友好",
  angry: "愤怒",
  afraid: "恐惧",
  resolved: "坚定",
};

const regionTextMap: Record<string, string> = {
  lower_ring: "下层环区",
  security: "安保区",
  eco_dome: "生态穹顶",
  hangar: "机库港区",
  core: "核心塔区",
};

const factionTextMap: Record<string, string> = {
  corporate_order: "企业秩序派",
  lower_residents: "下层居民",
  autonomy_front: "自治阵线",
};

const flagTextMap: Record<string, string> = {
  met_lian: "已会见莉安",
  route_eco_dome: "生态穹顶通路",
  route_hangar_port: "机库港通路",
  route_core_tower: "核心塔通路",
};

const toolTextMap: Record<ToolId, string> = {
  add_clue: "获得线索",
  change_reputation: "阵营声望变动",
  unlock_location: "解锁地点",
  advance_quest: "任务推进",
  set_flag: "世界状态更新",
};

export function getEmotionText(emotion?: Emotion): string | undefined {
  return emotion ? emotionTextMap[emotion] : undefined;
}

export function getRegionText(region: string): string {
  return regionTextMap[region] ?? region;
}

export function getFactionText(factionId: string): string {
  return factionTextMap[factionId] ?? factionId;
}

export function getFlagText(flagKey: string): string {
  return flagTextMap[flagKey] ?? flagKey;
}

export function getToolText(toolId: ToolId): string {
  return toolTextMap[toolId] ?? toolId;
}
