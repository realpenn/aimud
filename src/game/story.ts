import type { FactionConfig, NpcConfig, QuestConfig, StoryPackage, ToolId } from "./types";

const validTools: ToolId[] = ["add_clue", "change_reputation", "unlock_location", "advance_quest", "set_flag"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function requireString(value: unknown, label: string, errors: string[]): string {
  if (typeof value === "string" && value.trim()) return value;
  errors.push(`${label} must be a non-empty string`);
  return "";
}

function requireArray<T>(value: unknown, label: string, errors: string[]): T[] {
  if (Array.isArray(value)) return value as T[];
  errors.push(`${label} must be an array`);
  return [];
}

function assertUniqueIds(items: Array<{ id?: string }>, label: string, errors: string[]): Set<string> {
  const ids = new Set<string>();
  for (const item of items) {
    if (!item.id) {
      errors.push(`${label} item is missing id`);
      continue;
    }
    if (ids.has(item.id)) errors.push(`${label} has duplicate id: ${item.id}`);
    ids.add(item.id);
  }
  return ids;
}

export function validateStoryPackage(candidate: unknown): { ok: true; story: StoryPackage } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!isRecord(candidate)) return { ok: false, errors: ["story must be an object"] };

  requireString(candidate.id, "id", errors);
  requireString(candidate.title, "title", errors);
  requireString(candidate.description, "description", errors);
  requireString(candidate.worldIntro, "worldIntro", errors);
  requireString(candidate.startLocationId, "startLocationId", errors);
  requireString(candidate.startNpcId, "startNpcId", errors);

  const locations = requireArray<{ id?: string; connectedLocationIds?: unknown; npcIds?: unknown }>(candidate.locations, "locations", errors);
  const npcs = requireArray<{ id?: string; factionId?: string; allowedToolIds?: unknown }>(candidate.npcs, "npcs", errors);
  const factions = requireArray<{ id?: string }>(candidate.factions, "factions", errors);
  const quests = requireArray<{ id?: string; stages?: unknown }>(candidate.quests, "quests", errors);
  const clues = requireArray<{ id?: string }>(candidate.clues, "clues", errors);
  const endings = requireArray<{ id?: string }>(candidate.endings, "endings", errors);

  const locationIds = assertUniqueIds(locations, "locations", errors);
  const npcIds = assertUniqueIds(npcs, "npcs", errors);
  const factionIds = assertUniqueIds(factions, "factions", errors);
  assertUniqueIds(quests, "quests", errors);
  assertUniqueIds(clues, "clues", errors);
  assertUniqueIds(endings, "endings", errors);

  if (!locationIds.has(String(candidate.startLocationId))) {
    errors.push(`startLocationId not found: ${String(candidate.startLocationId)}`);
  }
  if (!npcIds.has(String(candidate.startNpcId))) {
    errors.push(`startNpcId not found: ${String(candidate.startNpcId)}`);
  }

  for (const location of locations) {
    for (const id of requireArray<string>(location.connectedLocationIds, `locations.${location.id}.connectedLocationIds`, errors)) {
      if (!locationIds.has(id)) errors.push(`location ${location.id} connects to missing location ${id}`);
    }
    for (const id of requireArray<string>(location.npcIds, `locations.${location.id}.npcIds`, errors)) {
      if (!npcIds.has(id)) errors.push(`location ${location.id} references missing npc ${id}`);
    }
  }

  for (const npc of npcs) {
    if (npc.factionId && !factionIds.has(npc.factionId)) {
      errors.push(`npc ${npc.id} references missing faction ${npc.factionId}`);
    }
    for (const tool of requireArray<string>(npc.allowedToolIds, `npcs.${npc.id}.allowedToolIds`, errors)) {
      if (!validTools.includes(tool as ToolId)) errors.push(`npc ${npc.id} has invalid tool ${tool}`);
    }
  }

  for (const quest of quests) {
    const stages = requireArray<unknown>(quest.stages, `quests.${quest.id}.stages`, errors);
    if (!stages.length) errors.push(`quest ${quest.id} must have at least one stage`);
  }

  const rules = isRecord(candidate.rules) ? candidate.rules : {};
  const normalizedFactions = (candidate.factions as FactionConfig[]).map((faction) => ({
    ...faction,
    name: typeof faction.name === "string" && faction.name.trim() ? faction.name : faction.id,
    description: typeof faction.description === "string" ? faction.description : "",
    defaultReputation: typeof faction.defaultReputation === "number" ? faction.defaultReputation : 0,
  }));
  const normalizedNpcs = (candidate.npcs as Array<NpcConfig & { trustThresholds?: unknown }>).map((npc) => ({
    ...npc,
    trustThresholds:
      isRecord(npc.trustThresholds) &&
      typeof npc.trustThresholds.cautious === "number" &&
      typeof npc.trustThresholds.friendly === "number" &&
      typeof npc.trustThresholds.allied === "number"
        ? npc.trustThresholds
        : { cautious: 0, friendly: 5, allied: 10 },
  }));
  const normalizedQuests = (candidate.quests as Array<QuestConfig & { title?: string }>).map((quest) => ({
    ...quest,
    name: typeof quest.name === "string" && quest.name.trim() ? quest.name : quest.title || quest.id,
  }));
  const normalizedClues = (candidate.clues as Array<{ id: string; title?: string; description?: string }>).map((clue) => ({
    ...clue,
    title: typeof clue.title === "string" && clue.title.trim() ? clue.title : clue.description || clue.id,
    description: typeof clue.description === "string" ? clue.description : "",
  }));
  const normalizedEndings = (candidate.endings as Array<{ id: string; name?: string; description?: string }>).map((ending) => ({
    ...ending,
    name: typeof ending.name === "string" && ending.name.trim() ? ending.name : ending.id,
    description: typeof ending.description === "string" ? ending.description : "",
  }));

  const story = {
    ...candidate,
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : new Date().toISOString(),
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
    npcs: normalizedNpcs,
    factions: normalizedFactions,
    quests: normalizedQuests,
    clues: normalizedClues,
    endings: normalizedEndings,
    rules: {
      judgePrompt: typeof rules.judgePrompt === "string" ? rules.judgePrompt : "",
      initialFlags: isRecord(rules.initialFlags) ? rules.initialFlags : {},
      availableTools: Array.isArray(rules.availableTools) ? rules.availableTools : validTools,
      freeProgression: typeof rules.freeProgression === "string" ? rules.freeProgression : "",
    },
  } as StoryPackage;

  return errors.length ? { ok: false, errors } : { ok: true, story };
}

export function makeStoryId(titleOrPrompt: string): string {
  const ascii = titleOrPrompt
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return ascii || `story-${Date.now().toString(36)}`;
}
