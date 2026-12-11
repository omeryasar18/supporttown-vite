import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useI18n } from "../context/LanguageContext.jsx";
import { LANGUAGES } from "../i18n/index.js";

const LINKS = [
  ["#how", "nav.how"],
  ["#neighborhood", "nav.map"],
  ["#posts", "nav.posts"],
  ["#events", "nav.events"],
  ["#safety", "nav.safety"],
];

function LanguageSelect() {
  const { lang, setLang, t } = useI18n();
  return (
    <label className="lang-select" title={t("nav.language")}>
      <span aria-hidden="true">🌐</span>
      <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t("nav.language")}>
        {Object.entries(LANGUAGES).map(([code, l]) => (
          <option key={code} value={code}>{l.short} · {l.label}</option>
        ))}
      </select>
    </label>
  );
}

export default function Navbar({ unread, onLogin, onSignup, onLogout }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={"navbar" + (scrolled ? " scrolled" : "")}>
      <div className="container nav-inner">
        <a href="#" className="logo">support<span>Town</span></a>
        <nav className={"nav-links" + (open ? " open" : "")}>
          {LINKS.map(([href, key]) => (
            <a key={href} href={href} onClick={() => setOpen(false)}>{t(key)}</a>
          ))}
        </nav>

        <div className="nav-user">
          <LanguageSelect />
          {user ? (
            <>
              <a href="#/messages" className="icon-link" title={t("nav.messages")} aria-label={t("nav.messages")}>
                💬{unread > 0 && <span className="count-badge">{unread > 9 ? "9+" : unread}</span>}
              </a>
              <a href={`#/user/${user.id}`} className="avatar-link" title={t("nav.profile")}>
                <span className="avatar sm">{user.name[0]}</span>
                <span className="avatar-name">{user.name.split(" ")[0]}</span>
              </a>
              {user.role === "admin" && <a href="#/admin" className="btn btn-ghost btn-sm">{t("nav.admin")}</a>}
              <button className="btn btn-ghost btn-sm" onClick={onLogout}>{t("common.logout")}</button>
            </>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" onClick={onLogin}>{t("common.login")}</button>
              <button className="btn btn-primary btn-sm" onClick={onSignup}>{t("common.signup")}</button>
            </>
          )}
        </div>
        <button className="menu-toggle" aria-label={t("nav.menu")} onClick={() => setOpen((o) => !o)}>☰</button>
      </div>
    </header>
  );
}
