import { useI18n } from "../context/LanguageContext.jsx";

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <a href="#" className="logo">support<span>Town</span></a>
        <p>{t("footer.tagline")}</p>
        <small>{t("footer.credits")}</small>
      </div>
    </footer>
  );
}
