import React, { useState } from "react";
import { Download, Share, PlusSquare, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall.ts";

interface PWAInstallButtonProps {
  variant?: "dark" | "light" | "sidebar";
  className?: string;
}

export function PWAInstallButton({
  variant = "light",
  className = "",
}: PWAInstallButtonProps) {
  const { canInstall, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || !canInstall) return null;

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === "ios") {
      setShowIOSGuide(true);
    }
  };

  const styles =
    variant === "dark"
      ? "min-h-[42px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
      : variant === "sidebar"
      ? "w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#1E2A78] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
      : "min-h-[40px] px-4 py-2 rounded-xl bg-[#0F1B4C] hover:bg-[#1E2A78] text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap";

  return (
    <>
      <button onClick={handleClick} className={`${styles} ${className}`}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isIOS ? "Add to Home Screen" : "Install App"}</span>
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm">
          <div className="bg-white text-[#0F172A] rounded-3xl border border-[#DCE3F5] max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg">Install SwayamSetu</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Add SwayamSetu to your iPhone or iPad Home Screen for full-screen access.
                </p>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 rounded-xl bg-[#F8FAFF] flex items-center justify-center cursor-pointer"
                aria-label="Close guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-3 text-xs text-[#334155]">
              <li className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFF]">
                <Share className="w-4 h-4 text-[#3B4FE4] shrink-0" />
                <span>
                  Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFF]">
                <PlusSquare className="w-4 h-4 text-[#3B4FE4] shrink-0" />
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#3B4FE4] text-white font-display font-bold text-xs cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
