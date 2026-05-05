import { useShallow } from "zustand/react/shallow";
import { getCurrentLocation } from "../game/selectors";
import { useGameStore } from "../game/store";
import { getRegionText } from "../game/displayText";

export function LocationPanel() {
  const { story, gameState } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      gameState: state.gameState,
    })),
  );

  const location = getCurrentLocation(story, gameState);
  const exits = location.connectedLocationIds
    .map((id) => story.locations.find((item) => item.id === id))
    .filter(Boolean);
  const npcs = location.npcIds
    .map((id) => story.npcs.find((item) => item.id === id))
    .filter(Boolean);

  return (
    <section className="panel location-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">当前场景</p>
          <h2>{location.name}</h2>
        </div>
        <span className="region-pill">{getRegionText(location.region)}</span>
      </div>

      <p className="scene-description">{location.description}</p>

      <div className="text-grid">
        <div>
          <p className="eyebrow">出口</p>
          <p>{exits.length ? exits.map((item) => item?.name).join("、") : "暂无"}</p>
        </div>
        <div>
          <p className="eyebrow">当前 NPC</p>
          <p>{npcs.length ? npcs.map((item) => item?.name).join("、") : "暂无"}</p>
        </div>
      </div>
    </section>
  );
}
