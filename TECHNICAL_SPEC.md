# 《星环遗民》技术规格书

## 1. 项目目标

《星环遗民》是一款未来科幻题材的单机 Web 原型游戏，核心体验是“文字对话 + 2D 地图探索 + AI NPC 驱动剧情”。玩家在失控殖民城市“曙光环”中探索地点、与 NPC 对话、收集线索、改变阵营关系，并最终决定城市未来。

首个版本目标是做出 30-60 分钟可玩的垂直切片，而不是完整 MMO。系统设计需要保留未来扩展到多人在线的空间，但 MVP 只实现单机本地/单用户流程。

## 2. MVP 范围

### 2.1 必须实现

- Web 单页应用，支持桌面浏览器优先，移动端基础适配。
- 2D 节点式城市地图，玩家可点击地点移动。
- 文字对话界面，支持玩家输入自然语言与 AI NPC 对话。
- 结构化世界状态，包括地点解锁、阵营声望、线索、任务、结局条件。
- 8 个核心 NPC，6 个主要地点，3 个阵营。
- AI NPC 回复必须受角色设定、记忆、地点、阵营关系和当前任务状态影响。
- 对话可触发受控工具调用，例如解锁地点、添加线索、修改声望、推进任务。
- 图片资产使用 image2 生成，首版以预生成静态资产为主。
- 支持保存/读取单个本地存档。

### 2.2 暂不实现

- 多人在线、账号系统、公会、实时同步。
- 复杂战斗系统。
- 开放世界自由建造。
- 运行时无限生成地图。
- NPC 完全自由发放物品或直接改写世界状态。

## 3. 推荐技术栈

### 3.1 前端

- React + TypeScript + Vite。
- Zustand 或 Redux Toolkit 管理游戏状态，推荐 Zustand，原型更轻。
- SVG/HTML 实现 2D 节点地图，暂不引入重型地图引擎。
- CSS Modules 或 Tailwind CSS 均可；若无现有设计系统，推荐 Tailwind CSS。

### 3.2 后端

MVP 有两种模式：

- 本地前端直连 AI API：开发最快，但 API Key 暴露风险高，只适合个人本地原型。
- Node.js 后端代理：推荐方案。前端请求本地后端，后端负责 AI 调用、工具校验和日志。

推荐使用：

- Node.js + Fastify 或 Express。
- JSON 文件作为初期内容配置。
- SQLite 作为可选存档数据库；若只做单机浏览器版，可先用 localStorage/IndexedDB。

### 3.3 AI 服务

- 文本模型：通过统一 `LLMProvider` 适配器调用，具体模型用环境变量配置。
- 图片模型：通过统一 `ImageProvider` 适配器调用，默认模型标识为 `image2`。
- 所有 AI 输出都必须经过结构化解析和规则层校验。

## 4. 目录结构建议

```txt
src/
  app/
    App.tsx
    routes.ts
  components/
    MapView.tsx
    DialoguePanel.tsx
    LocationPanel.tsx
    QuestLog.tsx
    StatusBar.tsx
  game/
    engine.ts
    state.ts
    selectors.ts
    actions.ts
    save.ts
  ai/
    llmProvider.ts
    imageProvider.ts
    npcPrompt.ts
    toolParser.ts
  content/
    locations.json
    npcs.json
    factions.json
    quests.json
    endings.json
  assets/
    generated/
server/
  index.ts
  aiRoutes.ts
  toolExecutor.ts
  contentLoader.ts
docs/
  prompts/
    image2-prompts.md
```

如果只先做纯前端原型，可以暂时不建 `server/`，但 AI 调用和工具执行仍应保留接口边界，避免后续迁移困难。

## 5. 核心游戏数据

### 5.1 GameState

```ts
type GameState = {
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
```

### 5.2 PlayerState

```ts
type PlayerState = {
  name: string;
  accessLevel: number;
  insight: number;
  tech: number;
  influence: number;
  inventory: string[];
};
```

