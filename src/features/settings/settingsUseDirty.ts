/* Settings hook: reports a section's unsaved-changes state to the page (and clears it on unmount). */
import { useEffect, useRef } from "react";

export function useSettingsDirty(dirty: boolean, onDirtyChange: (dirty: boolean) => void): void {
  const cb = useRef(onDirtyChange);
  cb.current = onDirtyChange;
  useEffect(() => {
    cb.current(dirty);
  }, [dirty]);
  useEffect(
    () => () => {
      cb.current(false);
    },
    [],
  );
}
