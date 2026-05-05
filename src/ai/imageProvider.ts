/**
 * Image Provider Types and Interfaces
 * 
 * Implementation: server/imageProvider.ts
 * This file contains only type definitions for frontend
 */

export type ImageSize = "1024x1024" | "1536x1024" | "1024x1536";

export interface ImageGenerationRequest {
  model: "image2" | string;
  prompt: string;
  size: ImageSize;
  outputPath: string;
}

export interface ImageGenerationResult {
  assetPath: string;
  url?: string;
  generatedAt?: string;
}

export interface ImageProvider {
  generate(request: ImageGenerationRequest): Promise<ImageGenerationResult>;
  healthCheck?(): Promise<boolean>;
}
