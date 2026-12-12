import { useI18n } from "../context/LanguageContext.jsx";

const ICONS = ["🛡️", "🔑", "🆕", "🚩", "🚫", "📍"]; // texts: safety.<n>.title / safety.<n>.desc in src/i18n

export default function SafetySection() {
  const { t } = useI18n();
  return (
    <section id="safety" className="section section-alt">
      <div className="container">
        <h2 className="section-title">{t("safety.title")}</h2>
        <p className="section-sub">{t("safety.sub")}</p>
        <div className="reasons safety-grid">
          {ICONS.map((icon, i) => (
            <div className="reason" key={icon}>
              <span className="reason-icon">{icon}</span>
              <h3>{t(`safety.${i + 1}.title`)}</h3>
              <p>{t(`safety.${i + 1}.desc`)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
