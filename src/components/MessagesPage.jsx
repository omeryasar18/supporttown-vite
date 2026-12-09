import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";
import { FLAG_LABELS } from "../data/constants.js";
import { timeAgo } from "../utils/helpers.js";
import { navigate } from "../hooks/useHashRoute.js";

const POLL_MS = 4000;

function ScamWarning({ flags, onReport }) {
  const reasons = flags.map((f) => FLAG_LABELS[f]).filter(Boolean);
  if (!reasons.length) return null;
  return (
    <div className="scam-warning">
      <strong>⚠️ Be careful:</strong> this message {reasons.join(" and ")}. Help on supportTown is always free. Never send
      money or share bank details.
      <button className="link-btn" onClick={onReport}>Report as scam</button>
    </div>
  );
}

export default function MessagesPage({ activeId, onReport, onUnreadChange }) {
  const toast = useToast();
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
      toast(d.blocked ? `${thread.user.name} is blocked.` : `${thread.user.name} is unblocked.`);
    } catch (err) {
      toast(err.message);
    }
  };

  const canSend = thread && !thread.blockedByMe && !thread.blockedMe && !thread.suspended;

  return (
    <section className="section page">
      <div className="container">
        <h2 className="section-title">Messages</h2>
        <div className="messenger">
          <aside className={"convo-list" + (activeId ? " has-active" : "")}>
            {conversations.length === 0 && (
              <p className="empty small">No conversations yet. Use 💬 on a post to message a neighbor.</p>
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
                    {c.lastMessage.fromMe ? "You: " : ""}
                    {c.lastMessage.body}
                  </span>
                </span>
                <span className="convo-time">{timeAgo(c.lastMessage.createdAt)}</span>
              </a>
            ))}
          </aside>

          <div className="thread">
            {!activeId && <div className="thread-empty">Select a conversation</div>}
            {activeId && error && !thread && <div className="thread-empty">{error}</div>}
            {activeId && thread && (
              <>
                <header className="thread-head">
                  <button className="link-btn back" onClick={() => navigate("#/messages")}>←</button>
                  <span className="avatar">{thread.user.name[0]}</span>
                  <div className="thread-who">
                    <a href={`#/user/${thread.user.id}`} className="author-link">{thread.user.name}</a>
                    {thread.user.isNew && <span className="pill pill-warn">New member</span>}
                  </div>
                  <div className="actions">
                    <button className="btn btn-sm btn-ghost" onClick={toggleBlock}>{thread.blockedByMe ? "Unblock" : "🚫 Block"}</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => onReport("user", thread.user.id, thread.user.name, loadThread)}>
                      🚩 Report
                    </button>
                  </div>
                </header>

                <div className="thread-body">
                  {thread.user.isNew && (
                    <div className="notice">
                      ℹ️ {thread.user.name.split(" ")[0]} joined supportTown recently. Meet in public places and never send money.
                    </div>
                  )}
                  {thread.messages.length === 0 && <p className="empty small">Say hello 👋</p>}
                  {thread.messages.map((m) => (
                    <div key={m.id} className={"bubble-row" + (m.fromMe ? " me" : "")}>
                      <div className="bubble">
                        {m.body}
                        <span className="bubble-time">{timeAgo(m.createdAt)}{m.fromMe && m.readAt ? " · Seen" : ""}</span>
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
                      placeholder="Write a message…"
                    />
                    <button className="btn btn-primary" disabled={sending || !text.trim()}>Send</button>
                  </form>
                ) : (
                  <div className="composer disabled">
                    {thread.blockedByMe
                      ? "You blocked this member."
                      : thread.suspended
                        ? "This account is suspended."
                        : "You can't message this member."}
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="safety-tips">
            <h3>🛡️ Stay safe</h3>
            <ul>
              <li>Help on supportTown is <strong>always free</strong>.</li>
              <li>Never send deposits or share bank/card details.</li>
              <li>Nobody will ever ask for your password or SMS code.</li>
              <li>Meet in public places for the first time.</li>
              <li>Keep the conversation here, not on other apps.</li>
              <li>Something feels wrong? Block and report.</li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
