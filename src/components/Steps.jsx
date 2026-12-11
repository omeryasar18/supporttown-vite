import { useI18n } from "../context/LanguageContext.jsx";

const STEPS = [1, 2, 3, 4]; // texts: steps.<n>.title / steps.<n>.desc in src/i18n

export default function Steps() {
  const { t } = useI18n();
  return (
    <section id="how" className="section">
      <div className="container">
        <h2 className="section-title">{t("steps.title")}</h2>
        <div className="steps">
          {STEPS.map((n) => (
            <div className="step" key={n}>
              <div className="step-num">{n}</div>
              <h3>{t(`steps.${n}.title`)}</h3>
              <p>{t(`steps.${n}.desc`)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
