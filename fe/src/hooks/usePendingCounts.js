import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

// Panggil ini setelah approve/reject supaya badge langsung diperbarui
export const refreshPendingCounts = () =>
  window.dispatchEvent(new Event("pending-counts:refresh"));

export default function usePendingCounts(intervalMs = 60000) {
  const [counts, setCounts] = useState({});

  const load = useCallback(async () => {
    try {
      const response = await api.get("/approvals/pending-counts");
      setCounts(response.data?.data || {});
    } catch {
      // Endpoint belum ada atau gagal: badge tidak ditampilkan
    }
  }, []);

  useEffect(() => {
    load();

    const timer = setInterval(load, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pending-counts:refresh", load);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pending-counts:refresh", load);
    };
  }, [load, intervalMs]);

  return counts;
}
