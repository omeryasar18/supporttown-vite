const STEPS = [
  ["Join your neighborhood", "Sign up and share your location to see needs, ideas and events around you."],
  ["Share a need or an idea", "Groceries for an elderly neighbor, tutoring for a student, or an idea to improve your street."],
  ["Offer support", "Click “I can help” and message your neighbor privately to arrange the details."],
  ["Act together", "Join neighborhood events with one click, like a riverside clean-up."],
];

export default function Steps() {
  return (
    <section id="how" className="section">
      <div className="container">
        <h2 className="section-title">How does it work?</h2>
        <div className="steps">
          {STEPS.map(([title, desc], i) => (
            <div className="step" key={title}>
              <div className="step-num">{i + 1}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
