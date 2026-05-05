# 《星环遗民》完成版实现指南

## 📋 项目状态

按照技术规格书，已完成以下内容：

### ✅ 已完成

1. **分层服务端架构** (`Milestone 3`)
   - `server/contentLoader.ts` - 静态内容加载
   - `server/toolExecutor.ts` - 工具执行和验证
   - `server/aiRoutes.ts` - AI相关路由分离
   - `server/index.ts` - 主服务器配置优化

2. **加强的DeepSeek集成**
   - 改进的 `npcPrompt.ts` - 更详细的NPC背景和动机说明
   - 更强的结构化输出约束
   - 精确的情感状态定义
   - 清晰的工具使用指南

3. **图片资产管理**
   - `src/ai/imageProvider.ts` - 统一的图片生成接口
   - `src/ai/imageAssets.ts` - 资产配置和提示词
   - 所有占位符图片已生成（SVG格式）
   - 支持image2/DALL-E 3集成

4. **完整集成测试**
   - `src/game/integration.test.ts` - 端到端测试套件
   - 覆盖完整游戏流程
   - 验证权限和规则约束

## 🚀 快速开始

### 环境设置

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env，添加 DEEPSEEK_API_KEY
```

### 本地开发

```bash
# 启动开发服务器（前端 + 后端）
npm run dev

# 分别启动
npm run dev:app    # 前端 (Vite) - localhost:5173
npm run dev:server # 后端 (Node) - localhost:8787
```

### 测试与构建

```bash
# 运行所有测试
npm test

# 构建生产版本
npm build

# 预览构建结果
npm preview
```

## 📁 架构

### 后端分层结构

```
server/
├── index.ts              # 主服务器、中间件、路由挂载
├── aiRoutes.ts           # /api/ai/* 路由处理
├── toolExecutor.ts       # 工具验证和执行
├── contentLoader.ts      # 游戏内容加载
└── imageProvider.ts      # 图片生成接口
```

### AI流程

```
Player Input
    ↓
[buildNpcPrompt] → 构建完整上下文 + 增强约束
    ↓
[DeepSeek API] → LLM 生成结构化响应
    ↓
[parseDialogueResponse] → JSON解析 + 降级处理
    ↓
[toolExecutor] → 验证工具权限 + 执行
    ↓
Game State Update → NPC响应 + 状态变化
```

## 🎨 图片资产

### 生成占位符
```bash
npx ts-node scripts/generateImages.ts --mock
```

### 使用image2生成真实资产
```bash
# 设置 DEEPSEEK_API_KEY 环境变量
DEEPSEEK_API_KEY=sk-xxx npx ts-node scripts/generateImages.ts
```

### 资产文件结构
```
src/assets/generated/
├── locations/       # 6张地点图 (1536x1024)
│   ├── med_bay.svg
│   ├── lower_market.svg
│   └── ...
├── npcs/            # 8张NPC头像 (1024x1536)
│   ├── lian.svg
│   ├── kline.svg
│   └── ...
├── ui/              # UI元素
└── endings/         # 结局插图 (1024x1024)
```

## 📝 NPC提示词改进

新的提示词系统包含：

1. **完整角色背景** - 性格、目标、恐惧、秘密
2. **信任等级判断** - 基于玩家声望
3. **工具使用指南** - 明确的约束和允许操作
4. **决策规则** - 情感变化、线索传递、任务推进
5. **输出格式严格要求** - 防止格式混乱

示例提示词片段：
```
【关键决策规则】
1. 根据信任等级决定合作意愿：
   - cautious（-10 以下）：拒绝合作，设置警报
   - friendly（-10 ~ 25）：分享表面信息
   - allied（25 ~ 55）：分享关键线索

2. 情感变化应该追踪玩家的选择和言辞：
   - suspicious：询问禁忌话题
   - friendly：帮助或认可NPC目标
   - angry：威胁或破坏利益
   - afraid：暴露秘密
   - resolved：完成核心目标
```

## 🧪 测试

### 运行所有测试
```bash
npm test
```

### 核心测试覆盖

- ✅ 游戏初始化
- ✅ NPC对话流程
- ✅ 工具执行和验证
- ✅ 任务进度追踪
- ✅ 声望系统
- ✅ 地点解锁条件
- ✅ 权限约束
- ✅ JSON解析和降级

## 🛠 API 端点

### 健康检查
```bash
GET /api/health
GET /api/ai/health
```

### NPC对话
```bash
POST /api/ai/dialogue
Content-Type: application/json

{
  "request": {
    "gameStateSummary": "...",
    "currentLocation": {...},
    "npc": {...},
    "npcRuntimeState": {...},
    "recentMessages": [...],
    "playerMessage": "..."
  },
  "state": {...}
}
```

响应：
```json
{
  "response": {
    "npcMessage": "...",
    "emotion": "neutral|suspicious|friendly|angry|afraid|resolved",
    "memoryNote": "...",
    "proposedTools": [...]
  },
  "raw": "...",
  "degraded": false
}
```

### 工具执行
```bash
POST /api/ai/execute-tools
Content-Type: application/json

{
  "state": {...},
  "proposals": [
    {
      "npcId": "lian",
      "tool": {"tool": "add_clue", "clueId": "...", "reason": "..."}
    }
  ]
}
```

## 📊 30-60分钟完整流程

### 推荐游玩路径

1. **医疗舱** (5分钟)
   - 与莉安对话，了解封锁情况
   - 获得首条线索：`clue_ai_lockdown`

2. **下层集市** (10分钟)
   - 与柒星或克莱恩对话
   - 获得企业掩盖线索：`clue_corporate_coverup`
   - 解锁生态穹顶

3. **生态穹顶** (10分钟)
   - 与索尔对话
   - 确认生态系统衰退
   - 遇到NOA-7，获得维护记录

4. **机库港** (10分钟)
   - 与维伽对话
   - 获得外部信号线索

5. **核心塔** (15-20分钟)
   - 收集足够线索和声望
   - 与中央AI对话
   - **3个结局之一**：
     - 恢复秩序：重启中央AI
     - 人类自治：关闭中央AI
     - 混合协议：人机共治

## 🔄 未来扩展空间

当前架构支持：
- [ ] 多人在线模式（MCP协议可扩展）
- [ ] 更多NPC和地点
- [ ] 动态剧情分支
- [ ] 真实图片资产（image2集成就绪）
- [ ] 更复杂的任务系统
- [ ] 物品和道具系统
- [ ] 时间系统

## 📚 技术栈

- **前端**: React 19 + TypeScript + Vite + Zustand
- **后端**: Node.js + Express + TypeScript
- **测试**: Vitest + @testing-library
- **AI**: DeepSeek deepseek-v4-flash
- **图片**: image2/DALL-E 3（集成就绪）

## 💡 关键设计决策

1. **分层验证** - AI只能"提议"工具，真正执行由规则层决定
2. **降级处理** - JSON解析失败时提供合理的降级回复
3. **权限模型** - 每个NPC有明确的`allowedToolIds`
4. **局部缓存** - 内容只加载一次，提高性能
5. **结构化约束** - 提示词中明确定义输出格式，减少解析错误

## 📞 调试

### 启用详细日志
```bash
DEBUG=* npm run dev
```

### 检查AI代理健康状态
```bash
curl http://localhost:8787/api/ai/health
```

### 测试对话端点
```bash
curl -X POST http://localhost:8787/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -d @test-dialogue.json
```

---

**版本**: 0.1.0 (完成版候选)  
**最后更新**: 2026年4月  
**规格书**: 见 TECHNICAL_SPEC.md
