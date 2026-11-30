import { useCallback, useState } from "react";
import { DEFAULT_LABEL, DEFAULT_LOC } from "../data/constants.js";

// Geolocation API + Nominatim (OpenStreetMap) reverse geocoding
export default function useNeighborhood() {
  const [state, setState] = useState({ status: "idle", coords: null, name: "", denied: false });

  const locate = useCallback(() => {
    setState((s) => ({ ...s, status: "loading" }));

    const resolve = async (coords, fallbackName, denied) => {
      let name = fallbackName;
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=en&lat=${coords.lat}&lon=${coords.lng}`;
        const res = await fetch(url);
        if (res.ok) {
          const a = (await res.json()).address || {};
          const local = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.village || a.town || a.municipality;
          const city = a.city || a.town || a.province || a.state;
          if (local || city) name = [...new Set([local, city].filter(Boolean))].join(", ");
          if (denied) name += " (default)";
        }
      } catch {
        /* network error: keep the fallback name */
      }
      setState({ status: "ready", coords, name, denied });
    };

    if (!("geolocation" in navigator)) {
      resolve(DEFAULT_LOC, DEFAULT_LABEL, true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }, "Your neighborhood", false),
      () => resolve(DEFAULT_LOC, DEFAULT_LABEL, true),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  return [state, locate];
}
