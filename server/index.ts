/**
 * Main AI Proxy Server
 * 
 * Layered architecture:
 * - server/index.ts: HTTP server setup and middleware
 * - server/aiRoutes.ts: AI-related endpoints
 * - server/contentLoader.ts: Static content loading
 * - server/toolExecutor.ts: Tool validation and execution
 * - server/imageProvider.ts: Image asset management (TODO)
 */

import "dotenv/config";
import cors from "cors";
import express from "express";
import { createAiRoutes } from "./aiRoutes";
import { createStoryRoutes } from "./storyRoutes";

const app = express();
const port = Number(process.env.AI_PROXY_PORT ?? 8787);

// Middleware
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Logging middleware
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Mount modular routes
app.use("/api/ai", createAiRoutes());
app.use("/api/stories", createStoryRoutes());

// Health check endpoint (backward compatibility)
app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    model: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
    reasoning: process.env.DEEPSEEK_THINKING_MODE ?? "disabled",
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((_request, response) => {
  response.status(404).json({
    error: "Endpoint not found",
    available: ["/api/health", "/api/stories", "/api/ai/health", "/api/ai/dialogue", "/api/ai/player-suggestions"],
  });
});

// Error handler
app.use((err: unknown, _req: express.Request, res: express.Response) => {
  console.error("Server error:", err);
  res.status(500).json({
    error: err instanceof Error ? err.message : "Internal server error",
    timestamp: new Date().toISOString(),
  });
});

app.listen(port, () => {
  console.log(`🚀 AI proxy listening on http://localhost:${port}`);
  console.log(`   DeepSeek Model: ${process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash"}`);
  console.log(`   Thinking Mode: ${process.env.DEEPSEEK_THINKING_MODE ?? "disabled"}`);
});
