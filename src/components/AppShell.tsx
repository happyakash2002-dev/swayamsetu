import React, { useState } from "react";
import {
  Home,
  Target,
  Calendar,
  BookOpen,
  Gamepad2,
  ClipboardCheck,
  TrendingUp,
  MessageCircle,
  Settings,
  Shield,
  FileText,
  Menu,
  X,
} from "lucide-react";
import { AppState, NavSection } from "../types.ts";
import { LearnerAvatar, SwayamSetuLogo } from "./Artwork.tsx";
import { PWAInstallButton } from "./PWAInstallButton.tsx";
import { getLevelInfo } from "../utils/gamification.ts";

interface AppShellProps {
  state: AppState;
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onSwitchMode: (mode: "personal" | "demo") => void;
  children: React.ReactNode;
}

const DESKTOP_NAV: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "goals", label: "My Goals", icon: Target },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "library", label: "Resource Library", icon: BookOpen },
  { id: "arena", label: "Brain Arena", icon: Gamepad2 },
  { id: "assessments", label: "Assessments", icon: ClipboardCheck },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "coach", label: "AI Coach", icon: MessageCircle },
  { id: "settings", label: "Profile & Settings", icon: Settings },
];

const MOBILE_TABS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "library", label: "Library", icon: BookOpen },
  { id: "arena", label: "Arena", icon: Gamepad2 },
  { id: "coach", label: "Coach", icon: MessageCircle },
];

export function AppShell({
  state,
  activeSection,
  onNavigate,
  onSwitchMode,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const level = getLevelInfo(state.xp);

  const go = (sec: NavSection) => {
    onNavigate(sec);
    setDrawerOpen(false);
  };

  return (
    <div
      className={`min-h-screen flex flex-col lg:flex-row bg-[#F3F6FF] ${
        state.profile.reducedMotion ? "reduced-motion" : ""
      } ${state.profile.highContrast ? "high-contrast" : ""} ${
        state.profile.fontScale === "lg"
          ? "font-scale-lg"
          : state.profile.fontScale === "xl"
          ? "font-scale-xl"
          : ""
      }`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8F0] z-30 no-print">
        <div className="px-6 py-5 flex items-center gap-2.5 border-b border-[#F1F5F9]">
          <SwayamSetuLogo className="w-8 h-8 shrink-0" />
          <span className="font-display font-extrabold text-xl text-[#0F172A] tracking-tight whitespace-nowrap">
            SwayamSetu
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => go(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#EEF2FF] text-[#3B4FE4] font-semibold"
                    : "text-[#475569] hover:bg-[#F8FAFF] hover:text-[#0F172A]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#F1F5F9] space-y-1">
            <button
              onClick={() => go("privacy")}
              className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === "privacy"
                  ? "bg-[#EEF2FF] text-[#3B4FE4] font-semibold"
                  : "text-[#475569] hover:bg-[#F8FAFF] hover:text-[#0F172A]"
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Privacy Policy</span>
            </button>
            <button
              onClick={() => go("admin")}
              className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === "admin"
                  ? "bg-[#0F1B4C] text-white font-semibold"
                  : "text-[#475569] hover:bg-[#F8FAFF] hover:text-[#0F172A]"
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Admin Portal</span>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-[#F1F5F9] space-y-3">
          <PWAInstallButton variant="sidebar" />
          {state.mode === "demo" && (
            <button
              onClick={() => onSwitchMode("personal")}
              className="w-full py-1.5 px-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-semibold text-[#92400E] cursor-pointer hover:bg-[#FEF3C7]"
            >
              Demo Mode · Switch to Personal
            </button>
          )}
          <button
            onClick={() => go("settings")}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#F8FAFF] text-left cursor-pointer"
          >
            <LearnerAvatar avatarId={state.profile.avatarId} sizeClass="w-10 h-10" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#0F172A] truncate">
                {state.profile.fullName || "Explorer"}
              </div>
              <div className="text-[11px] text-[#64748B] truncate">{level.title}</div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header (<= 52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 flex items-center justify-between no-print">
        <div className="flex items-center gap-2">
          <SwayamSetuLogo className="w-7 h-7" />
          <span className="font-display font-extrabold text-lg text-[#0F172A]">SwayamSetu</span>
        </div>
        <button
          onClick={() => setDrawerOpen(true)}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#0F172A] cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Slide-Over Drawer for secondary sections */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="font-display font-extrabold text-lg text-[#0F172A]">Navigation</span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#F8FAFF] flex items-center justify-center cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 flex-1 overflow-y-auto">
              {DESKTOP_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => go(item.id)}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 cursor-pointer ${
                      activeSection === item.id
                        ? "bg-[#EEF2FF] text-[#3B4FE4] font-semibold"
                        : "text-[#334155]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                onClick={() => go("privacy")}
                className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 border-t border-[#F1F5F9] mt-2 pt-2 cursor-pointer ${
                  activeSection === "privacy"
                    ? "bg-[#EEF2FF] text-[#3B4FE4] font-semibold"
                    : "text-[#334155]"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Privacy Policy</span>
              </button>
              <button
                onClick={() => go("admin")}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 text-[#334155] cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                <span>Admin Portal</span>
              </button>
              <div className="pt-3">
                <PWAInstallButton variant="sidebar" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar (5 tabs, compact height) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] grid grid-cols-5 h-16 pb-safe no-print">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => go(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                active ? "text-[#3B4FE4]" : "text-[#64748B]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
