import { useShallow } from "zustand/react/shallow";
import { createStoryMaps } from "../game/content";
import { canVisitLocation } from "../game/engine";
import { useGameStore } from "../game/store";

export function MapView() {
  const { story, gameState, movePlayer } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      gameState: state.gameState,
      movePlayer: state.movePlayer,
    })),
  );

  const locations = story.locations;
  const { locationMap } = createStoryMaps(story);

  return (
    <section className="panel map-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">区域导航</p>
          <h2>文字节点图</h2>
        </div>
        <span className="region-pill">
          {locations.filter((location) => gameState.locations[location.id]?.isUnlocked).length} / {locations.length}
        </span>
      </div>

      <div className="map-stage">
        <svg className="map-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {locations.flatMap((location) =>
            location.connectedLocationIds
              .filter((connectedId) => location.id < connectedId)
              .map((connectedId) => {
                const target = locationMap[connectedId];
                if (!target) return null;
                const isOpen =
                  gameState.locations[location.id]?.isUnlocked &&
                  gameState.locations[connectedId]?.isUnlocked;
                return (
                  <line
                    key={`${location.id}-${connectedId}`}
                    className={isOpen ? "is-link-open" : "is-link-locked"}
                    x1={location.x}
                    y1={location.y}
                    x2={target.x}
                    y2={target.y}
                  />
                );
              }),
          )}
        </svg>

        {locations.map((location) => {
          const runtime = gameState.locations[location.id];
          const isCurrent = gameState.currentLocationId === location.id;
          const isAccessible = canVisitLocation(story, gameState, location.id);
          const statusText = isCurrent ? "当前" : isAccessible ? "可达" : runtime?.isUnlocked ? "受限" : "锁定";

          return (
            <button
              key={location.id}
              className={[
                "map-node",
                runtime?.isUnlocked ? "is-unlocked" : "is-locked",
                isAccessible ? "is-accessible" : "",
                runtime?.isVisited ? "is-visited" : "",
                isCurrent ? "is-current" : "",
              ].join(" ")}
              style={{
                left: `clamp(56px, ${location.x}%, calc(100% - 56px))`,
                top: `clamp(34px, ${location.y}%, calc(100% - 34px))`,
              }}
              onClick={() => movePlayer(location.id)}
              type="button"
              disabled={!isAccessible}
              aria-label={`${location.name}：${statusText}`}
            >
              <span className="node-label">{location.name}</span>
              <span className="node-status">{statusText}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
