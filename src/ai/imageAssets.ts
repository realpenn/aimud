/**
 * Image Asset Configuration
 * 
 * Defines all image assets needed for the game:
 * - Locations: 6 images (1536x1024)
 * - NPCs: 8 images (1024x1536)
 */

export interface ImageAssetConfig {
  id: string;
  filename: string;
  prompt: string;
  size: "1024x1024" | "1536x1024" | "1024x1536";
  category: "location" | "npc" | "other";
}

const baseStyle = `near-future hard sci-fi, abandoned orbital colony city, cinematic concept art,
grounded industrial design, holographic interfaces, worn metal, realistic lighting,
high detail, no fantasy elements, no cartoon style, no text, no logo`;

export const imageAssets: ImageAssetConfig[] = [
  // === LOCATIONS (1536x1024) ===
  {
    id: "loc_med_bay",
    filename: "locations/med_bay.png",
    prompt: `${baseStyle}, damaged orbital colony med bay, cryo pod just opened, sterile white light, emergency cables`,
    size: "1536x1024",
    category: "location",
  },
  {
    id: "loc_lower_market",
    filename: "locations/lower_market.png",
    prompt: `${baseStyle}, crowded lower-ring black market corridor, improvised neon, exposed pipes, tense residents, orbital habitat decay`,
    size: "1536x1024",
    category: "location",
  },
  {
    id: "loc_security_station",
    filename: "locations/security_station.png",
    prompt: `${baseStyle}, corporate security checkpoint, surveillance wall, steel blast doors, cold blue lighting`,
    size: "1536x1024",
    category: "location",
  },
  {
    id: "loc_eco_dome",
    filename: "locations/eco_dome.png",
    prompt: `${baseStyle}, failing ecological dome, hydroponics under flickering grow lights, leaking nutrient lines, realistic plant stress`,
    size: "1536x1024",
    category: "location",
  },
  {
    id: "loc_hangar_port",
    filename: "locations/hangar_port.png",
    prompt: `${baseStyle}, semi-depressurized hangar with patched smuggling ships, docking gantries, deep-space receiver arrays`,
    size: "1536x1024",
    category: "location",
  },
  {
    id: "loc_core_tower",
    filename: "locations/core_tower.png",
    prompt: `${baseStyle}, towering central AI chamber, orbital city spine, colossal data core, restrained cinematic lighting`,
    size: "1536x1024",
    category: "location",
  },

  // === NPCs (1024x1536) ===
  {
    id: "npc_lian",
    filename: "npcs/lian.png",
    prompt: `${baseStyle}, orbital colony doctor, practical medical coat, tired but focused, grounded hard sci-fi portrait`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_kline",
    filename: "npcs/kline.png",
    prompt: `${baseStyle}, corporate security chief, severe posture, tactical uniform, hard sci-fi realism`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_qixing",
    filename: "npcs/qixing.png",
    prompt: `${baseStyle}, black market information broker, layered scavenged fashion, alert expression, orbital undercity portrait`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_noa7",
    filename: "npcs/noa7.png",
    prompt: `${baseStyle}, damaged maintenance robot, exposed chassis, weathered utility design, realistic mechanical portrait`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_mira",
    filename: "npcs/mira.png",
    prompt: `${baseStyle}, resistance operative, lean silhouette, improvised gear, distrustful expression`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_sol",
    filename: "npcs/sol.png",
    prompt: `${baseStyle}, ecological dome engineer, work suit with plant lab details, exhausted but analytical`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_vega",
    filename: "npcs/vega.png",
    prompt: `${baseStyle}, smuggler captain, patched flight jacket, confident guarded expression, hangar lighting`,
    size: "1024x1536",
    category: "npc",
  },
  {
    id: "npc_aurora",
    filename: "npcs/aurora.png",
    prompt: `${baseStyle}, embodied central AI avatar, restrained synthetic elegance, luminous circuitry`,
    size: "1024x1536",
    category: "npc",
  },

  // === OPTIONAL ASSETS ===
  {
    id: "bg_map",
    filename: "ui/map_background.png",
    prompt: `${baseStyle}, 2D map diagram of orbital colony, nodes connected by lines, top-down perspective, technical schematic`,
    size: "1536x1024",
    category: "other",
  },
  {
    id: "ending_restore",
    filename: "endings/restore_order.png",
    prompt: `${baseStyle}, rebooted central AI, holographic interface, restored order, cold light, humanity under management`,
    size: "1024x1024",
    category: "other",
  },
  {
    id: "ending_autonomy",
    filename: "endings/human_autonomy.png",
    prompt: `${baseStyle}, humans taking control, city systems unstable, flickering lights, human determination`,
    size: "1024x1024",
    category: "other",
  },
  {
    id: "ending_hybrid",
    filename: "endings/hybrid_protocol.png",
    prompt: `${baseStyle}, human-AI cooperation, balanced lighting, both parties present, shared control interface`,
    size: "1024x1024",
    category: "other",
  },
];

/**
 * Get location image assets
 */
export function getLocationAssets(): ImageAssetConfig[] {
  return imageAssets.filter((a) => a.category === "location");
}

/**
 * Get NPC image assets
 */
export function getNpcAssets(): ImageAssetConfig[] {
  return imageAssets.filter((a) => a.category === "npc");
}

/**
 * Get asset by ID
 */
export function getAssetById(id: string): ImageAssetConfig | undefined {
  return imageAssets.find((a) => a.id === id);
}
