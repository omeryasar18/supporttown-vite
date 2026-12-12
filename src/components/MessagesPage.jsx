import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";
import { FLAG_KEYS } from "../data/constants.js";
import { useI18n } from "../context/LanguageContext.jsx";
import { timeAgo } from "../utils/helpers.js";
import { navigate } from "../hooks/useHashRoute.js";

const POLL_MS = 4000;

function ScamWarning({ flags, onReport }) {
  const { t } = useI18n();
  const reasons = flags.filter((f) => FLAG_KEYS.includes(f)).map((f) => t(`flag.${f}`));
  if (!reasons.length) return null;
  return (
    <div className="scam-warning">
      <strong>{t("messages.careful")}</strong> {t("messages.warning", { reasons: reasons.join(t("common.and")) })}
      <button className="link-btn" onClick={onReport}>{t("messages.reportScam")}</button>
    </div>
  );
}

export default function MessagesPage({ activeId, onReport, onUnreadChange }) {
  const toast = useToast();
  const { t } = useI18n();
  const [conversations, setConversations] = useState([]);
  const [thread, setThread] = useState(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);
  const lastCount = useRef(0);

  const loadConversations = useCallback(async () => {
    const d = await api.get("/api/messages");
    setConversations(d.conversations);
  }, []);

  const loadThread = useCallback(async () => {
    if (!activeId) return setThread(null);
    const d = await api.get(`/api/messages/${activeId}`);
    setThread(d);
  }, [activeId]);

  // Initial load + polling for new messages
  useEffect(() => {
    setThread(null);
    setError("");
    setText("");
    lastCount.current = 0;
    const refresh = () =>
      Promise.all([loadThread(), loadConversations()])
        .then(onUnreadChange)
        .catch((err) => setError(err.message));
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [activeId, loadThread, loadConversations, onUnreadChange]);

  // Scroll to the newest message when the count changes
  useEffect(() => {
    const count = thread?.messages.length ?? 0;
    if (count !== lastCount.current) bottomRef.current?.scrollIntoView({ block: "end" });
    lastCount.current = count;
  }, [thread]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const d = await api.post(`/api/messages/${activeId}`, { body: text });
      setThread((t) => ({ ...t, messages: [...t.messages, d.message] }));
      setText("");
      loadConversations();
    } catch (err) {
      toast(err.message);
    } finally {
      setSending(false);
    }
  };

  const toggleBlock = async () => {
    try {
      const d = await api.post(`/api/users/${activeId}/block`);
      setThread((t) => ({ ...t, blockedByMe: d.blocked }));
      toast(t(d.blocked ? "messages.blocked" : "messages.unblocked", { name: thread.user.name }));
    } catch (err) {
      toast(err.message);
    }
  };

  const canSend = thread && !thread.blockedByMe && !thread.blockedMe && !thread.suspended;

  return (
    <section className="section page">
      <div className="container">
        <h2 className="section-title">{t("messages.title")}</h2>
        <div className="messenger">
          <aside className={"convo-list" + (activeId ? " has-active" : "")}>
            {conversations.length === 0 && (
              <p className="empty small">{t("messages.none")}</p>
            )}
            {conversations.map((c) => (
              <a key={c.user.id} href={`#/messages/${c.user.id}`} className={"convo" + (c.user.id === activeId ? " active" : "")}>
                <span className="avatar">{c.user.name[0]}</span>
                <span className="convo-body">
                  <span className="convo-name">
                    {c.user.name}
                    {c.unread > 0 && <span className="count-badge inline">{c.unread}</span>}
                  </span>
                  <span className="convo-last">
                    {c.lastMessage.flags.length > 0 && !c.lastMessage.fromMe && "⚠️ "}
                    {c.lastMessage.fromMe ? t("messages.you") : ""}
                    {c.lastMessage.body}
                  </span>
                </span>
                <span className="convo-time">{timeAgo(c.lastMessage.createdAt)}</span>
              </a>
            ))}
          </aside>

          <div className="thread">
            {!activeId && <div className="thread-empty">{t("messages.select")}</div>}
            {activeId && error && !thread && <div className="thread-empty">{error}</div>}
            {activeId && thread && (
              <>
                <header className="thread-head">
                  <button className="link-btn back" onClick={() => navigate("#/messages")}>←</button>
                  <span className="avatar">{thread.user.name[0]}</span>
                  <div className="thread-who">
                    <a href={`#/user/${thread.user.id}`} className="author-link">{thread.user.name}</a>
                    {thread.user.isNew && <span className="pill pill-warn">{t("common.newMember")}</span>}
                  </div>
                  <div className="actions">
                    <button className="btn btn-sm btn-ghost" onClick={toggleBlock}>{t(thread.blockedByMe ? "common.unblock" : "common.block")}</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => onReport("user", thread.user.id, thread.user.name, loadThread)}>
                      🚩 {t("common.report")}
                    </button>
                  </div>
                </header>

                <div className="thread-body">
                  {thread.user.isNew && (
                    <div className="notice">
                      {t("messages.newMemberNotice", { name: thread.user.name.split(" ")[0] })}
                    </div>
                  )}
                  {thread.messages.length === 0 && <p className="empty small">{t("messages.sayHello")}</p>}
                  {thread.messages.map((m) => (
                    <div key={m.id} className={"bubble-row" + (m.fromMe ? " me" : "")}>
                      <div className="bubble">
                        {m.body}
                        <span className="bubble-time">{timeAgo(m.createdAt)}{m.fromMe && m.readAt ? t("messages.seen") : ""}</span>
                      </div>
                      {!m.fromMe && (
                        <ScamWarning flags={m.flags} onReport={() => onReport("message", m.id, m.body, loadThread)} />
                      )}
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>

                {canSend ? (
                  <form className="composer" onSubmit={send}>
                    <textarea
                      rows={1}
                      maxLength={1000}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) send(e);
                      }}
                      placeholder={t("messages.placeholder")}
                    />
                    <button className="btn btn-primary" disabled={sending || !text.trim()}>{t("messages.send")}</button>
                  </form>
                ) : (
                  <div className="composer disabled">
                    {t(thread.blockedByMe ? "messages.youBlocked" : thread.suspended ? "messages.suspended" : "messages.cantMessage")}
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="safety-tips">
            <h3>{t("messages.tipsTitle")}</h3>
            <ul>
              <li>{t("messages.tip1.before")}<strong>{t("messages.tip1.strong")}</strong>{t("messages.tip1.after")}</li>
              {[2, 3, 4, 5, 6].map((n) => <li key={n}>{t(`messages.tip${n}`)}</li>)}
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
