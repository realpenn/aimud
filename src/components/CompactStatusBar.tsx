import { useShallow } from "zustand/react/shallow";
import { getQuestStageText } from "../game/selectors";
import { useGameStore } from "../game/store";

export function CompactStatusBar() {
  const { story, gameState } = useGameStore(
    useShallow((state) => ({ story: state.story, gameState: state.gameState })),
  );

  const { player } = gameState;
  const activeQuest = story.quests.find((quest) => quest.id === gameState.activeQuestId) ?? story.quests[0];
  const activeRuntime = activeQuest ? gameState.quests[activeQuest.id] : undefined;
  const questStage = (activeRuntime?.stage ?? 0) + 1;
  const questText = getQuestStageText(story, gameState);

  return (
    <div className="compact-status-bar">
      <div className="compact-status-left">
        <span className="compact-status-name">{player.name}</span>
        <div className="compact-status-chips" role="list">
          <span role="listitem">权限 {player.accessLevel}</span>
          <span role="listitem">洞察 {player.insight}</span>
          <span role="listitem">技术 {player.tech}</span>
          <span role="listitem">影响 {player.influence}</span>
          {story.factions.slice(0, 3).map((faction) => (
            <span key={faction.id} role="listitem" className="chip-faction">
              {faction.name} {gameState.factions[faction.id]?.reputation ?? faction.defaultReputation}
            </span>
          ))}
        </div>
      </div>
      <div className="compact-quest-card" title={questText}>
        <span className="compact-quest-label">{activeQuest?.name ?? "任务"}</span>
        <span className="compact-quest-stage">阶段 {questStage}</span>
        <p className="compact-quest-text">{questText}</p>
      </div>
    </div>
  );
}
