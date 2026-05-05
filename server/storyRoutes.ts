import { Router } from "express";
import { createInitialGameState } from "../src/game/state";
import type { GameState } from "../src/game/types";
import { generateStoryPackage } from "./storyGenerator";
import {
  createInitialSave,
  deleteSave,
  deleteStory,
  duplicateStory,
  listStories,
  readSave,
  readStory,
  saveStory,
  updateStory,
  writeSave,
} from "./storyStore";

export function createStoryRoutes() {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.json(await listStories());
  });

  router.post("/generate", async (request, response) => {
    const prompt = String((request.body as { prompt?: unknown }).prompt ?? "").trim();
    if (!prompt) {
      response.status(400).json({ error: "prompt is required" });
      return;
    }
    try {
      const story = await saveStory(await generateStoryPackage(prompt));
      await createInitialSave(story);
      response.json(story);
    } catch (error) {
      response.status(422).json({ error: error instanceof Error ? error.message : "Story generation failed" });
    }
  });

  router.get("/:id", async (request, response) => {
    try {
      response.json(await readStory(request.params.id));
    } catch {
      response.status(404).json({ error: "Story not found" });
    }
  });

  router.patch("/:id", async (request, response) => {
    try {
      response.json(await updateStory(request.params.id, request.body as { title?: string; description?: string }));
    } catch (error) {
      response.status(400).json({ error: error instanceof Error ? error.message : "Update failed" });
    }
  });

  router.post("/:id/duplicate", async (request, response) => {
    try {
      response.json(await duplicateStory(request.params.id));
    } catch (error) {
      response.status(400).json({ error: error instanceof Error ? error.message : "Duplicate failed" });
    }
  });

  router.delete("/:id", async (request, response) => {
    try {
      await deleteStory(request.params.id);
      response.json({ ok: true });
    } catch (error) {
      response.status(400).json({ error: error instanceof Error ? error.message : "Delete failed" });
    }
  });

  router.get("/:id/save", async (request, response) => {
    const save = await readSave(request.params.id);
    if (!save) {
      response.status(404).json({ error: "Save not found" });
      return;
    }
    response.json(save);
  });

  router.put("/:id/save", async (request, response) => {
    const gameState = (request.body as { gameState?: GameState }).gameState;
    if (!gameState) {
      response.status(400).json({ error: "gameState is required" });
      return;
    }
    response.json(await writeSave(request.params.id, gameState));
  });

  router.delete("/:id/save", async (request, response) => {
    await deleteSave(request.params.id);
    try {
      const story = await readStory(request.params.id);
      response.json(await writeSave(request.params.id, createInitialGameState(story)));
    } catch {
      response.json({ ok: true });
    }
  });

  return router;
}
