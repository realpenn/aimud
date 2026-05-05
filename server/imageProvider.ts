/**
 * Image Provider Server Implementation
 * 
 * Handles image asset generation and management.
 * Provides unified interface for image generation services (image2, etc).
 */

import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  ImageProvider,
} from "../src/ai/imageProvider";

/**
 * Image2/DALL-E style provider implementation
 */
export class Image2Provider implements ImageProvider {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey?: string, baseUrl?: string) {
    this.apiKey = apiKey || process.env.DEEPSEEK_API_KEY || "";
    this.baseUrl = baseUrl || process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com";
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) return false;
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    if (!this.apiKey) {
      throw new Error("Image2 API key not configured");
    }

    const [width, height] = request.size.split("x").map(Number);

    const generateRequest = {
      model: request.model || "image2",
      prompt: request.prompt,
      size: `${width}x${height}`,
      response_format: "url",
    };

    const response = await fetch(`${this.baseUrl}/images/generations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(generateRequest),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Image generation failed: ${error}`);
    }

    const result = (await response.json()) as Record<
      string,
      Array<Record<string, string>>
    >;
    const imageUrl = (result.data?.[0] as Record<string, string>)?.url;

    if (!imageUrl) {
      throw new Error("No image URL in response");
    }

    return {
      assetPath: request.outputPath,
      url: imageUrl,
      generatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Local/Mock image provider for development
 * Stores placeholder or pre-generated images
 */
export class LocalImageProvider implements ImageProvider {
  private assetsDir: string;

  constructor(assetsDir: string = "./src/assets/generated") {
    this.assetsDir = assetsDir;
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }

  async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
    // For development, just return the path as-is
    // In production, this could handle caching or fallback behavior
    return {
      assetPath: request.outputPath,
      generatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Get default image provider based on environment
 */
export function getImageProvider(): ImageProvider {
  const provider = process.env.IMAGE_PROVIDER || "local";

  if (provider === "image2") {
    return new Image2Provider();
  }

  return new LocalImageProvider();
}
