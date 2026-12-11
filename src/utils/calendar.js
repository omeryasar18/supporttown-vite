// Calendar export for events: .ics file (Apple Calendar, Outlook, ...) and Google Calendar link
import { translate } from "../i18n/index.js";

const EVENT_HOURS = 2;
const details = (ev) => `${ev.description || ""}\n\n${translate("calendar.organizedBy", { name: ev.organizer.name })}`.trim();

const icsDate = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

// RFC 5545: backslash, comma and semicolon must be escaped, newlines written as \n
const icsText = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// RFC 5545: lines longer than 75 bytes are folded (continuation lines start with a space)
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const charSize = new TextEncoder().encode(char).length;
    if (size + charSize > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += charSize;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const eventTimes = (ev) => {
  const start = new Date(ev.startsAt);
  return { start, end: new Date(start.getTime() + EVENT_HOURS * 36e5) };
};

export function buildIcs(ev) {
  const { start, end } = eventTimes(ev);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//supportTown//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:event-${ev.id}@supporttown`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(ev.title)}`,
    `LOCATION:${icsText(ev.place)}`,
    `DESCRIPTION:${icsText(details(ev))}`,
    `GEO:${ev.lat};${ev.lng}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(ev.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}

// File name without characters Windows/macOS don't allow
export const icsFileName = (ev) => `${ev.title.replace(/[\\/:*?"<>|]+/g, "").trim().slice(0, 60) || "event"}.ics`;

export function downloadIcs(ev) {
  const url = URL.createObjectURL(new Blob([buildIcs(ev)], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: icsFileName(ev) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function googleCalendarUrl(ev) {
  const { start, end } = eventTimes(ev);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${icsDate(start)}/${icsDate(end)}`,
    details: details(ev),
    location: ev.place,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
