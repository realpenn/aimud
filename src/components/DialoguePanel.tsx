import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { createStoryMaps } from "../game/content";
import { getEmotionText } from "../game/displayText";
import { useGameStore } from "../game/store";

export function DialoguePanel() {
  const [input, setInput] = useState("");
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const {
    story,
    selectedNpcId,
    gameState,
    loading,
    suggestionLoading,
    playerSuggestions,
    banner,
    dismissBanner,
    sendMessage,
    useSuggestedReply,
  } = useGameStore(
    useShallow((state) => ({
      story: state.story,
      selectedNpcId: state.selectedNpcId,
      gameState: state.gameState,
      loading: state.loading,
      suggestionLoading: state.suggestionLoading,
      playerSuggestions: state.playerSuggestions,
      banner: state.banner,
      dismissBanner: state.dismissBanner,
      sendMessage: state.sendMessage,
      useSuggestedReply: state.useSuggestedReply,
    })),
  );

  const messages = gameState.dialogueHistory.slice(-24);
  const { npcMap } = createStoryMaps(story);
  const npc = selectedNpcId ? npcMap[selectedNpcId] : undefined;

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages[messages.length - 1]?.id, loading, selectedNpcId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payload = input.trim();
    if (!payload) return;
    setInput("");
    await sendMessage(payload);
  }

  async function handleEnterSubmit(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    const payload = input.trim();
    if (!payload || loading || !selectedNpcId) return;
    setInput("");
    await sendMessage(payload);
  }

  return (
    <section className="panel dialogue-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">对话终端</p>
          <h2>{npc ? `正在交谈：${npc.name}` : "选择一名 NPC"}</h2>
        </div>
      </div>

      {banner ? (
        <button className="dialogue-alert" type="button" onClick={dismissBanner}>
          {banner}
        </button>
      ) : null}

      <div className="dialogue-feed">
        {messages.map((message) => (
          <article
            key={message.id}
            className={[
              "message",
              `speaker-${message.speaker}`,
              message.npcId && selectedNpcId === message.npcId ? "is-focused" : "",
            ].join(" ")}
          >
            <header>
              <strong>
                {message.speaker === "player"
                  ? "你"
                  : message.speaker === "system"
                    ? "系统"
                    : npcMap[message.npcId ?? ""]?.name ?? "NPC"}
              </strong>
              {message.emotion ? <span>{getEmotionText(message.emotion)}</span> : null}
            </header>
            <p>{message.text}</p>
          </article>
        ))}
        {loading ? <div className="loading-chip">通讯解析中...</div> : null}
        <div ref={bottomAnchorRef} aria-hidden="true" />
      </div>

      <div className="reply-suggestions" aria-live="polite">
        <p className="reply-suggestions-title">你可能想说</p>
        <div className="reply-suggestions-list" role="list">
          {playerSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="reply-suggestion-btn"
              title={suggestion}
              disabled={loading || !selectedNpcId}
              onClick={() => useSuggestedReply(suggestion)}
            >
              {suggestion}
            </button>
          ))}
          {!playerSuggestions.length && suggestionLoading ? (
            <span className="reply-suggestion-pending">正在生成可选回复...</span>
          ) : null}
        </div>
      </div>

      <form className="dialogue-form" onSubmit={handleSubmit}>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleEnterSubmit}
          placeholder="输入你想说的话"
          rows={3}
        />
        <button type="submit" disabled={loading || !selectedNpcId}>
          发送
        </button>
      </form>
    </section>
  );
}
