import { useEffect, useRef } from "react";
import L from "leaflet";
import { CATEGORIES } from "../data/constants.js";
import { escapeHTML } from "../utils/helpers.js";
import { useI18n } from "../context/LanguageContext.jsx";

const COLORS = { me: "#2f9e6e", need: "#e0565b", idea: "#8b5cf6", event: "#f08a3c" };

// Leaflet + OpenStreetMap map
export default function NeighborhoodMap({ center, located, loading, posts, events, onLocate }) {
  const { t } = useI18n();
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  // Create the map once
  useEffect(() => {
    const map = L.map(elRef.current, { scrollWheelZoom: false }).setView([center.lat, center.lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to the new center when it changes
  useEffect(() => {
    mapRef.current?.flyTo([center.lat, center.lng], 15, { duration: 1.2 });
  }, [center.lat, center.lng]);

  // Draw markers
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const marker = (lat, lng, color, radius) =>
      L.circleMarker([lat, lng], { radius, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 }).addTo(layer);

    if (located) {
      L.circle([center.lat, center.lng], { radius: 700, color: COLORS.me, weight: 1, fillOpacity: 0.06 }).addTo(layer);
    }

    posts
      .filter((p) => p.status !== "resolved")
      .forEach((p) =>
        marker(p.lat, p.lng, COLORS[p.type], 9).bindPopup(
          `<b>${escapeHTML(p.title)}</b><br>${CATEGORIES[p.category]?.icon ?? ""} ${escapeHTML(p.author.name)}<br><a href="#posts">${escapeHTML(t("map.seePosts"))}</a>`
        )
      );

    events.forEach((e) =>
      marker(e.lat, e.lng, COLORS.event, 9).bindPopup(
        `<b>${escapeHTML(e.title)}</b><br>📍 ${escapeHTML(e.place)}<br>👥 ${escapeHTML(t("map.going", { n: e.participants }))}<br><a href="#events">${escapeHTML(t("map.seeEvents"))}</a>`
      )
    );

    if (located) marker(center.lat, center.lng, COLORS.me, 11).bindTooltip(t("map.here"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, located, posts, events, t]);

  return (
    <div className="map-wrap">
      <div ref={elRef} className="map" />
      {!located && (
        <div className="map-overlay">
          <p>{t("map.overlay")}</p>
          <button className="btn btn-primary" onClick={onLocate} disabled={loading}>
            {loading ? t("map.locating") : t("map.shareButton")}
          </button>
        </div>
      )}
    </div>
  );
}

export { COLORS };
