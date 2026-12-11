import NeighborhoodMap, { COLORS } from "./NeighborhoodMap.jsx";
import { useI18n } from "../context/LanguageContext.jsx";

const LEGEND = [
  [COLORS.me, "map.me"],
  [COLORS.need, "type.need"],
  [COLORS.idea, "type.idea"],
  [COLORS.event, "events.tag"],
];

export default function MapSection({ loc, ...mapProps }) {
  const { t } = useI18n();
  const { posts, events } = mapProps;
  const openNeeds = posts.filter((p) => p.type === "need" && p.status !== "resolved").length;
  const ideas = posts.filter((p) => p.type === "idea").length;

  return (
    <section id="neighborhood" className="section section-alt">
      <div className="container">
        <h2 className="section-title">{t("map.title")}</h2>
        <p className="section-sub">
          {loc.status === "ready"
            ? t("map.summary", { name: loc.name, needs: openNeeds, ideas, events: events.length })
            : t("map.share")}
          {" "}{t("map.privacy")}
        </p>
        <NeighborhoodMap {...mapProps} />
        <div className="legend">
          {LEGEND.map(([color, key]) => (
            <span key={key}>
              <i className="dot" style={{ background: color }} />
              {t(key).replace(/^📅 /, "")}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
