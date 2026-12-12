import { CATEGORIES, POST_TYPES } from "../data/constants.js";
import { formatDistance, timeAgo } from "../utils/helpers.js";

export function AuthorLine({ author, createdAt }) {
  return (
    <span className="meta">
      👤 <a href={`#/user/${author.id}`} className="author-link">{author.name}</a>
      {author.isNew && <span className="pill pill-warn" title="Joined less than 7 days ago">New member</span>}
      {" · "}{timeAgo(createdAt)}
    </span>
  );
}

export default function PostCard({ post, distance, actions }) {
  const cat = CATEGORIES[post.category] ?? CATEGORIES.other;
  const { onHelp, onSupport, onResolve, onReopen, onDelete, onMessage, onReport } = actions;
  const isNeed = post.type === "need";

  return (
    <article className={`card post-${post.type} status-${post.status}`}>
      <div className="card-top">
        <span className="tag">{POST_TYPES[post.type].icon} {POST_TYPES[post.type].label} · {cat.icon} {cat.label}</span>
        {distance != null && <span>📍 {formatDistance(distance)}</span>}
      </div>
      {post.photoUrl && (
        <a href={post.photoUrl} target="_blank" rel="noopener noreferrer" className="post-photo" title="Open full size">
          <img src={post.photoUrl} alt={`Photo for “${post.title}”`} loading="lazy" />
        </a>
      )}
      <h3>{post.title}</h3>
      <p>{post.body}</p>

      {isNeed && post.status === "in_progress" && (
        <span className="status-line">🤝 <a href={`#/user/${post.helper.id}`}>{post.helper.name}</a> is helping</span>
      )}
      {isNeed && post.status === "resolved" && <span className="status-line done">✅ Resolved</span>}

      <AuthorLine author={post.author} createdAt={post.createdAt} />

      <div className="card-foot">
        <div className="actions">
          {!post.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onMessage(post.author.id)} title="Send a private message">
              💬
            </button>
          )}
          {!post.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onReport("post", post.id, post.title)} title="Report">
              🚩
            </button>
          )}
          {post.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onDelete(post)} title="Delete">🗑️</button>
          )}
        </div>

        {isNeed && post.isMine && post.status !== "resolved" && (
          <button className="btn btn-sm btn-primary" onClick={() => onResolve(post)}>Mark resolved</button>
        )}
        {isNeed && post.isMine && post.status === "resolved" && (
          <button className="btn btn-sm btn-ghost" onClick={() => onReopen(post)}>Reopen</button>
        )}
        {isNeed && !post.isMine && post.status === "open" && (
          <button className="btn btn-sm btn-primary" onClick={() => onHelp(post)}>I can help</button>
        )}
        {isNeed && !post.isMine && post.status === "in_progress" && (
          post.helper?.isMe ? (
            <button className="btn btn-sm btn-done" onClick={() => onHelp(post)} title="Click to withdraw">✓ You're helping</button>
          ) : (
            <button className="btn btn-sm btn-ghost" disabled>Being helped</button>
          )
        )}
        {!isNeed && (
          <button
            className={"btn btn-sm " + (post.supportedByMe ? "btn-done" : "btn-primary")}
            onClick={() => onSupport(post)}
            disabled={post.isMine}
            title={post.isMine ? "Your idea" : "Support this idea"}
          >
            👍 {post.supportCount}
          </button>
        )}
      </div>
    </article>
  );
}
