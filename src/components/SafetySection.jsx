const MEASURES = [
  ["🛡️", "Scam detection", "Posts that ask for deposits, payments or bank/card details are blocked. Suspicious private messages are flagged with a warning."],
  ["🔑", "No phishing", "Messages asking for passwords, PINs or verification codes can't be sent at all."],
  ["🆕", "New member limits", "Members who joined in the last 7 days are labeled, can't post links and can only start 3 new conversations a day."],
  ["🚩", "Community reports", "Content reported by 3 neighbors is hidden automatically. Accounts reported by 5 neighbors are suspended."],
  ["🚫", "Blocking", "Block anyone with one click. Reporting a scam blocks the sender for you automatically."],
  ["📍", "Location privacy", "Exact addresses are never shown. Locations on the map are moved randomly by up to ~150 m."],
];

export default function SafetySection() {
  return (
    <section id="safety" className="section section-alt">
      <div className="container">
        <h2 className="section-title">Your safety comes first</h2>
        <p className="section-sub">
          Help on supportTown is always free. If anyone asks you for money, a deposit or bank details, it's a scam: report it.
        </p>
        <div className="reasons safety-grid">
          {MEASURES.map(([icon, title, desc]) => (
            <div className="reason" key={title}>
              <span className="reason-icon">{icon}</span>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
