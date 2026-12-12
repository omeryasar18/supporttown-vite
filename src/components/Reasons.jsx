import { useI18n } from "../context/LanguageContext.jsx";

const ICONS = ["🧊", "👀", "🏡", "🌱"]; // texts: reasons.<n>.title / reasons.<n>.desc in src/i18n

export default function Reasons() {
  const { t } = useI18n();
  return (
    <section id="why" className="section">
      <div className="container">
        <h2 className="section-title">{t("reasons.title")}</h2>
        <div className="reasons">
          {ICONS.map((icon, i) => (
            <div className="reason" key={icon}>
              <span className="reason-icon">{icon}</span>
              <h3>{t(`reasons.${i + 1}.title`)}</h3>
              <p>{t(`reasons.${i + 1}.desc`)}</p>
            </div>
          ))}
        </div>
        <div className="manifesto">
          {t("reasons.manifesto.before")}<strong>{t("reasons.manifesto.strong")}</strong>{t("reasons.manifesto.after")}
        </div>
      </div>
    </section>
  );
}
