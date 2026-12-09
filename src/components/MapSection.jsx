import NeighborhoodMap, { COLORS } from "./NeighborhoodMap.jsx";

const LEGEND = [
  [COLORS.me, "You"],
  [COLORS.need, "Need"],
  [COLORS.idea, "Idea"],
  [COLORS.event, "Event"],
];

export default function MapSection({ loc, ...mapProps }) {
  const { posts, events } = mapProps;
  const openNeeds = posts.filter((p) => p.type === "need" && p.status !== "resolved").length;
  const ideas = posts.filter((p) => p.type === "idea").length;

  return (
    <section id="neighborhood" className="section section-alt">
      <div className="container">
        <h2 className="section-title">My Neighborhood</h2>
        <p className="section-sub">
          {loc.status === "ready"
            ? `${loc.name} · ${openNeeds} open needs, ${ideas} ideas and ${events.length} upcoming events.`
            : "Share your location to see needs, ideas and events around you on a real map."}
          {" "}Locations on the map are approximate (±150 m) to protect members' privacy.
        </p>
        <NeighborhoodMap {...mapProps} />
        <div className="legend">
          {LEGEND.map(([color, label]) => (
            <span key={label}>
              <i className="dot" style={{ background: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
