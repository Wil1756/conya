"use client";

import { useEffect, useState } from "react";

export default function PwaClient() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);

    function goOffline() {
      setOffline(true);
    }
    function goOnline() {
      setOffline(false);
    }

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Offline mode is optional. The app still works online.
      });
    }

    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="cb-offline" role="status" aria-live="polite">
      <span className="cb-offline-dot" aria-hidden="true" />
      Offline. Local mode still works. Pages you opened before stay available.
    </div>
  );
}
