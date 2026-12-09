import { useEffect, useRef } from "react";
import useCountUp from "../hooks/useCountUp.js";
import { HERO_MAIN, HERO_TILES } from "../data/heroImages.js";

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
  const sectionRef = useRef(null);
  useScrollProgress(sectionRef);

  const status =
    loc.status === "loading"
      ? "📡 Getting your location…"
      : loc.status === "ready"
        ? loc.denied
          ? `⚠️ No location access, showing ${loc.name}`
          : `✓ Your neighborhood: ${loc.name}`
        : "";

  return (
    <>
      <section className="phero" ref={sectionRef} aria-label="Welcome to supportTown">
        <div className="phero-stage">
          <div className="phero-frame">
            <img className="phero-img" src={HERO_MAIN.src} alt={HERO_MAIN.alt} />
            <div className="phero-shade" />
            <div className="phero-content">
              <span className="badge badge-light">Neighborhood solidarity network</span>
              <h1>
                Know your neighbors,<br />
                <span className="highlight">strengthen your neighborhood.</span>
              </h1>
              <p className="slogan">“Neighborliness starts again: help is one click away, support is one step closer.”</p>
              <div className="hero-actions">
                <button className="btn btn-primary" onClick={onLocate} disabled={loc.status === "loading"}>
                  📍 Show My Neighborhood
                </button>
                {user ? (
                  <a href="#posts" className="btn btn-light">Offer Help</a>
                ) : (
                  <button className="btn btn-light" onClick={onSignup}>Join supportTown</button>
                )}
              </div>
              <p className="loc-status">{status}</p>
            </div>
          </div>

          {HERO_TILES.map((tile, i) => (
            <figure key={tile.src} className={`phero-tile tile-${i + 1}`} style={{ "--speed": tile.speed }}>
              <img src={tile.src} alt={tile.alt} loading="lazy" />
              <figcaption>{tile.caption}</figcaption>
            </figure>
          ))}

          <div className="phero-scroll" aria-hidden="true">Scroll <span>↓</span></div>
        </div>
      </section>

      <section className="stats-band">
        <div className="container">
          <p className="stats-intro">
            supportTown connects you with the neighbors around you. Not through chatting, but by doing things together.
          </p>
          <div className="stats-row">
            <Stat value={stats.members} label="Members" />
            <Stat value={stats.helped} label="Needs fulfilled" />
            <Stat value={stats.events} label="Upcoming events" />
          </div>
        </div>
      </section>
    </>
  );
}