初始建议：

- `accessLevel = 1`
- `insight = 1`
- `tech = 1`
- `influence = 1`
- `inventory = ["damaged_access_chip"]`

### 5.3 Location

```ts
type LocationConfig = {
  id: string;
  name: string;
  region: "lower_ring" | "security" | "eco_dome" | "hangar" | "core";
  description: string;
  x: number;
  y: number;
  connectedLocationIds: string[];
  requiredFlags?: string[];
  requiredAccessLevel?: number;
  npcIds: string[];
  imageAssetId: string;
};
```

首版地点：

- `med_bay`：医疗舱，新手起点。
- `lower_market`：下层集市，黑市和居民冲突。
- `security_station`：安保站，门禁、监控和企业线索。
- `eco_dome`：生态穹顶，食物危机和异常植物。
- `hangar_port`：机库港，走私者和外部信号。
- `core_tower`：核心塔，最终抉择地点。

### 5.4 NPC

```ts
type NpcConfig = {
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
  allowedToolIds: string[];
  portraitAssetId: string;
};
```

首版 NPC：

- `lian`：下层医生，保护居民，初期引导玩家。
- `kline`：企业安保主管，维护秩序，隐瞒旧事故。
- `qixing`：黑市情报商，用情报换利益。
- `noa7`：损坏维护机器人，持有核心事故碎片。
- `mira`：反抗组织成员，倾向关闭中央 AI。
- `sol`：生态穹顶工程师，关注城市生存系统。
- `vega`：机库走私船长，掌握外部信号。
- `aurora`：中央 AI，最终对话对象。

### 5.5 Faction

```ts
type FactionConfig = {
  id: string;
  name: string;
  description: string;
  defaultReputation: number;
};
```

首版阵营：

- `corporate_order`：企业秩序派。
- `lower_residents`：下层居民。
- `autonomy_front`：自治阵线。

声望范围：`-100` 到 `100`。

## 6. 任务与结局

### 6.1 主线任务

主线名：`追踪曙光失联`

阶段：

1. 在医疗舱苏醒，与莉安对话，获得城市异常信息。
2. 在下层集市或安保站获得第一条事故线索。
3. 前往生态穹顶确认生存系统正在衰退。
4. 修复或读取 NOA-7 的记忆碎片。
5. 在机库港截获外部信号，发现中央 AI 可能不是唯一威胁。
6. 解锁核心塔。
7. 与中央 AI 对话并选择城市未来。

### 6.2 关键线索

- `clue_ai_lockdown`：中央 AI 主动封锁城市。
- `clue_corporate_coverup`：企业曾隐瞒殖民事故。
- `clue_external_signal`：星球外存在未知信号源。
- `clue_ecosystem_failure`：生态系统将在短期内崩溃。
- `clue_noa_memory`：NOA-7 记录了事故当天的维护日志。

### 6.3 结局

- `restore_order`：重启中央 AI，恢复秩序，个人自由受限。
- `human_autonomy`：关闭中央 AI，人类自治，城市系统风险上升。
- `hybrid_protocol`：建立人机共治协议，需要足够线索和多阵营信任。

`hybrid_protocol` 解锁条件建议：

- 至少获得 4 条关键线索。
- `lower_residents` 声望 >= 30。
- `corporate_order` 声望 >= 10。
- 与 `aurora` 完成最终对话。

## 7. 对话与 AI 规则

### 7.1 对话请求

```ts
type DialogueRequest = {
  gameStateSummary: string;
  currentLocation: LocationConfig;
  npc: NpcConfig;
  npcRuntimeState: NpcRuntimeState;
  recentMessages: DialogueMessage[];
  playerMessage: string;
};
```

### 7.2 对话响应

AI 必须返回结构化 JSON：

