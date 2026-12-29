import React, { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineIndicator() {
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:right-auto z-50 px-4 py-2.5 rounded-2xl bg-[#0F1B4C] text-white border border-[#FBBF24]/50 shadow-xl flex items-center gap-2.5 text-xs font-medium no-print"
    >
      <WifiOff className="w-4 h-4 text-[#FDE68A] shrink-0" />
      <span>
        You&apos;re offline. Saved plans and local progress remain available; AI features resume when reconnected.
      </span>
    </div>
  );
}
