const ITEMS = [
  ["🧊", "It gives you a reason to meet", "Getting to know the person next door is hard. A shared activity breaks the ice naturally."],
  ["👀", "It makes help visible", "Many people want to help but don't know who needs what. supportTown fills that gap."],
  ["🏡", "It builds trust and belonging", "People who know their neighbors care for their neighborhood. It becomes cleaner, safer and more supportive."],
  ["🌱", "Small steps, big impact", "What one person can't do alone, 20 neighbors can do in an afternoon."],
];

export default function Reasons() {
  return (
    <section id="why" className="section">
      <div className="container">
        <h2 className="section-title">Why does it matter?</h2>
        <div className="reasons">
          {ITEMS.map(([icon, title, desc]) => (
            <div className="reason" key={title}>
              <span className="reason-icon">{icon}</span>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
        <div className="manifesto">
          supportTown is not social media, it's a <strong>neighborhood solidarity network</strong>. Instead of
          collecting likes behind a screen, it brings people out to the streets, the park and the riverside, and
          brings them closer together.
        </div>
      </div>
    </section>
  );
}
