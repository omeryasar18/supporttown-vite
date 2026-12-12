import { useEffect, useRef } from "react";
import useCountUp from "../hooks/useCountUp.js";
import { HERO_MAIN, HERO_TILES } from "../data/heroImages.js";
import { useI18n } from "../context/LanguageContext.jsx";

function Stat({ value, label }) {
  const v = useCountUp(value);
  return (
    <div className="stat">
      <strong>{v}</strong>
      <span>{label}</span>
    </div>
  );
}

// Writes how far the user has scrolled through the element (0 → 1) into the CSS variable --p.
// All animation is done in CSS from that one number, so React doesn't re-render on scroll.
function useScrollProgress(ref) {
  useEffect(() => {
    const el = ref.current;
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      const progress = distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : 0;
      el.style.setProperty("--p", progress.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref]);
}

export default function Hero({ loc, onLocate, stats, user, onSignup }) {
  const { t } = useI18n();
  const sectionRef = useRef(null);
  useScrollProgress(sectionRef);

  const status =
    loc.status === "loading"
      ? t("hero.locating")
      : loc.status === "ready"
        ? t(loc.denied ? "hero.denied" : "hero.yours", { name: loc.name })
        : "";

  return (
    <>
      <section className="phero" ref={sectionRef} aria-label={t("hero.aria")}>
        <div className="phero-stage">
          <div className="phero-frame">
            <img className="phero-img" src={HERO_MAIN.src} alt={t(HERO_MAIN.alt)} />
            <div className="phero-shade" />
            <div className="phero-content">
              <span className="badge badge-light">{t("hero.badge")}</span>
              <h1>
                {t("hero.title1")}<br />
                <span className="highlight">{t("hero.title2")}</span>
              </h1>
              <p className="slogan">{t("hero.slogan")}</p>
              <div className="hero-actions">
                <button className="btn btn-primary" onClick={onLocate} disabled={loc.status === "loading"}>
                  {t("hero.locate")}
                </button>
                {user ? (
                  <a href="#posts" className="btn btn-light">{t("hero.offer")}</a>
                ) : (
                  <button className="btn btn-light" onClick={onSignup}>{t("hero.join")}</button>
                )}
              </div>
              <p className="loc-status">{status}</p>
            </div>
          </div>

          {HERO_TILES.map((tile, i) => (
            <figure key={tile.src} className={`phero-tile tile-${i + 1}`} style={{ "--speed": tile.speed }}>
              <img src={tile.src} alt={t(`img.${tile.key}.alt`)} loading="lazy" />
              <figcaption>{t(`img.${tile.key}.caption`)}</figcaption>
            </figure>
          ))}

          <div className="phero-scroll" aria-hidden="true">{t("hero.scroll")} <span>↓</span></div>
        </div>
      </section>

      <section className="stats-band">
        <div className="container">
          <p className="stats-intro">{t("hero.intro")}</p>
          <div className="stats-row">
            <Stat value={stats.members} label={t("hero.members")} />
            <Stat value={stats.helped} label={t("hero.helped")} />
            <Stat value={stats.events} label={t("hero.events")} />
          </div>
        </div>
      </section>
    </>
  );
}
