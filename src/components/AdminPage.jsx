import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";
import { useI18n } from "../context/LanguageContext.jsx";

export default function AdminPage() {
  const toast = useToast();
  const { t, locale } = useI18n();
  const formatDate = (timestamp) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp));
  const [summary, setSummary] = useState(null);
  const [reports, setReports] = useState([]);
  const [content, setContent] = useState({ posts: [], events: [] });
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextSummary, nextReports, nextContent, nextUsers] = await Promise.all([
        api.get("/api/admin/summary"),
        api.get("/api/admin/reports"),
        api.get("/api/admin/content"),
        api.get("/api/admin/users"),
      ]);
      setSummary(nextSummary);
      setReports(nextReports.reports);
      setContent(nextContent);
      setUsers(nextUsers.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (url, body, message) => {
    try {
      await api.patch(url, body);
      toast(message);
      await load();
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <section className="section page">
      <div className="container admin-page">
        <div className="admin-heading">
          <div>
            <p className="eyebrow">SUPPORTTOWN</p>
            <h1>{t("admin.title")}</h1>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>{t("admin.refresh")}</button>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && !summary ? <p className="empty">{t("admin.loading")}</p> : summary && (
          <>
            <div className="admin-summary">
              <article><strong>{summary.members}</strong><span>{t("admin.members")}</span></article>
              <article><strong>{summary.suspended}</strong><span>{t("admin.suspendedCount")}</span></article>
              <article><strong>{summary.openReports}</strong><span>{t("admin.openReports")}</span></article>
              <article><strong>{summary.hiddenPosts + summary.hiddenEvents}</strong><span>{t("admin.hiddenItems")}</span></article>
            </div>

            <section className="admin-section">
              <h2>{t("admin.reports")}</h2>
              {reports.length === 0 ? <p className="empty small">{t("admin.noReports")}</p> : (
                <ul className="admin-list">
                  {reports.map((report) => (
                    <li key={report.id}>
                      <div>
                        <strong>{t(`admin.target.${report.targetType}`)}: {report.targetType === "message" ? t("admin.privateMessage") : report.targetLabel}</strong>
                        <p>{t("admin.reportedBy", { reason: t(`report.reason.${report.reason}`), name: report.reporterName, date: formatDate(report.createdAt) })}</p>
                        {report.details && <p>{report.details}</p>}
                        <span className={"pill" + (report.resolvedAt ? "" : " pill-warn")}>
                          {t(report.resolvedAt ? "admin.reviewed" : "admin.open")}
                        </span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => update(`/api/admin/reports/${report.id}`, { resolved: !report.resolvedAt }, t(report.resolvedAt ? "admin.reportReopened" : "admin.reportReviewed"))}
                      >
                        {t(report.resolvedAt ? "admin.reopen" : "admin.markReviewed")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-section">
              <h2>{t("admin.posts")}</h2>
              {content.posts.length === 0 ? <p className="empty small">{t("admin.noPosts")}</p> : (
                <ul className="admin-list">
                  {content.posts.map((post) => (
                    <li key={post.id}>
                      <div>
                        <strong>{post.title}</strong>
                        <p>{t(`type.${post.type}`)} · {post.author} · {formatDate(post.createdAt)}</p>
                        <span className={"pill" + (post.hidden ? " pill-warn" : "")}>{t(post.hidden ? "admin.hidden" : "admin.visible")}</span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => update(`/api/admin/posts/${post.id}`, { hidden: !post.hidden }, t(post.hidden ? "admin.postVisible" : "admin.postHidden"))}
                      >
                        {t(post.hidden ? "admin.unhide" : "admin.hide")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-section">
              <h2>{t("admin.events")}</h2>
              {content.events.length === 0 ? <p className="empty small">{t("admin.noEvents")}</p> : (
                <ul className="admin-list">
                  {content.events.map((event) => (
                    <li key={event.id}>
                      <div>
                        <strong>{event.title}</strong>
                        <p>{t("admin.organizedBy", { name: event.organizer, date: formatDate(event.startsAt) })}</p>
                        <span className={"pill" + (event.hidden ? " pill-warn" : "")}>{t(event.hidden ? "admin.hidden" : "admin.visible")}</span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => update(`/api/admin/events/${event.id}`, { hidden: !event.hidden }, t(event.hidden ? "admin.eventVisible" : "admin.eventHidden"))}
                      >
                        {t(event.hidden ? "admin.unhide" : "admin.hide")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-section">
              <h2>{t("admin.membersTitle")}</h2>
              {users.length === 0 ? <p className="empty small">{t("admin.noMembers")}</p> : (
                <ul className="admin-list">
                  {users.map((member) => (
                    <li key={member.id}>
                      <div>
                        <strong>{member.name} {member.role === "admin" && <span className="pill">{t("admin.adminPill")}</span>}</strong>
                        <p>{member.email}{member.neighborhood ? ` · ${member.neighborhood}` : ""} · {t("admin.joined", { date: formatDate(member.createdAt) })}</p>
                        {member.suspended && <span className="pill pill-warn">{t("admin.suspended")}</span>}
                      </div>
                      {member.role !== "admin" && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => update(`/api/admin/users/${member.id}`, { suspended: !member.suspended }, t(member.suspended ? "admin.memberUnsuspended" : "admin.memberSuspended"))}
                        >
                          {t(member.suspended ? "admin.unsuspend" : "admin.suspend")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </section>
  );
}
