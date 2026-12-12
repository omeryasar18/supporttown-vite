import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { CATEGORIES, POST_TYPES } from "../data/constants.js";
import { timeAgo } from "../utils/helpers.js";
import { useI18n } from "../context/LanguageContext.jsx";

const memberSince = (ts, locale) => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(ts));

export default function ProfilePage({ userId, onMessage, onReport }) {
  const { user: me, setUser } = useAuth();
  const toast = useToast();
  const { t, locale } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ bio: "", neighborhood: "" });

  const load = useCallback(() => {
    setError("");
    return api
      .get(`/api/users/${userId}`)
      .then((d) => {
        setData(d);
        setForm({ bio: d.user.bio, neighborhood: d.user.neighborhood });
      })
      .catch((err) => setError(err.message));
  }, [userId]);

  useEffect(() => {
    setData(null);
    setEditing(false);
    load();
  }, [load, me?.id]);

  const save = async (e) => {
    e.preventDefault();
    try {
      const d = await api.patch("/api/users/me", form);
      setUser(d.user);
      setEditing(false);
      load();
      toast(t("profile.updated"));
    } catch (err) {
      toast(err.message);
    }
  };

  const toggleBlock = async () => {
    try {
      const d = await api.post(`/api/users/${userId}/block`);
      setData((x) => ({ ...x, blockedByMe: d.blocked }));
      toast(t(d.blocked ? "profile.blocked" : "profile.unblocked"));
    } catch (err) {
      toast(err.message);
    }
  };

  if (error) return <section className="section page"><div className="container"><p className="empty">{error}</p></div></section>;
  if (!data) return <section className="section page"><div className="container"><p className="empty">{t("common.loading")}</p></div></section>;

  const { user, stats, posts, isMe, blockedByMe } = data;

  return (
    <section className="section page">
      <div className="container profile">
        <div className="profile-card">
          <span className="avatar lg">{user.name[0]}</span>
          <div className="profile-info">
            <h2>
              {user.name} {user.isNew && <span className="pill pill-warn">{t("common.newMember")}</span>}
            </h2>
            <p className="meta">
              {user.neighborhood && <>📍 {user.neighborhood} · </>}{t("profile.memberSince", { date: memberSince(user.createdAt, locale) })}
            </p>
            {!editing && <p className="bio">{user.bio || (isMe ? t("profile.addBio") : "")}</p>}
            {editing && (
              <form onSubmit={save} className="profile-form">
                <label>
                  {t("profile.neighborhood")}
                  <input maxLength={60} value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} />
                </label>
                <label>
                  {t("profile.bio")}
                  <textarea rows={3} maxLength={300} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
                </label>
                <div className="actions">
                  <button className="btn btn-primary btn-sm">{t("common.save")}</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>{t("common.cancel")}</button>
                </div>
              </form>
            )}
            <div className="profile-stats">
              <span><strong>{stats.helped}</strong> {t("profile.helped")}</span>
              <span><strong>{stats.posts}</strong> {t("profile.posts")}</span>
            </div>
          </div>
          <div className="profile-actions">
            {isMe && !editing && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>{t("profile.edit")}</button>}
            {!isMe && (
              <>
                <button className="btn btn-primary btn-sm" onClick={() => onMessage(user.id)} disabled={blockedByMe}>{t("profile.message")}</button>
                {me && <button className="btn btn-ghost btn-sm" onClick={toggleBlock}>{t(blockedByMe ? "common.unblock" : "common.block")}</button>}
                <button className="btn btn-ghost btn-sm" onClick={() => onReport("user", user.id, user.name)}>🚩 {t("common.report")}</button>
              </>
            )}
          </div>
        </div>

        <h3 className="profile-subtitle">{isMe ? t("profile.myPosts") : t("profile.postsBy", { name: user.name.split(" ")[0] })}</h3>
        {posts.length === 0 && <p className="empty small">{t("profile.noPosts")}</p>}
        <ul className="post-list">
          {posts.map((p) => (
            <li key={p.id}>
              <span className="tag">{POST_TYPES[p.type].icon} {t(`type.${p.type}`)}</span>
              <span className="post-list-title">{CATEGORIES[p.category]?.icon} {p.title}</span>
              <span className="meta">
                {p.type === "need" ? t(`profile.status.${p.status}`) : `👍 ${p.supportCount}`}
                {" · "}{timeAgo(p.createdAt)}
              </span>
            </li>
          ))}
        </ul>
        <p><a href="#posts" className="author-link">{t("profile.back")}</a></p>
      </div>
    </section>
  );
}
