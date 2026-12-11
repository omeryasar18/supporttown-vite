import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";

const formatDate = (timestamp) => new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(timestamp));

export default function AdminPage() {
  const toast = useToast();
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
            <h1>Admin panel</h1>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>Refresh</button>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {loading && !summary ? <p className="empty">Loading admin data…</p> : summary && (
          <>
            <div className="admin-summary">
              <article><strong>{summary.members}</strong><span>Active members</span></article>
              <article><strong>{summary.suspended}</strong><span>Suspended members</span></article>
              <article><strong>{summary.openReports}</strong><span>Open reports</span></article>
              <article><strong>{summary.hiddenPosts + summary.hiddenEvents}</strong><span>Hidden items</span></article>
            </div>

            <section className="admin-section">
              <h2>Reports</h2>
              {reports.length === 0 ? <p className="empty small">No reports yet.</p> : (
                <ul className="admin-list">
                  {reports.map((report) => (
                    <li key={report.id}>
                      <div>
                        <strong>{report.targetType}: {report.targetLabel}</strong>
                        <p>{report.reason} · reported by {report.reporterName} · {formatDate(report.createdAt)}</p>
                        {report.details && <p>{report.details}</p>}
                        <span className={"pill" + (report.resolvedAt ? "" : " pill-warn")}>
                          {report.resolvedAt ? "Reviewed" : "Open"}
                        </span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => update(`/api/admin/reports/${report.id}`, { resolved: !report.resolvedAt }, report.resolvedAt ? "Report reopened." : "Report marked reviewed.")}
                      >
                        {report.resolvedAt ? "Reopen" : "Mark reviewed"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-section">
              <h2>Posts</h2>
              {content.posts.length === 0 ? <p className="empty small">No posts yet.</p> : (
                <ul className="admin-list">
                  {content.posts.map((post) => (
                    <li key={post.id}>
                      <div>
                        <strong>{post.title}</strong>
                        <p>{post.type} · {post.author} · {formatDate(post.createdAt)}</p>
                        <span className={"pill" + (post.hidden ? " pill-warn" : "")}>{post.hidden ? "Hidden" : "Visible"}</span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => update(`/api/admin/posts/${post.id}`, { hidden: !post.hidden }, post.hidden ? "Post is visible again." : "Post hidden.")}
                      >
                        {post.hidden ? "Unhide" : "Hide"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-section">
              <h2>Events</h2>
              {content.events.length === 0 ? <p className="empty small">No events yet.</p> : (
                <ul className="admin-list">
                  {content.events.map((event) => (
                    <li key={event.id}>
                      <div>
                        <strong>{event.title}</strong>
                        <p>Organized by {event.organizer} · {formatDate(event.startsAt)}</p>
                        <span className={"pill" + (event.hidden ? " pill-warn" : "")}>{event.hidden ? "Hidden" : "Visible"}</span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => update(`/api/admin/events/${event.id}`, { hidden: !event.hidden }, event.hidden ? "Event is visible again." : "Event hidden.")}
                      >
                        {event.hidden ? "Unhide" : "Hide"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-section">
              <h2>Members</h2>
              {users.length === 0 ? <p className="empty small">No members yet.</p> : (
                <ul className="admin-list">
                  {users.map((member) => (
                    <li key={member.id}>
                      <div>
                        <strong>{member.name} {member.role === "admin" && <span className="pill">Admin</span>}</strong>
                        <p>{member.email}{member.neighborhood ? ` · ${member.neighborhood}` : ""} · joined {formatDate(member.createdAt)}</p>
                        {member.suspended && <span className="pill pill-warn">Suspended</span>}
                      </div>
                      {member.role !== "admin" && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => update(`/api/admin/users/${member.id}`, { suspended: !member.suspended }, member.suspended ? "Member unsuspended." : "Member suspended.")}
                        >
                          {member.suspended ? "Unsuspend" : "Suspend"}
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
