import { CATEGORIES, POST_TYPES } from "../data/constants.js";
import { formatDistance, timeAgo } from "../utils/helpers.js";
import { useI18n } from "../context/LanguageContext.jsx";

export function AuthorLine({ author, createdAt }) {
  const { t } = useI18n();
  return (
    <span className="meta">
      👤 <a href={`#/user/${author.id}`} className="author-link">{author.name}</a>
      {author.isNew && <span className="pill pill-warn" title={t("common.newMemberHint")}>{t("common.newMember")}</span>}
      {" · "}{timeAgo(createdAt)}
    </span>
  );
}

export default function PostCard({ post, distance, actions }) {
  const { t } = useI18n();
  const catKey = CATEGORIES[post.category] ? post.category : "other";
  const cat = CATEGORIES[catKey];
  const { onHelp, onSupport, onResolve, onReopen, onDelete, onMessage, onReport } = actions;
  const isNeed = post.type === "need";

  return (
    <article className={`card post-${post.type} status-${post.status}`}>
      <div className="card-top">
        <span className="tag">{POST_TYPES[post.type].icon} {t(`type.${post.type}`)} · {cat.icon} {t(`cat.${catKey}`)}</span>
        {distance != null && <span>📍 {formatDistance(distance)}</span>}
      </div>
      {post.photoUrl && (
        <a href={post.photoUrl} target="_blank" rel="noopener noreferrer" className="post-photo" title={t("card.openPhoto")}>
          <img src={post.photoUrl} alt={t("card.photoAlt", { title: post.title })} loading="lazy" />
        </a>
      )}
      <h3>{post.title}</h3>
      <p>{post.body}</p>

      {isNeed && post.status === "in_progress" && (
        <span className="status-line">🤝 <a href={`#/user/${post.helper.id}`}>{post.helper.name}</a> {t("card.isHelping")}</span>
      )}
      {isNeed && post.status === "resolved" && <span className="status-line done">{t("card.resolved")}</span>}

      <AuthorLine author={post.author} createdAt={post.createdAt} />

      <div className="card-foot">
        <div className="actions">
          {!post.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onMessage(post.author.id)} title={t("card.message")}>
              💬
            </button>
          )}
          {!post.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onReport("post", post.id, post.title)} title={t("common.report")}>
              🚩
            </button>
          )}
          {post.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onDelete(post)} title={t("card.delete")}>🗑️</button>
          )}
        </div>

        {isNeed && post.isMine && post.status !== "resolved" && (
          <button className="btn btn-sm btn-primary" onClick={() => onResolve(post)}>{t("card.markResolved")}</button>
        )}
        {isNeed && post.isMine && post.status === "resolved" && (
          <button className="btn btn-sm btn-ghost" onClick={() => onReopen(post)}>{t("card.reopen")}</button>
        )}
        {isNeed && !post.isMine && post.status === "open" && (
          <button className="btn btn-sm btn-primary" onClick={() => onHelp(post)}>{t("card.canHelp")}</button>
        )}
        {isNeed && !post.isMine && post.status === "in_progress" && (
          post.helper?.isMe ? (
            <button className="btn btn-sm btn-done" onClick={() => onHelp(post)} title={t("card.withdraw")}>{t("card.youreHelping")}</button>
          ) : (
            <button className="btn btn-sm btn-ghost" disabled>{t("card.beingHelped")}</button>
          )
        )}
        {!isNeed && (
          <button
            className={"btn btn-sm " + (post.supportedByMe ? "btn-done" : "btn-primary")}
            onClick={() => onSupport(post)}
            disabled={post.isMine}
            title={t(post.isMine ? "card.yourIdea" : "card.supportIdea")}
          >
            👍 {post.supportCount}
          </button>
        )}
      </div>
    </article>
  );
}
