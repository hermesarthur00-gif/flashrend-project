"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Mesure d'audience sans cookie : une page vue par changement de page. */
export function Track() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (navigator.webdriver) return;
    // Référent externe uniquement à l'arrivée sur le site ; ensuite la navigation est interne.
    const r = first.current ? document.referrer : "";
    first.current = false;
    const data = JSON.stringify({ p: path, r });
    if (!navigator.sendBeacon?.("/api/v", data)) fetch("/api/v", { method: "POST", body: data, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
