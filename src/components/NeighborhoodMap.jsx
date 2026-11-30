import { useEffect, useRef } from "react";
import L from "leaflet";
import { CATEGORIES } from "../data/constants.js";
import { escapeHTML } from "../utils/helpers.js";

const COLORS = { me: "#2f9e6e", need: "#e0565b", idea: "#8b5cf6", event: "#f08a3c" };

// Leaflet + OpenStreetMap map
export default function NeighborhoodMap({ center, located, loading, posts, events, onLocate }) {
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
          `<b>${escapeHTML(p.title)}</b><br>${CATEGORIES[p.category]?.icon ?? ""} ${escapeHTML(p.author.name)}<br><a href="#posts">See posts →</a>`
        )
      );

    events.forEach((e) =>
      marker(e.lat, e.lng, COLORS.event, 9).bindPopup(
        `<b>${escapeHTML(e.title)}</b><br>📍 ${escapeHTML(e.place)}<br>👥 ${e.participants} going<br><a href="#events">See events →</a>`
      )
    );

    if (located) marker(center.lat, center.lng, COLORS.me, 11).bindTooltip("You are here");
  }, [center.lat, center.lng, located, posts, events]);

  return (
    <div className="map-wrap">
      <div ref={elRef} className="map" />
      {!located && (
        <div className="map-overlay">
          <p>📍 Share your location to see your neighborhood</p>
          <button className="btn btn-primary" onClick={onLocate} disabled={loading}>
            {loading ? "Getting location…" : "Share My Location"}
          </button>
        </div>
      )}
    </div>
  );
}

export { COLORS };
