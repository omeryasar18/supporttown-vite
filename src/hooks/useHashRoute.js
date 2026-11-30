import { useEffect, useState } from "react";

// Tiny hash router: "#/messages/4" → { page: "messages", id: 4 }
// Plain anchors like "#needs" stay on the home page.
function parse() {
  const hash = window.location.hash;
  if (!hash.startsWith("#/")) return { page: "home", id: null, anchor: hash.slice(1) };
  const [page, value] = hash.slice(2).split("/");
  if (page === "verify") return { page, token: value || "", anchor: "" };
  return { page, id: value ? Number(value) : null, anchor: "" };
}

export default function useHashRoute() {
  const [route, setRoute] = useState(parse);

  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}

export const navigate = (hash) => {
  window.location.hash = hash;
};
