import { defaultStory } from "./content";
import { validateStoryPackage } from "./story";

describe("story package validation", () => {
  it("accepts the migrated built-in story", () => {
    expect(validateStoryPackage(defaultStory).ok).toBe(true);
  });

  it("rejects missing start location references", () => {
    const invalid = { ...defaultStory, startLocationId: "missing" };
    const result = validateStoryPackage(invalid);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join("; ")).toContain("startLocationId");
  });

  it("rejects duplicate ids", () => {
    const invalid = { ...defaultStory, clues: [defaultStory.clues[0], defaultStory.clues[0]] };
    const result = validateStoryPackage(invalid);
    expect(result.ok).toBe(false);
  });
});
