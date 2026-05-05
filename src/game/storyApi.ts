import { defaultStory } from "./content";
import { validateStoryPackage } from "./story";
import type { StoryPackage, StorySummary } from "./types";

export async function fetchStories(): Promise<StorySummary[]> {
  const response = await fetch("/api/stories");
  if (!response.ok) throw new Error(`Failed to load stories: ${response.status}`);
  return (await response.json()) as StorySummary[];
}

export async function fetchStory(storyId: string): Promise<StoryPackage> {
  const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}`);
  if (!response.ok) throw new Error(`Failed to load story: ${response.status}`);
  const candidate = await response.json();
  const validated = validateStoryPackage(candidate);
  if (!validated.ok) throw new Error(validated.errors.join("; "));
  return validated.story;
}

export async function generateStory(prompt: string): Promise<StoryPackage> {
  const response = await fetch("/api/stories/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error ?? `Failed to generate story: ${response.status}`);
  }
  return (await response.json()) as StoryPackage;
}

export async function patchStory(storyId: string, patch: { title?: string; description?: string }): Promise<StoryPackage> {
  const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!response.ok) throw new Error(`Failed to update story: ${response.status}`);
  return (await response.json()) as StoryPackage;
}

export async function duplicateStory(storyId: string): Promise<StoryPackage> {
  const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}/duplicate`, { method: "POST" });
  if (!response.ok) throw new Error(`Failed to duplicate story: ${response.status}`);
  return (await response.json()) as StoryPackage;
}

export async function deleteStory(storyId: string): Promise<void> {
  const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}`, { method: "DELETE" });
  if (!response.ok) throw new Error(`Failed to delete story: ${response.status}`);
}

export function fallbackStorySummary(): StorySummary {
  return {
    id: defaultStory.id,
    title: defaultStory.title,
    description: defaultStory.description,
    createdAt: defaultStory.createdAt,
    updatedAt: defaultStory.updatedAt,
    sourcePrompt: defaultStory.sourcePrompt,
    hasSave: false,
  };
}
