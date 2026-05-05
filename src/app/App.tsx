import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { CompactStatusBar } from "../components/CompactStatusBar";
import { DialoguePanel } from "../components/DialoguePanel";
import { FloatingHud } from "../components/FloatingHud";
import { LocationPanel } from "../components/LocationPanel";
import { MapView } from "../components/MapView";
import { NpcPanel } from "../components/NpcPanel";
import { QuestLog } from "../components/QuestLog";
import { useGameStore } from "../game/store";

export default function App() {
  const {
    bootMode,
    stories,
    story,
    storyLoading,
    generatingStory,
    banner,
    loadStoryLibrary,
    startStory,
    generateAndStartStory,
    renameStory,
    duplicateStory,
    deleteStory,
    backToLibrary,
    startNewGame,
    continueGame,
    setMobileTab,
    mobileTab,
  } = useGameStore(
    useShallow((state) => ({
      bootMode: state.bootMode,
      stories: state.stories,
      story: state.story,
      storyLoading: state.storyLoading,
      generatingStory: state.generatingStory,
      banner: state.banner,
      loadStoryLibrary: state.loadStoryLibrary,
      startStory: state.startStory,
      generateAndStartStory: state.generateAndStartStory,
      renameStory: state.renameStory,
      duplicateStory: state.duplicateStory,
      deleteStory: state.deleteStory,
      backToLibrary: state.backToLibrary,
      startNewGame: state.startNewGame,
      continueGame: state.continueGame,
      setMobileTab: state.setMobileTab,
      mobileTab: state.mobileTab,
    })),
  );
  const [prompt, setPrompt] = useState("");

  useEffect(() => {
    void loadStoryLibrary();
  }, [loadStoryLibrary]);

  if (bootMode === "menu") {
    return (
      <main className="shell menu-shell story-library-shell">
        <section className="story-library">
          <header className="library-header">
            <div>
              <p className="eyebrow">故事库</p>
              <h1>文字 MUD 剧情</h1>
            </div>
            <button type="button" className="secondary" onClick={() => loadStoryLibrary()} disabled={storyLoading}>
              刷新
            </button>
          </header>

          {banner ? <p className="library-banner">{banner}</p> : null}

          <section className="generator-panel">
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="输入想玩的短篇剧情，例如：雨夜古宅里的家族秘密，主角是失忆调查员。"
              rows={4}
            />
            <button
              type="button"
              disabled={generatingStory || !prompt.trim()}
              onClick={() => generateAndStartStory(prompt)}
            >
              {generatingStory ? "生成中..." : "生成新剧情"}
            </button>
          </section>

          <div className="story-list">
            {stories.map((item) => (
              <article className="story-card" key={item.id}>
                <div>
                  <p className="eyebrow">{item.hasSave ? "可继续" : "未开始"}</p>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  <small>{item.currentLocationName ? `当前位置：${item.currentLocationName}` : "尚无进度"}</small>
                </div>
                <div className="story-actions">
                  <button type="button" onClick={() => startStory(item.id, "continue")}>
                    开始/继续
                  </button>
                  <button type="button" className="secondary" onClick={() => startStory(item.id, "new")}>
                    重开
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      const title = window.prompt("新标题", item.title);
                      if (title) void renameStory(item.id, title);
                    }}
                  >
                    重命名
                  </button>
                  <button type="button" className="secondary" onClick={() => duplicateStory(item.id)}>
                    复制
                  </button>
                  <button type="button" className="secondary" onClick={() => deleteStory(item.id)}>
                    删除
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <div className="chrome-backdrop" />
      <header className="top-row">
        <div>
          <p className="eyebrow">当前剧情</p>
          <h1>{story.title}</h1>
        </div>
        <div className="menu-actions">
          <button onClick={backToLibrary} type="button" className="secondary">
            故事库
          </button>
          <button onClick={continueGame} type="button">
            读取
          </button>
          <button className="secondary" onClick={startNewGame} type="button">
            重开
          </button>
        </div>
      </header>

      <FloatingHud />
      <CompactStatusBar />

      <section className="layout desktop-layout">
        <div className="column-map">
          <MapView />
        </div>
        <div className="column-scene">
          <LocationPanel />
          <NpcPanel />
        </div>
        <div className="column-dialogue">
          <DialoguePanel />
        </div>
      </section>

      <section className="layout mobile-layout">
        <div className="mobile-stage">
          {mobileTab === "dialogue" ? <DialoguePanel /> : null}
          {mobileTab === "map" ? <MapView /> : null}
          {mobileTab === "quests" ? <QuestLog /> : null}
          {mobileTab === "status" ? <LocationPanel /> : null}
        </div>
        <nav className="mobile-tabs">
          <button onClick={() => setMobileTab("dialogue")} type="button">对话</button>
          <button onClick={() => setMobileTab("map")} type="button">地图</button>
          <button onClick={() => setMobileTab("quests")} type="button">任务</button>
          <button onClick={() => setMobileTab("status")} type="button">状态</button>
        </nav>
      </section>
    </main>
  );
}
