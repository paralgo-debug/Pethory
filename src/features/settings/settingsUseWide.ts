/* Settings hook: true on wide screens (side list + content), false on phones (list OR content). */
import { useEffect, useState } from "react";

const QUERY = "(min-width: 1024px)";

export function useSettingsIsWide(): boolean {
  const [wide, setWide] = useState<boolean>(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia(QUERY);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return wide;
}
