// Hook that loads services and categories; stale responses never overwrite newer ones.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ServiceCategoryRow, ServiceRow } from "../../lib/database.types";
import { fetchServicesData, servicesErrorMessage } from "./servicesApi";

export function useServicesData(establishmentId: string | null) {
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  /** silent = keep the current screen while refreshing. Returns false if a silent refresh failed. */
  const reload = useCallback(
    async (silent: boolean): Promise<boolean> => {
      if (!establishmentId) {
        setLoading(false);
        return false;
      }
      const requestId = ++requestRef.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await fetchServicesData(establishmentId);
        if (requestId !== requestRef.current) return true;
        setServices(data.services);
        setCategories(data.categories);
        setError(null);
        setLoading(false);
        return true;
      } catch (e) {
        if (requestId !== requestRef.current) return true;
        if (!silent) {
          setError(servicesErrorMessage(e));
          setLoading(false);
        }
        return false;
      }
    },
    [establishmentId],
  );

  useEffect(() => {
    void reload(false);
    return () => {
      requestRef.current += 1;
    };
  }, [reload]);

  return { services, categories, loading, error, reload };
}
