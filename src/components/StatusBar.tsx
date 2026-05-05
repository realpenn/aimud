import { useShallow } from "zustand/react/shallow";
import { getQuestStageText } from "../game/selectors";
import { useGameStore } from "../game/store";

export function StatusBar() {
  const { story, gameState, banner, dismissBanner } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      gameState: state.gameState,
      banner: state.banner,
      dismissBanner: state.dismissBanner,
    })),
  );

  const clues = story.clues.filter((clue) => gameState.clues[clue.id]?.discovered);
  const systemMessages = gameState.dialogueHistory.filter((message) => message.speaker === "system").slice(-3).reverse();
  const activeQuest = story.quests.find((quest) => quest.id === gameState.activeQuestId) ?? story.quests[0];
  const activeRuntime = activeQuest ? gameState.quests[activeQuest.id] : undefined;

  return (
    <section className="panel status-bar">
      <div className="status-overview-grid">
        <article className="status-overview-card player-overview-card">
          <p className="eyebrow">Player</p>
          <h2>{gameState.player.name}</h2>
          <div className="status-chip-row">
            <span>Access {gameState.player.accessLevel}</span>
            <span>Insight {gameState.player.insight}</span>
            <span>Tech {gameState.player.tech}</span>
            <span>Influence {gameState.player.influence}</span>
            {story.factions.slice(0, 3).map((faction) => (
              <span key={faction.id}>{faction.name} {gameState.factions[faction.id]?.reputation ?? faction.defaultReputation}</span>
            ))}
          </div>
        </article>

        <article className="status-overview-card">
          <div className="panel-header">
            <p className="eyebrow">{activeQuest?.name ?? "Quest"}</p>
            <span className="region-pill">Stage {(activeRuntime?.stage ?? 0) + 1}</span>
          </div>
          <p className="status-summary">{getQuestStageText(story, gameState)}</p>
        </article>

        <article className="status-overview-card">
          <div className="panel-header">
            <p className="eyebrow">Clues</p>
            <span className="region-pill">{clues.length} / {story.clues.length}</span>
          </div>
          <p className="status-summary">{clues.length ? clues[clues.length - 1]?.title : "No clues yet"}</p>
        </article>
      </div>
      <section className="system-feed">
        <div className="panel-header"><p className="eyebrow">System</p></div>
        <div className="system-feed-list">
          {systemMessages.length ? (
            systemMessages.map((message) => <p key={message.id} className="system-feed-item">{message.text}</p>)
          ) : (
            <p className="system-feed-item">No system updates.</p>
          )}
        </div>
      </section>
      {banner ? <button className="banner" onClick={dismissBanner} type="button">{banner}</button> : null}
    </section>
  );
}