```ts
type DialogueResponse = {
  npcMessage: string;
  emotion: "neutral" | "suspicious" | "friendly" | "angry" | "afraid" | "resolved";
  memoryNote?: string;
  proposedTools: ProposedToolCall[];
};
```

### 7.3 工具调用

AI 只能“提议”工具调用，真正执行由规则层决定。

```ts
type ProposedToolCall =
  | { tool: "add_clue"; clueId: string; reason: string }
  | { tool: "change_reputation"; factionId: string; delta: number; reason: string }
  | { tool: "unlock_location"; locationId: string; reason: string }
  | { tool: "advance_quest"; questId: string; stage: number; reason: string }
  | { tool: "set_flag"; key: string; value: boolean | number | string; reason: string };
```

规则层要求：

- NPC 只能调用 `allowedToolIds` 中允许的工具。
- 声望单次变化建议限制在 `-10` 到 `+10`。
- 关键线索必须满足地点、NPC、任务阶段条件才可添加。
- 地点解锁必须满足前置线索或权限要求。
- AI 输出 JSON 解析失败时，显示降级回复，不执行工具。

### 7.4 NPC 记忆

MVP 不保存完整无限上下文，只保存：

- 最近 12 条对话。
- 每个 NPC 最多 10 条 `memoryNote`。
- 全局关键事件摘要。

```ts
type NpcRuntimeState = {
  trust: number;
  mood: string;
  memoryNotes: string[];
  hasMetPlayer: boolean;
};
```

## 8. 2D 地图规格

地图使用节点图：

- 地点节点固定坐标，范围 `0-100` 百分比坐标。
- 节点状态包括：锁定、可访问、当前地点、已调查、有事件。
- 节点连线根据 `connectedLocationIds` 渲染。
- 点击可访问节点后更新 `currentLocationId`。
- 进入地点后显示地点图、描述、NPC 列表、可调查对象和对话入口。

视觉要求：

- 科幻 UI，偏冷色金属与高对比霓虹点缀。
- 不做营销首页，进入游戏后第一屏就是地图 + 当前场景 + 对话。
- 不使用纯抽象背景；地点和 NPC 必须有具象图片。

## 9. image2 图片生成流程

### 9.1 资产策略

首版图片全部预生成，不在玩家游玩过程中实时生成。这样能降低成本、避免等待、便于人工筛选。

需要生成：

- 6 张地点图。
- 8 张 NPC 半身或头像图。
- 1 张主地图背景底图，可选。
- 3 张结局插图，可选。

### 9.2 资产命名

```txt
assets/generated/locations/med_bay.png
assets/generated/locations/lower_market.png
assets/generated/locations/security_station.png
assets/generated/locations/eco_dome.png
assets/generated/locations/hangar_port.png
assets/generated/locations/core_tower.png
assets/generated/npcs/lian.png
assets/generated/npcs/kline.png
assets/generated/npcs/qixing.png
assets/generated/npcs/noa7.png
assets/generated/npcs/mira.png
assets/generated/npcs/sol.png
assets/generated/npcs/vega.png
assets/generated/npcs/aurora.png
```

### 9.3 ImageProvider 接口

```ts
type ImageGenerationRequest = {
  model: "image2" | string;
  prompt: string;
  size: "1024x1024" | "1536x1024" | "1024x1536";
  outputPath: string;
};

interface ImageProvider {
  generate(request: ImageGenerationRequest): Promise<{ assetPath: string }>;
}
```

### 9.4 统一美术风格

统一风格关键词：

```txt
near-future hard sci-fi, abandoned orbital colony city, cinematic concept art,
grounded industrial design, holographic interfaces, worn metal, realistic lighting,
high detail, no fantasy elements, no cartoon style, no text, no logo
```

地点图建议尺寸：`1536x1024`。  
NPC 图建议尺寸：`1024x1536`。  
地图背景建议尺寸：`1536x1024`。

## 10. 存档

MVP 使用浏览器本地存档：

