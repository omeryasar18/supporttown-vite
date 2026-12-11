import { useMemo, useState } from "react";
import PostCard from "./PostCard.jsx";
import { CATEGORIES, POST_TYPES } from "../data/constants.js";
import { distanceMeters } from "../utils/helpers.js";
import { useI18n } from "../context/LanguageContext.jsx";

export default function PostsSection({ posts, center, meId, actions, onCreate }) {
  const { t } = useI18n();
  const [type, setType] = useState("need");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("nearest");
  const [hideResolved, setHideResolved] = useState(true);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts
      .filter((p) => p.type === type)
      .filter((p) => category === "all" || p.category === category)
      .filter((p) => !(hideResolved && p.status === "resolved"))
      .filter((p) => !q || `${p.title} ${p.body} ${p.author.name}`.toLowerCase().includes(q))
      .map((p) => ({
        ...p,
        helper: p.helper ? { ...p.helper, isMe: p.helper.id === meId } : null,
        distance: distanceMeters(center, p),
      }))
      .sort((a, b) => {
        if (sort === "nearest") return a.distance - b.distance;
        if (sort === "popular") return b.supportCount - a.supportCount;
        return b.createdAt - a.createdAt;
      });
  }, [posts, type, category, hideResolved, query, sort, center, meId]);

  return (
    <section id="posts" className="section">
      <div className="container">
        <div className="section-head">
          <h2 className="section-title">{t("posts.title")}</h2>
          <button className="btn btn-primary" onClick={() => onCreate(type)}>
            + {t(type === "need" ? "posts.newNeed" : "posts.newIdea")}
          </button>
        </div>

        <div className="tabs" role="tablist">
          {Object.entries(POST_TYPES).map(([key, pt]) => (
            <button
              key={key}
              role="tab"
              aria-selected={type === key}
              className={"tab" + (type === key ? " active" : "")}
              onClick={() => {
                setType(key);
                if (key === "idea" && sort === "nearest") setSort("popular");
              }}
            >
              {pt.icon} {t(`type.${key}s`)} <span className="tab-count">{posts.filter((p) => p.type === key).length}</span>
            </button>
          ))}
        </div>

        <div className="toolbar">
          <div className="chips">
            <button className={"chip" + (category === "all" ? " active" : "")} onClick={() => setCategory("all")}>{t("posts.all")}</button>
            {Object.entries(CATEGORIES).map(([key, c]) => (
              <button key={key} className={"chip" + (category === key ? " active" : "")} onClick={() => setCategory(key)}>
                {c.icon} {t(`cat.${key}`)}
              </button>
            ))}
          </div>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t("posts.sort")}>
            <option value="nearest">{t("posts.nearest")}</option>
            <option value="newest">{t("posts.newest")}</option>
            {type === "idea" && <option value="popular">{t("posts.popular")}</option>}
          </select>
          {type === "need" && (
            <label className="check">
              <input type="checkbox" checked={hideResolved} onChange={(e) => setHideResolved(e.target.checked)} /> {t("posts.hideResolved")}
            </label>
          )}
          <input className="search" type="search" placeholder={t("posts.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>

        <div className="grid">
          {list.length ? (
            list.map((p) => <PostCard key={p.id} post={p} distance={p.distance} actions={actions} />)
          ) : (
            <p className="empty">{t("posts.empty")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
