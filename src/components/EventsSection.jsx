import { useEffect, useRef, useState } from "react";
import { useToast } from "../context/ToastContext.jsx";
import { dayKey, formatDate, weatherInfo } from "../utils/helpers.js";
import { downloadIcs, googleCalendarUrl } from "../utils/calendar.js";

function CalendarMenu({ ev }) {
  const toast = useToast();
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
    toast("Calendar file downloaded 📅");
  };

  return (
    <div className="cal-menu" ref={ref}>
      <button
        className="btn btn-sm btn-ghost"
        onClick={() => setOpen((o) => !o)}
        title="Add to calendar"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        📅
      </button>
      {open && (
        <div className="cal-menu-list" role="menu">
          <a role="menuitem" href={googleCalendarUrl(ev)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            Google Calendar
          </a>
          <button type="button" role="menuitem" onClick={download}>Apple / Outlook (.ics)</button>
        </div>
      )}
    </div>
  );
}

function WeatherBadge({ weather }) {
  if (!weather) return null;
  const [icon, label] = weatherInfo(weather.code);
  return (
    <span className={"weather" + (weather.rain >= 60 ? " warn" : "")}>
      {icon} {label} · {weather.tmax}°C · ☔ {weather.rain}%
    </span>
  );
}

function EventCard({ ev, weather, onJoin, onReport }) {
  const toast = useToast();

  // Web Share API, falling back to the Clipboard API
  const share = async () => {
    const text = `${ev.title} · ${formatDate(ev.startsAt)} · ${ev.place} (supportTown)`;
    try {
      if (navigator.share) {
        await navigator.share({ title: ev.title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast("Event details copied to clipboard 📋");
    } catch (e) {
      if (e.name !== "AbortError") toast("Sharing is not supported.");
    }
  };

  return (
    <article className="card event">
      <div className="card-top">
        <span className="tag">📅 Event</span>
        <span>📍 {ev.place}</span>
      </div>
      <h3>{ev.title}</h3>
      <p>{ev.description}</p>
      <span className="meta">🕒 {formatDate(ev.startsAt)}</span>
      <span className="meta">
        Organized by <a href={`#/user/${ev.organizer.id}`} className="author-link">{ev.organizer.name}</a>
      </span>
      <WeatherBadge weather={weather} />
      <div className="card-foot">
        <span className="participants">👥 {ev.participants} going</span>
        <div className="actions">
          <button className="btn btn-sm btn-ghost" onClick={share} title="Share">🔗</button>
          <CalendarMenu ev={ev} />
          {!ev.isMine && (
            <button className="btn btn-sm btn-ghost" onClick={() => onReport("event", ev.id, ev.title)} title="Report">🚩</button>
          )}
          <button className={"btn btn-sm " + (ev.joinedByMe ? "btn-done" : "btn-primary")} onClick={() => onJoin(ev)}>
            {ev.joinedByMe ? "✓ You're going" : "Join"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function EventsSection({ events, weather, onJoin, onCreate, onReport }) {
  return (
    <section id="events" className="section section-alt">
      <div className="container">
        <div className="section-head">
          <h2 className="section-title">Neighborhood events</h2>
          <button className="btn btn-primary" onClick={onCreate}>+ Organize an Event</button>
        </div>
        <p className="section-sub">Live weather forecasts from Open-Meteo.</p>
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
            <p className="empty">No upcoming events. Be the first to organize one!</p>
          )}
        </div>
      </div>
    </section>
  );
}
