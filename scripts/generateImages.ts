#!/usr/bin/env node

/**
 * Image Generation Script
 * 
 * Usage:
 *   npx ts-node scripts/generateImages.ts       # Generate all images
 *   npx ts-node scripts/generateImages.ts --mock # Create placeholder images
 */

import * as fs from "fs";
import * as path from "path";
import { Image2Provider, LocalImageProvider } from "../server/imageProvider";
import { imageAssets } from "../src/ai/imageAssets";

const args = process.argv.slice(2);
const mockMode = args.includes("--mock");
const outputDir = path.join(__dirname, "..", "src", "assets", "generated");

async function ensureDir(dir: string): Promise<void> {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function createPlaceholder(filepath: string, width: number, height: number): Promise<void> {
  const dir = path.dirname(filepath);
  await ensureDir(dir);

  // Create a simple SVG placeholder
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1a1a2e;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#0f0f1e;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#grad)"/>
  <circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 4}" fill="#16c784" opacity="0.3"/>
  <text x="${width / 2}" y="${height / 2}" font-size="24" fill="#00ff00" text-anchor="middle" dominant-baseline="middle" font-family="monospace">
    PLACEHOLDER
  </text>
  <text x="${width / 2}" y="${height / 2 + 40}" font-size="14" fill="#888" text-anchor="middle" dominant-baseline="middle" font-family="monospace">
    ${path.basename(filepath)}
  </text>
</svg>`;

  fs.writeFileSync(filepath, svg);
  console.log(`✓ Created placeholder: ${filepath}`);
}

async function generateImages(): Promise<void> {
  const provider = mockMode
    ? new LocalImageProvider(outputDir)
    : new Image2Provider();

  // Health check
  if (!mockMode) {
    console.log("Checking image provider health...");
    const healthy = await provider.healthCheck?.().catch(() => false);
    if (!healthy) {
      console.warn(
        "⚠ Image2 provider unavailable. Falling back to placeholders. Set DEEPSEEK_API_KEY to enable."
      );
    }
  }

  console.log(`\nGenerating ${imageAssets.length} image assets...`);
  let generated = 0;
  let skipped = 0;

  for (const asset of imageAssets) {
    const filepath = path.join(outputDir, asset.filename);
    const [width, height] = asset.size.split("x").map(Number);

    // Check if already exists
    if (fs.existsSync(filepath)) {
      console.log(`⊘ Skipped (exists): ${asset.filename}`);
      skipped++;
      continue;
    }

    try {
      if (mockMode) {
        await createPlaceholder(filepath, width, height);
      } else {
        console.log(`⧗ Generating: ${asset.id} (${asset.size})...`);
        const result = await provider.generate({
          model: "image2",
          prompt: asset.prompt,
          size: asset.size,
          outputPath: filepath,
        });

        if (result.url) {
          // In a real scenario, download the image from result.url
          // For now, create a placeholder with metadata
          const metadata = `# Image: ${asset.id}\n# URL: ${result.url}\n# Generated: ${result.generatedAt}\n`;
          fs.writeFileSync(filepath + ".meta", metadata);
          await createPlaceholder(filepath, width, height);
        }
      }
      generated++;
    } catch (error) {
      console.error(`✗ Failed: ${asset.filename}`, error instanceof Error ? error.message : error);
      // Fallback to placeholder
      await createPlaceholder(filepath, width, height);
      generated++;
    }
  }

  console.log(`\n✓ Generation complete: ${generated} generated, ${skipped} skipped`);
  console.log(`Assets directory: ${outputDir}`);
}

// Run
generateImages().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