- `localStorage` 保存当前存档 JSON。
- 存档键：`aimud.save.v1`。
- 每次地图移动、任务推进、工具执行后自动保存。
- 提供“新游戏”和“继续游戏”按钮。

存档格式必须包含 `schemaVersion`：

```ts
type SaveFile = {
  schemaVersion: 1;
  savedAt: string;
  gameState: GameState;
};
```

## 11. UI 页面结构

主界面三栏布局：

- 左侧：2D 地图、地点节点、当前区域状态。
- 中间：当前地点图、地点描述、NPC/调查对象列表。
- 右侧：对话面板、玩家输入框、任务日志、关键线索。

移动端布局：

- 顶部地点信息。
- 中部对话。
- 底部 Tab：地图 / 任务 / 线索 / 状态。

关键交互：

- 点击 NPC 开始对话。
- 输入自然语言发送。
- AI 回复时显示短加载状态。
- 工具执行结果以系统消息显示，例如“获得线索：生态系统衰退”。
- 任务推进后任务日志即时更新。

## 12. 错误处理

- AI 请求失败：显示 NPC 暂时沉默或通讯干扰，不改变游戏状态。
- JSON 解析失败：显示纯文本回复，不执行工具。
- 工具校验失败：记录日志，不向玩家暴露内部错误。
- 存档损坏：提示开始新游戏，并保留损坏内容到 debug 日志。
- 图片缺失：使用同风格占位图，不阻塞游玩。

## 13. 测试与验收标准

### 13.1 单元测试

- 地点解锁条件正确。
- 声望变化范围限制正确。
- 工具调用权限校验正确。
- 任务阶段推进不可跳过非法阶段。
- 存档序列化和读取正确。

### 13.2 集成测试

- 玩家从医疗舱开始，能完成第一轮 NPC 对话。
- 对话触发 `add_clue` 后，线索面板更新。
- 获得指定线索后，核心塔可解锁。
- 最终对话能进入至少一个结局。
- AI 返回非法工具调用时，游戏状态不被修改。

### 13.3 手动验收

- 30 分钟内可以从开局推进到核心塔。
- 至少 3 个 NPC 对同一事件有不同立场。
- 玩家至少能通过两种路径获得核心塔入口。
- 地图、对话、任务日志不会出现明显信息不同步。
- 图片资产风格统一，且能明确识别地点/NPC。

## 14. 实施里程碑

### Milestone 1：静态可玩骨架

- React/Vite 项目初始化。
- 地图节点、地点面板、任务日志、线索面板。
- 使用静态 JSON 内容，不接 AI。
- 可从医疗舱移动到下层集市。

### Milestone 2：规则引擎

- 实现 `GameState`、工具执行器、任务推进、声望和线索。
- 完成本地存档。
- 用模拟 NPC 响应验证完整主线流程。

### Milestone 3：AI 对话接入

- 实现文本 AI 适配器。
- 实现 NPC prompt 和结构化 JSON 响应解析。
- 接入工具提议与规则层校验。
- 完成 8 个 NPC 基础人格和记忆。

### Milestone 4：image2 资产生成

- 编写 image2 prompt 清单。
- 生成并筛选地点图、NPC 图。
- 接入 UI 资产引用和缺失占位逻辑。

### Milestone 5：垂直切片打磨

- 完整主线、3 个结局、5 条关键线索。
- 错误处理、加载状态、移动端基础适配。
- 完成测试和手动验收。

## 15. 默认实现假设

- 首版按单机 Web 原型实现，不做账号和服务端持久化。
- AI Key 不写入前端仓库；正式接 AI 时使用本地 Node.js 代理。
- image2 只用于预生成静态图，不在游玩时实时生成。
- 规则层拥有最终世界状态修改权，AI 只能提出变更。
- 所有内容配置优先用 JSON，等玩法稳定后再考虑内容编辑器。
