export type Emotion =
  | "neutral"
  | "suspicious"
  | "friendly"
  | "angry"
  | "afraid"
  | "resolved";

export type Region = string;

export type ToolId =
  | "add_clue"
  | "change_reputation"
  | "unlock_location"
  | "advance_quest"
  | "set_flag";

export type PlayerState = {
  name: string;
  accessLevel: number;
  insight: number;
  tech: number;
  influence: number;
  inventory: string[];
};

export type DialogueMessage = {
  id: string;
  speaker: "player" | "npc" | "system";
  npcId?: string;
  text: string;
  emotion?: Emotion;
  timestamp: string;
};

export type LocationConfig = {
  id: string;
  name: string;
  region: Region;
  description: string;
  x: number;
  y: number;
  connectedLocationIds: string[];
  requiredFlags?: string[];
  requiredAccessLevel?: number;
  npcIds: string[];
  imageAssetId?: string;
};

export type NpcConfig = {
  id: string;
  name: string;
  role: string;
  factionId: string;
  personality: string;
  publicGoal: string;
  hiddenGoal: string;
  fear: string;
  secret: string;
  trustThresholds: {
    cautious: number;
    friendly: number;
    allied: number;
  };
  allowedToolIds: ToolId[];
  portraitAssetId?: string;
};

export type FactionConfig = {
  id: string;
  name: string;
  description: string;
  defaultReputation: number;
};

export type QuestConfig = {
  id: string;
  name: string;
  description?: string;
  stages: Array<string | QuestStageConfig>;
};

export type QuestStageConfig = {
  id?: string;
  title?: string;
  description?: string;
  goal?: string;
  hint?: string;
  requiredTool?: ToolId;
  nextStageId?: string | null;
  condition?: string;
};

export type EndingConfig = {
  id: string;
  name: string;
  description: string;
};

export type ClueConfig = {
  id: string;
  title: string;
  description: string;
};

export type StoryRules = {
  judgePrompt: string;
  initialFlags: Record<string, boolean | number | string>;
  availableTools: ToolId[];
  freeProgression: string;
};

export type StoryPackage = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  sourcePrompt?: string;
  worldIntro: string;
  startLocationId: string;
  startNpcId: string;
  locations: LocationConfig[];
  npcs: NpcConfig[];
  factions: FactionConfig[];
  quests: QuestConfig[];
  clues: ClueConfig[];
  endings: EndingConfig[];
  rules: StoryRules;
};

export type StorySummary = Pick<
  StoryPackage,
  "id" | "title" | "description" | "createdAt" | "updatedAt" | "sourcePrompt"
> & {
  hasSave: boolean;
  currentLocationName?: string;
  activeQuestName?: string;
  savedAt?: string;
};

export type LocationRuntimeState = {
  isUnlocked: boolean;
  isVisited: boolean;
};

export type NpcRuntimeState = {
  trust: number;
  mood: string;
  memoryNotes: string[];
  hasMetPlayer: boolean;
};

export type FactionRuntimeState = {
  reputation: number;
};

export type QuestRuntimeState = {
  stage: number;
  completed: boolean;
};

export type ClueState = {
  discovered: boolean;
  discoveredAt?: string;
};

export type GameState = {
  storyId: string;
  activeQuestId: string;
  player: PlayerState;
  currentLocationId: string;
  locations: Record<string, LocationRuntimeState>;
  npcs: Record<string, NpcRuntimeState>;
  factions: Record<string, FactionRuntimeState>;
  quests: Record<string, QuestRuntimeState>;
  clues: Record<string, ClueState>;
  flags: Record<string, boolean | number | string>;
  dialogueHistory: DialogueMessage[];
  endingUnlocked?: string;
};

export type ProposedToolCall =
  | { tool: "add_clue"; clueId: string; reason: string }
  | { tool: "change_reputation"; factionId: string; delta: number; reason: string }
  | { tool: "unlock_location"; locationId: string; reason: string }
  | { tool: "advance_quest"; questId: string; stage: number; reason: string }
  | { tool: "set_flag"; key: string; value: boolean | number | string; reason: string };

export type DialogueRequest = {
  story: StoryPackage;
  gameStateSummary: string;
  currentLocation: LocationConfig;
  npc: NpcConfig;
  npcRuntimeState: NpcRuntimeState;
  recentMessages: DialogueMessage[];
  playerMessage: string;
};

export type DialogueResponse = {
  npcMessage: string;
  emotion: Emotion;
  memoryNote?: string;
  proposedTools: ProposedToolCall[];
};

export type DialogueResult = {
  response: DialogueResponse;
  raw: string;
  degraded?: boolean;
};

export type SaveFile = {
  schemaVersion: 2;
  savedAt: string;
  gameState: GameState;
};

export type ContentBundle = Pick<
  StoryPackage,
  "locations" | "npcs" | "factions" | "quests" | "endings" | "clues"
>;
