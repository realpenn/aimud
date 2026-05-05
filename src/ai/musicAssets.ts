/**
 * 音乐资源配置
 * 管理游戏中的所有背景音乐和音效
 */

export interface MusicTrack {
  id: string;
  filename: string;
  name: string;
  description: string;
  mood: "exploration" | "tension" | "dialogue" | "escape";
  volume: number; // 0-1
  loop: boolean;
  duration?: number; // 秒
}

/**
 * 游戏背景音乐轨道
 */
export const musicTracks: Record<string, MusicTrack> = {
  exploration_theme: {
    id: "exploration_theme",
    filename: "exploration_theme.mp3",
    name: "探索主题",
    description: "神秘的轨道殖民地探索音乐，缓慢而沉思",
    mood: "exploration",
    volume: 0.6,
    loop: true,
  },
  tension_theme: {
    id: "tension_theme",
    filename: "tension_theme.mp3",
    name: "紧张主题",
    description: "危机与紧张的电子音乐，渐进式构建压力",
    mood: "tension",
    volume: 0.65,
    loop: true,
  },
  dialogue_theme: {
    id: "dialogue_theme",
    filename: "dialogue_theme.mp3",
    name: "对话主题",
    description: "平静而外交性的环境音乐，适合字符互动",
    mood: "dialogue",
    volume: 0.5,
    loop: true,
  },
  escape_theme: {
    id: "escape_theme",
    filename: "escape_theme.mp3",
    name: "逃脱主题",
    description: "胜利与行动主题，戏剧性的逃脱音乐",
    mood: "escape",
    volume: 0.7,
    loop: false,
  },
};

/**
 * 根据游戏状态获取推荐的背景音乐
 */
export function getRecommendedMusic(gameState?: {
  currentQuestStage?: number;
  isInCrisis?: boolean;
  isDialogue?: boolean;
}): string {
  if (!gameState) {
    return "exploration_theme";
  }

  if (gameState.isInCrisis) {
    return "tension_theme";
  }

  if (gameState.isDialogue) {
    return "dialogue_theme";
  }

  return "exploration_theme";
}

/**
 * 获取指定音乐轨道
 */
export function getMusicTrack(id: string): MusicTrack | undefined {
  return musicTracks[id];
}

/**
 * 获取所有音乐轨道
 */
export function getAllMusicTracks(): MusicTrack[] {
  return Object.values(musicTracks);
}
