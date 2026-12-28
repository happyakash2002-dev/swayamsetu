import React from "react";
import { ThemeMotif } from "../types.ts";

export function SwayamSetuLogo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ssPeakGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="ssPeakBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <path d="M8 46L26 16L39 36L47 24L58 46H8Z" fill="url(#ssPeakGold)" />
      <path d="M12 46L27 22L38 40L47 28L55 46H12Z" fill="url(#ssPeakBlue)" />
      <path d="M27 22L22 30H32L27 22Z" fill="#FFFFFF" fillOpacity="0.92" />
      <path d="M47 28L43.5 33.5H50.5L47 28Z" fill="#FFFFFF" fillOpacity="0.88" />
      <path d="M6 50C20 43 44 43 58 50" stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function MountainSunriseHero({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 960 540"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyHero" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#162976" />
          <stop offset="38%" stopColor="#3B5BF0" />
          <stop offset="68%" stopColor="#93C5FD" />
          <stop offset="88%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <radialGradient id="sunGlowHero" cx="62%" cy="62%" r="36%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#FBBF24" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="farPeak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E0E7FF" />
          <stop offset="55%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#3730A3" />
        </linearGradient>
        <linearGradient id="midPeak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#1E296B" />
        </linearGradient>
        <linearGradient id="foreCliff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E2A5E" />
          <stop offset="100%" stopColor="#090E2B" />
        </linearGradient>
      </defs>
      <rect width="960" height="540" fill="url(#skyHero)" />
      <circle cx="595" cy="318" r="220" fill="url(#sunGlowHero)" />
      <circle cx="595" cy="318" r="56" fill="#FEF9C3" fillOpacity="0.92" />

      {/* Subtle cloud bands */}
      <ellipse cx="220" cy="175" rx="140" ry="22" fill="#FFFFFF" fillOpacity="0.16" />
      <ellipse cx="760" cy="150" rx="160" ry="24" fill="#FFFFFF" fillOpacity="0.18" />
      <ellipse cx="420" cy="240" rx="180" ry="18" fill="#FEF3C7" fillOpacity="0.22" />

      {/* Far snow peaks */}
      <path d="M-20 420L120 265L225 340L370 190L520 330L665 215L805 320L980 230V540H-20V420Z" fill="url(#farPeak)" />
      <path d="M370 190L315 248L365 232L390 258L425 242L370 190Z" fill="#FFFFFF" fillOpacity="0.88" />
      <path d="M665 215L620 262L660 250L690 272L715 256L665 215Z" fill="#FEF9C3" fillOpacity="0.86" />
      <path d="M120 265L80 310L116 298L142 320L160 302L120 265Z" fill="#FFFFFF" fillOpacity="0.72" />

      {/* Valley mist */}
      <rect x="0" y="340" width="960" height="80" fill="url(#sunGlowHero)" opacity="0.4" />

      {/* Mid ridges */}
      <path d="M-20 465L160 315L340 405L515 310L705 400L980 295V540H-20V465Z" fill="url(#midPeak)" opacity="0.92" />

      {/* Foreground cliff with lone explorer silhouette */}
      <path d="M-20 540L-20 390L180 365L310 420L455 440L640 485L980 415V540H-20Z" fill="url(#foreCliff)" />
      {/* Subtle golden bridge arc on horizon */}
      <path d="M295 430Q520 362 735 426" stroke="#FBBF24" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="6 6" />

      {/* Explorer standing / looking toward sunrise */}
      <g transform="translate(215, 314)" fill="#0B1235">
        <circle cx="14" cy="10" r="8" />
        <path d="M4 22C8 19 20 19 24 22L28 45L20 56H9L1 45L4 22Z" />
        <path d="M12 52L7 68H15L17 56L22 68H29L22 51Z" />
      </g>
    </svg>
  );
}

export function MonthlyThemeBanner({
  motif,
  className = "",
}: {
  motif: ThemeMotif;
  className?: string;
}) {
  const configs: Record<
    ThemeMotif,
    { bg: string; accent: string; accent2: string; label: string }
  > = {
    marketing: {
      bg: "from-[#EDE9FE] via-[#FCE7F3] to-[#DBEAFE]",
      accent: "#F59E0B",
      accent2: "#3B4FE4",
      label: "Communication & Reach",
    },
    psychology: {
      bg: "from-[#E0E7FF] via-[#F3E8FF] to-[#CFFAFE]",
      accent: "#6366F1",
      accent2: "#0EA5E9",
      label: "Mind & Human Behaviour",
    },
    finance: {
      bg: "from-[#DCFCE7] via-[#E0F2FE] to-[#FEF9C3]",
      accent: "#10B981",
      accent2: "#D97706",
      label: "Value & Growth Systems",
    },
    agriculture: {
      bg: "from-[#DCFCE7] via-[#ECFCCB] to-[#FEF3C7]",
      accent: "#059669",
      accent2: "#65A30D",
      label: "Earth & Sustainability",
    },
    tech: {
      bg: "from-[#DBEAFE] via-[#E0E7FF] to-[#CCFBF1]",
      accent: "#2563EB",
      accent2: "#0D9488",
      label: "Systems & Intelligence",
    },
    leadership: {
      bg: "from-[#FEF3C7] via-[#E0E7FF] to-[#FCE7F3]",
      accent: "#D97706",
      accent2: "#3B4FE4",
      label: "Direction & Stewardship",
    },
    science: {
      bg: "from-[#CFFAFE] via-[#E0E7FF] to-[#F3E8FF]",
      accent: "#0284C7",
      accent2: "#7C3AED",
      label: "Inquiry & Evidence",
    },
    humanities: {
      bg: "from-[#FEF3C7] via-[#FFEDD5] to-[#E0E7FF]",
      accent: "#B45309",
      accent2: "#3B4FE4",
      label: "Rhetoric & Wisdom",
    },
  };

  const c = configs[motif] || configs.marketing;

  return (
    <div className={`relative overflow-hidden bg-gradient-to-r ${c.bg} ${className}`}>
      <svg
        viewBox="0 0 800 160"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <circle cx="670" cy="40" r="85" fill={c.accent} fillOpacity="0.16" />
        <circle cx="140" cy="145" r="105" fill={c.accent2} fillOpacity="0.14" />
        <path
          d="M0 120 Q200 72 400 112 T800 92 V160 H0 Z"
          fill="#FFFFFF"
          fillOpacity="0.45"
        />
        {motif === "marketing" && (
          <g transform="translate(565, 22)">
            <path d="M18 52L76 22V86L18 56V52Z" fill={c.accent} />
            <path d="M76 22L88 18V90L76 86V22Z" fill={c.accent2} />
            <rect x="28" y="64" width="14" height="28" rx="6" fill={c.accent2} />
            <path d="M104 36L122 24M106 54H130M104 72L122 84" stroke={c.accent2} strokeWidth="5" strokeLinecap="round" />
          </g>
        )}
        {motif === "psychology" && (
          <g transform="translate(560, 22)">
            <circle cx="68" cy="54" r="38" stroke={c.accent} strokeWidth="4" fill="#FFFFFF" fillOpacity="0.6" />
            <circle cx="52" cy="48" r="7" fill={c.accent2} />
            <circle cx="84" cy="48" r="7" fill={c.accent} />
            <circle cx="68" cy="70" r="7" fill={c.accent2} />
            <path d="M52 48L84 48L68 70Z" stroke={c.accent} strokeWidth="3" strokeOpacity="0.65" />
          </g>
        )}
        {motif === "finance" && (
          <g transform="translate(555, 28)">
            <rect x="10" y="64" width="22" height="36" rx="6" fill={c.accent2} fillOpacity="0.7" />
            <rect x="44" y="42" width="22" height="58" rx="6" fill={c.accent} fillOpacity="0.85" />
            <rect x="78" y="18" width="22" height="82" rx="6" fill={c.accent} />
            <path d="M6 56L48 28L96 8" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
        {motif === "agriculture" && (
          <g transform="translate(570, 18)">
            <path d="M58 104V52" stroke={c.accent} strokeWidth="7" strokeLinecap="round" />
            <path d="M58 64C28 64 14 40 22 20C44 22 60 38 58 64Z" fill={c.accent} />
            <path d="M58 54C88 54 104 30 96 10C74 12 58 28 58 54Z" fill={c.accent2} />
          </g>
        )}
        {motif === "tech" && (
          <g transform="translate(558, 22)">
            <rect x="20" y="20" width="90" height="68" rx="14" stroke={c.accent} strokeWidth="4" fill="#FFFFFF" fillOpacity="0.65" />
            <circle cx="48" cy="54" r="10" fill={c.accent2} />
            <circle cx="84" cy="40" r="7" fill={c.accent} />
            <circle cx="84" cy="68" r="7" fill={c.accent} />
            <path d="M58 50L77 42M58 58L77 66" stroke={c.accent} strokeWidth="3.5" />
          </g>
        )}
        {motif === "leadership" && (
          <g transform="translate(565, 22)">
            <path d="M12 94L52 24L82 72L98 48L124 94H12Z" fill={c.accent2} fillOpacity="0.88" />
            <path d="M52 24V4" stroke={c.accent} strokeWidth="4" strokeLinecap="round" />
            <path d="M52 6H78L70 14L78 22H52Z" fill={c.accent} />
          </g>
        )}
        {motif === "science" && (
          <g transform="translate(570, 20)">
            <ellipse cx="58" cy="54" rx="48" ry="20" stroke={c.accent} strokeWidth="3.5" />
            <ellipse cx="58" cy="54" rx="48" ry="20" transform="rotate(60 58 54)" stroke={c.accent2} strokeWidth="3.5" />
            <ellipse cx="58" cy="54" rx="48" ry="20" transform="rotate(-60 58 54)" stroke={c.accent} strokeWidth="3.5" />
            <circle cx="58" cy="54" r="9" fill={c.accent2} />
          </g>
        )}
        {motif === "humanities" && (
          <g transform="translate(562, 28)">
            <path d="M12 22C32 14 50 18 62 28V88C50 78 32 76 12 84V22Z" fill="#FFFFFF" stroke={c.accent2} strokeWidth="3.5" />
            <path d="M112 22C92 14 74 18 62 28V88C74 78 92 76 112 84V22Z" fill="#FFFFFF" stroke={c.accent} strokeWidth="3.5" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function CoachMascot({ className = "w-28 h-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="botShell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DCE4FF" />
        </linearGradient>
        <linearGradient id="botVisor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E2A78" />
          <stop offset="100%" stopColor="#0F1B4C" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="70" r="58" fill="#EEF2FF" />
      <circle cx="108" cy="28" r="14" fill="#FEF08A" />
      <path d="M108 18V38M98 28H118" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      {/* Antenna */}
      <path d="M70 30V18" stroke="#3B4FE4" strokeWidth="4" strokeLinecap="round" />
      <circle cx="70" cy="15" r="6" fill="#FBBF24" />
      {/* Ears */}
      <rect x="24" y="54" width="12" height="24" rx="6" fill="#3B4FE4" />
      <rect x="104" y="54" width="12" height="24" rx="6" fill="#3B4FE4" />
      {/* Head */}
      <rect x="32" y="34" width="76" height="60" rx="26" fill="url(#botShell)" stroke="#C7D2FE" strokeWidth="2.5" />
      {/* Visor */}
      <rect x="43" y="47" width="54" height="32" rx="14" fill="url(#botVisor)" />
      {/* Eyes */}
      <circle cx="58" cy="61" r="6" fill="#38BDF8" />
      <circle cx="82" cy="61" r="6" fill="#38BDF8" />
      <circle cx="60" cy="59" r="2" fill="#FFFFFF" />
      <circle cx="84" cy="59" r="2" fill="#FFFFFF" />
      {/* Smile */}
      <path d="M62 70C65 73 75 73 78 70" stroke="#34D399" strokeWidth="2.8" strokeLinecap="round" />
      {/* Body */}
      <rect x="48" y="98" width="44" height="24" rx="12" fill="#3B4FE4" />
      <circle cx="70" cy="110" r="5" fill="#FBBF24" />
    </svg>
  );
}

export function TrophyBurst({ className = "w-28 h-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cupGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="68" r="50" fill="#FBBF24" fillOpacity="0.18" />
      <circle cx="28" cy="36" r="5" fill="#34D399" />
      <circle cx="114" cy="32" r="4" fill="#60A5FA" />
      <circle cx="118" cy="84" r="5" fill="#FBBF24" />
      <circle cx="24" cy="86" r="4" fill="#A78BFA" />
      {/* Handles */}
      <path d="M44 40H30C30 60 36 72 48 72" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" />
      <path d="M96 40H110C110 60 104 72 92 72" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" />
      {/* Cup */}
      <path d="M42 28H98V58C98 76 85 88 70 88C55 88 42 76 42 58V28Z" fill="url(#cupGold)" />
      {/* Stem & base */}
      <rect x="63" y="86" width="14" height="18" rx="4" fill="#D97706" />
      <rect x="46" y="102" width="48" height="12" rx="6" fill="#F59E0B" />
      <path d="M70 43L73.5 50.5L82 51.5L75.8 57.2L77.5 65.5L70 61.5L62.5 65.5L64.2 57.2L58 51.5L66.5 50.5L70 43Z" fill="#FFFBEB" />
    </svg>
  );
}

export const AVATAR_PRESETS = [
  { id: "explorer-1", label: "Indigo Summit", bg: "from-[#3B4FE4] to-[#1E2A78]", shirt: "#FBBF24", skin: "#F1C27D", hair: "#1E293B" },
  { id: "explorer-2", label: "Emerald Horizon", bg: "from-[#10B981] to-[#047857]", shirt: "#FFFFFF", skin: "#E0AC69", hair: "#0F172A" },
  { id: "explorer-3", label: "Sunrise Peak", bg: "from-[#F59E0B] to-[#B45309]", shirt: "#1E2A78", skin: "#C68642", hair: "#111827" },
  { id: "explorer-4", label: "Sky Voyager", bg: "from-[#0EA5E9] to-[#2563EB]", shirt: "#FDE047", skin: "#FFDBAC", hair: "#3B2F2F" },
];

export function LearnerAvatar({
  avatarId = "explorer-1",
  sizeClass = "w-12 h-12",
}: {
  avatarId?: string;
  sizeClass?: string;
}) {
  const preset = AVATAR_PRESETS.find((a) => a.id === avatarId) || AVATAR_PRESETS[0];
  return (
    <div
      className={`rounded-full bg-gradient-to-br ${preset.bg} flex items-end justify-center overflow-hidden ring-2 ring-white shadow-sm shrink-0 ${sizeClass}`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <path d="M12 64C12 48 22 42 32 42C42 42 52 48 52 64" fill={preset.shirt} />
        <circle cx="32" cy="27" r="13" fill={preset.skin} />
        <path d="M19 25C19 15 25 11 32 11C40 11 45 16 45 25C41 21 25 21 19 25Z" fill={preset.hair} />
        <circle cx="27.5" cy="27" r="1.7" fill="#0F172A" />
        <circle cx="36.5" cy="27" r="1.7" fill="#0F172A" />
        <path d="M27.5 33C29.5 35 34.5 35 36.5 33" stroke="#7C2D12" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
}
