import { useShallow } from "zustand/react/shallow";
import { getEmotionText } from "../game/displayText";
import { getLocationNpcs } from "../game/selectors";
import { useGameStore } from "../game/store";
import type { Emotion } from "../game/types";

const emotionValues: Emotion[] = ["neutral", "suspicious", "friendly", "angry", "afraid", "resolved"];

function getMoodText(mood?: string): string {
  if (!mood) return "平静";
  return emotionValues.includes(mood as Emotion) ? (getEmotionText(mood as Emotion) ?? mood) : mood;
}

export function NpcPanel() {
  const { story, gameState, selectedNpcId, setSelectedNpcId } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      gameState: state.gameState,
      selectedNpcId: state.selectedNpcId,
      setSelectedNpcId: state.setSelectedNpcId,
    })),
  );

  const npcs = getLocationNpcs(story, gameState);

  return (
    <section className="panel npc-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">可交互 NPC</p>
          <h2>本区域 · {npcs.length} 名角色</h2>
        </div>
      </div>

      <div className="npc-list npc-list-compact">
        {npcs.length ? (
          npcs.map((npc) => {
            const faction = story.factions.find((item) => item.id === npc.factionId);
            const runtime = gameState.npcs[npc.id];
            return (
              <button
                key={npc.id}
                className={["npc-row", selectedNpcId === npc.id ? "is-active" : ""].join(" ")}
                onClick={() => setSelectedNpcId(npc.id)}
                type="button"
              >
                <div className="npc-row-main">
                  <strong>{npc.name}</strong>
                  <p>{npc.role}</p>
                </div>
                <div className="npc-row-meta">
                  <span>{faction?.name ?? npc.factionId}</span>
                  <span>{getMoodText(runtime?.mood)}</span>
                </div>
              </button>
            );
          })
        ) : (
          <p className="empty-state">该场景暂无可交互 NPC。</p>
        )}
      </div>
    </section>
  );
}
