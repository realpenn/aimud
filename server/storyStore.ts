import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";
import { defaultStory } from "../src/game/content";
import { createInitialGameState } from "../src/game/state";
import { makeStoryId, validateStoryPackage } from "../src/game/story";
import type { GameState, SaveFile, StoryPackage, StorySummary } from "../src/game/types";

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirPath = path.dirname(currentFilePath);
const rootDir = path.join(currentDirPath, "..");
const storiesDir = path.join(rootDir, "data", "stories");
const savesDir = path.join(rootDir, "data", "saves");

async function ensureDirs(): Promise<void> {
  await fs.mkdir(storiesDir, { recursive: true });
  await fs.mkdir(savesDir, { recursive: true });
  const seedPath = storyPath(defaultStory.id);
  try {
    await fs.access(seedPath);
  } catch {
    await writeJson(seedPath, defaultStory);
  }
}

function storyPath(storyId: string): string {
  return path.join(storiesDir, `${storyId}.json`);
}

function savePath(storyId: string): string {
  return path.join(savesDir, `${storyId}.json`);
}

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await fs.readFile(filePath, "utf-8")) as T;
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf-8");
}

export async function listStories(): Promise<StorySummary[]> {
  await ensureDirs();
  const files = (await fs.readdir(storiesDir)).filter((file) => file.endsWith(".json"));
  const stories = await Promise.all(files.map((file) => readStory(path.basename(file, ".json"))));
  const summaries = await Promise.all(
    stories.map(async (story) => {
      const save = await readSave(story.id);
      const currentLocationName = save
        ? story.locations.find((location) => location.id === save.gameState.currentLocationId)?.name
        : undefined;
      const activeQuestName = save
        ? story.quests.find((quest) => quest.id === save.gameState.activeQuestId)?.name
        : undefined;
      return {
        id: story.id,
        title: story.title,
        description: story.description,
        createdAt: story.createdAt,
        updatedAt: story.updatedAt,
        sourcePrompt: story.sourcePrompt,
        hasSave: Boolean(save),
        currentLocationName,
        activeQuestName,
        savedAt: save?.savedAt,
      };
    }),
  );
  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readStory(storyId: string): Promise<StoryPackage> {
  await ensureDirs();
  const candidate = await readJson<unknown>(storyPath(storyId));
  const validated = validateStoryPackage(candidate);
  if (!validated.ok) throw new Error(`Invalid story ${storyId}: ${validated.errors.join("; ")}`);
  return validated.story;
}

export async function saveStory(story: StoryPackage): Promise<StoryPackage> {
  await ensureDirs();
  const validated = validateStoryPackage(story);
  if (!validated.ok) throw new Error(validated.errors.join("; "));
  await writeJson(storyPath(validated.story.id), validated.story);
  return validated.story;
}

export async function updateStory(storyId: string, patch: { title?: string; description?: string }): Promise<StoryPackage> {
  const story = await readStory(storyId);
  const next = {
    ...story,
    title: patch.title?.trim() || story.title,
    description: patch.description?.trim() || story.description,
    updatedAt: new Date().toISOString(),
  };
  return saveStory(next);
}

export async function duplicateStory(storyId: string): Promise<StoryPackage> {
  const story = await readStory(storyId);
  const now = new Date().toISOString();
  let nextId = `${makeStoryId(story.title)}-copy`;
  let suffix = 2;
  while (await storyExists(nextId)) nextId = `${makeStoryId(story.title)}-copy-${suffix++}`;
  return saveStory({
    ...story,
    id: nextId,
    title: `${story.title} 副本`,
    createdAt: now,
    updatedAt: now,
  });
}

export async function deleteStory(storyId: string): Promise<void> {
  await ensureDirs();
  const stories = await listStories();
  if (stories.length <= 1) throw new Error("Cannot delete the last story");
  await fs.rm(storyPath(storyId), { force: true });
  await deleteSave(storyId);
}

async function storyExists(storyId: string): Promise<boolean> {
  try {
    await fs.access(storyPath(storyId));
    return true;
  } catch {
    return false;
  }
}

export async function readSave(storyId: string): Promise<SaveFile | undefined> {
  await ensureDirs();
  try {
    const save = await readJson<SaveFile>(savePath(storyId));
    return save.schemaVersion === 2 && save.gameState ? save : undefined;
  } catch {
    return undefined;
  }
}

export async function writeSave(storyId: string, gameState: GameState): Promise<SaveFile> {
  await ensureDirs();
  const save: SaveFile = {
    schemaVersion: 2,
    savedAt: new Date().toISOString(),
    gameState: { ...gameState, storyId },
  };
  await writeJson(savePath(storyId), save);
  return save;
}

export async function deleteSave(storyId: string): Promise<void> {
  await ensureDirs();
  await fs.rm(savePath(storyId), { force: true });
}

export async function createInitialSave(story: StoryPackage): Promise<SaveFile> {
  return writeSave(story.id, createInitialGameState(story));
}
