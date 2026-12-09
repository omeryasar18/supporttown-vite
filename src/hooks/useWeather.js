import { useEffect, useState } from "react";

// Open-Meteo weather API (16-day daily forecast)
export default function useWeather(coords) {
  const [byDay, setByDay] = useState({});

  useEffect(() => {
    const ctrl = new AbortController();
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}` +
      `&daily=weather_code,temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=16`;

    fetch(url, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        const map = {};
        d.daily.time.forEach((t, i) => {
          map[t] = {
            code: d.daily.weather_code[i],
            tmax: Math.round(d.daily.temperature_2m_max[i]),
            rain: d.daily.precipitation_probability_max[i],
          };
        });
        setByDay(map);
      })
      .catch(() => {});

    return () => ctrl.abort();
  }, [coords.lat, coords.lng]);

  return byDay;
}
