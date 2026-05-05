import { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { getQuestStageText } from "../game/selectors";
import { getEndingSummary, useGameStore } from "../game/store";

export function FloatingHud() {
  const [expanded, setExpanded] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const lastSignatureRef = useRef<string>("");

  const { story, gameState, banner, dismissBanner } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      gameState: state.gameState,
      banner: state.banner,
      dismissBanner: state.dismissBanner,
    })),
  );

  const clues = useMemo(
    () => story.clues.filter((clue) => gameState.clues[clue.id]?.discovered),
    [story.clues, gameState.clues],
  );

  const systemMessages = useMemo(
    () =>
      gameState.dialogueHistory
        .filter((message) => message.speaker === "system")
        .slice(-4)
        .reverse(),
    [gameState.dialogueHistory],
  );

  const endingSummary = getEndingSummary(story, gameState.endingUnlocked);
  const activeQuest = story.quests.find((quest) => quest.id === gameState.activeQuestId) ?? story.quests[0];
  const activeRuntime = activeQuest ? gameState.quests[activeQuest.id] : undefined;

  const snapshotSignature = [
    gameState.player.accessLevel,
    gameState.player.insight,
    gameState.player.tech,
    gameState.player.influence,
    activeRuntime?.stage ?? 0,
    clues.length,
    clues[clues.length - 1]?.id ?? "none",
    systemMessages[0]?.id ?? "none",
    banner ?? "none",
  ].join("|");

  useEffect(() => {
    if (!lastSignatureRef.current) {
      lastSignatureRef.current = snapshotSignature;
      return;
    }
    if (lastSignatureRef.current !== snapshotSignature) {
      if (!expanded) setHasUnread(true);
      lastSignatureRef.current = snapshotSignature;
    }
  }, [expanded, snapshotSignature]);

  function toggleExpanded() {
    setExpanded((prev) => {
      const next = !prev;
      if (next) setHasUnread(false);
      return next;
    });
  }

  return (
    <>
      <button className="hud-fab" type="button" onClick={toggleExpanded} aria-expanded={expanded} aria-controls="floating-hud-panel">
        信息
        {hasUnread ? <span className="hud-fab-dot" aria-label="有更新" /> : null}
      </button>

      {expanded ? (
        <aside id="floating-hud-panel" className="floating-hud-panel">
          <header className="floating-hud-header">
            <p className="eyebrow">状态总览</p>
            <button type="button" className="secondary" onClick={toggleExpanded}>收起</button>
          </header>

          <section className="floating-hud-section">
            <h3>玩家状态 · {gameState.player.name}</h3>
            <div className="status-chip-row">
              <span>权限 {gameState.player.accessLevel}</span>
              <span>洞察 {gameState.player.insight}</span>
              <span>技术 {gameState.player.tech}</span>
              <span>影响 {gameState.player.influence}</span>
              {story.factions.map((faction) => (
                <span key={faction.id}>{faction.name} {gameState.factions[faction.id]?.reputation ?? faction.defaultReputation}</span>
              ))}
            </div>
          </section>

          <section className="floating-hud-section">
            <h3>{activeQuest?.name ?? "任务"} · 阶段 {(activeRuntime?.stage ?? 0) + 1}</h3>
            <p>{getQuestStageText(story, gameState)}</p>
          </section>

          <section className="floating-hud-section">
            <h3>关键线索 · {clues.length} / {story.clues.length}</h3>
            <p>{clues.length ? clues[clues.length - 1]?.title : "尚未获得关键线索"}</p>
          </section>

          <section className="floating-hud-section">
            <h3>线索档案</h3>
            <div className="system-feed-list">
              {clues.length ? (
                clues.slice(-6).reverse().map((clue) => (
                  <p key={clue.id} className="system-feed-item">{clue.title}</p>
                ))
              ) : (
                <p className="system-feed-item">暂无可查阅线索。</p>
              )}
            </div>
          </section>

          <section className="floating-hud-section">
            <h3>结局状态</h3>
            <p>{gameState.endingUnlocked ? story.endings.find((item) => item.id === gameState.endingUnlocked)?.name ?? gameState.endingUnlocked : "未解锁"}</p>
            <p>{endingSummary ?? "完成关键任务后将在此显示结局。"}</p>
          </section>

          <section className="floating-hud-section">
            <h3>系统动态</h3>
            <div className="system-feed-list">
              {systemMessages.length ? (
                systemMessages.map((message) => (
                  <p key={message.id} className="system-feed-item">{message.text}</p>
                ))
              ) : (
                <p className="system-feed-item">暂无系统动态。</p>
              )}
            </div>
          </section>

          {banner ? (
            <button className="banner" onClick={dismissBanner} type="button">{banner}</button>
          ) : null}
        </aside>
      ) : null}
    </>
  );
}
