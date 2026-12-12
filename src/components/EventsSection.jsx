import { useEffect, useRef, useState } from "react";
import { useToast } from "../context/ToastContext.jsx";
import { dayKey, formatDate, weatherInfo } from "../utils/helpers.js";
import { downloadIcs, googleCalendarUrl } from "../utils/calendar.js";
import { useI18n } from "../context/LanguageContext.jsx";

function CalendarMenu({ ev }) {
  const toast = useToast();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const download = () => {
    downloadIcs(ev);
    setOpen(false);
    toast(t("calendar.downloaded"));
  };

  return (
    <div className="cal-menu" ref={ref}>
      <button
        className="btn btn-sm btn-ghost"
        onClick={() => setOpen((o) => !o)}
        title={t("calendar.add")}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        📅
      </button>
      {open && (
        <div className="cal-menu-list" role="menu">
          <a role="menuitem" href={googleCalendarUrl(ev)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            {t("calendar.google")}
          </a>
          <button type="button" role="menuitem" onClick={download}>{t("calendar.ics")}</button>
        </div>
      )}
    </div>
  );
}

function WeatherBadge({ weather }) {
  const { t } = useI18n();
  if (!weather) return null;
  const [icon, labelKey] = weatherInfo(weather.code);
  const label = t(labelKey);
  return (
    <span className={"weather" + (weather.rain >= 60 ? " warn" : "")}>
      {icon} {label} · {weather.tmax}°C · ☔ {weather.rain}%
    </span>
  );
}

function EventCard({ ev, weather, onJoin, onReport }) {
  const toast = useToast();
  const { t } = useI18n();

  // Web Share API, falling back to the Clipboard API
  const share = async () => {
    const text = `${ev.title} · ${formatDate(ev.startsAt)} · ${ev.place} (supportTown)`;
    try {
      if (navigator.share) {
        await navigator.share({ title: ev.title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast(t("events.copied"));
    } catch (e) {
      if (e.name !== "AbortError") toast(t("events.shareUnsupported"));
    }
  };

  return (
    <article className="card event">
      <div className="card-top">
        <span className="tag">{t("events.tag")}</span>
        <span>📍 {ev.place}</span>
      </div>
      <h3>{ev.title}</h3>
      <p>{ev.description}</p>
      <span className="meta">🕒 {formatDate(ev.startsAt)}</span>
      <span className="meta">
        {t("events.organizedBy")} <a href={`#/user/${ev.organizer.id}`} className="author-link">{ev.organizer.name}</a>
      </span>
      <WeatherBadge weather={weather} />
      <div className="card-foot">
        <span className="participants">{t("events.going", { n: ev.participants })}</span>
        <div className="actions">
          <button className="btn btn-sm btn-ghost" onClick={share} title={t("events.share")}>🔗</button>
          <CalendarMenu ev={ev} />
          {!ev.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onReport("event", ev.id, ev.title)} title={t("common.report")}>🚩</button>
          )}
          <button className={"btn btn-sm " + (ev.joinedByMe ? "btn-done" : "btn-primary")} onClick={() => onJoin(ev)}>
            {ev.joinedByMe ? t("events.youreGoing") : t("events.join")}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function EventsSection({ events, weather, onJoin, onCreate, onReport }) {
  const { t } = useI18n();
  return (
    <section id="events" className="section section-alt">
      <div className="container">
        <div className="section-head">
          <h2 className="section-title">{t("events.title")}</h2>
          <button className="btn btn-primary" onClick={onCreate}>{t("events.create")}</button>
        </div>
        <p className="section-sub">{t("events.weather")}</p>
        <div className="grid">
          {events.length ? (
            events.map((ev) => (
              <EventCard
                key={ev.id}
                ev={ev}
                weather={weather[dayKey(new Date(ev.startsAt))]}
                onJoin={onJoin}
                onReport={onReport}
              />
            ))
          ) : (
            <p className="empty">{t("events.empty")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
