import { useShallow } from "zustand/react/shallow";
import { getQuestStageText } from "../game/selectors";
import { useGameStore } from "../game/store";

export function QuestLog() {
  const { story, gameState } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      gameState: state.gameState,
    })),
  );

  const activeQuest = story.quests.find((quest) => quest.id === gameState.activeQuestId) ?? story.quests[0];
  const runtime = activeQuest ? gameState.quests[activeQuest.id] : undefined;

  return (
    <section className="stack">
      <section className="panel side-panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">当前任务</p>
            <h2>{activeQuest?.name ?? "暂无任务"} · 阶段 {(runtime?.stage ?? 0) + 1}</h2>
          </div>
        </div>
        <p>{getQuestStageText(story, gameState)}</p>
      </section>
    </section>
  );
}
