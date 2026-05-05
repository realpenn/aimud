/**
 * 背景音乐播放器组件
 * 自动管理游戏中的背景音乐播放和切换
 */

import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useGameStore } from "../game/store";
import { getMusicTrack, getRecommendedMusic } from "../ai/musicAssets";

export function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTrack, setCurrentTrack] = useState<string>("exploration_theme");
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const { gameState } = useGameStore(
    useShallow((state) => ({
      gameState: state.gameState,
    })),
  );

  // 根据游戏状态推荐音乐
  useEffect(() => {
    const recommendedTrack = getRecommendedMusic({
      isDialogue: false, // 可以根据游戏状态调整
      isInCrisis: false,
    });

    if (recommendedTrack !== currentTrack) {
      setCurrentTrack(recommendedTrack);
    }
  }, [gameState, currentTrack]);

  // 处理音乐播放
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const track = getMusicTrack(currentTrack);
    if (!track) return;

    audio.src = `/assets/generated/music/${track.filename}`;
    audio.volume = track.volume;
    audio.loop = track.loop;

    if (isPlaying) {
      audio.play().catch((error) => {
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          setAutoplayBlocked(true);
          return;
        }
        console.warn("Failed to play background music:", error);
      });
    } else {
      audio.pause();
      setAutoplayBlocked(false);
    }

    return () => {
      audio.pause();
    };
  }, [currentTrack, isPlaying]);

  // Browsers block autoplay before user interaction; retry once user interacts.
  useEffect(() => {
    if (!autoplayBlocked || !isPlaying) return;

    const resumePlayback = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio
        .play()
        .then(() => {
          setAutoplayBlocked(false);
        })
        .catch(() => {
          // Keep silent for policy-blocked retries to avoid console noise.
        });
    };

    const options: AddEventListenerOptions = { once: true, passive: true };
    window.addEventListener("pointerdown", resumePlayback, options);
    window.addEventListener("keydown", resumePlayback, options);
    window.addEventListener("touchstart", resumePlayback, options);

    return () => {
      window.removeEventListener("pointerdown", resumePlayback);
      window.removeEventListener("keydown", resumePlayback);
      window.removeEventListener("touchstart", resumePlayback);
    };
  }, [autoplayBlocked, isPlaying]);

  return (
    <>
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="auto"
        onEnded={(e) => {
          if (!e.currentTarget.loop) {
            setCurrentTrack("exploration_theme");
          }
        }}
      />
      {/* 可选：添加音乐控制按钮 */}
      <style>{`
        .music-player-toggle {
          position: fixed;
          bottom: 20px;
          right: 20px;
          width: 48px;
          height: 48px;
          border-radius: 50%;
          background: rgba(31, 138, 180, 0.8);
          border: 1px solid rgba(138, 186, 231, 0.3);
          color: #f2fbff;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          z-index: 1000;
          transition: all 160ms ease;
        }
        .music-player-toggle:hover {
          background: rgba(31, 138, 180, 1);
          transform: scale(1.05);
        }
      `}</style>
    </>
  );
}
