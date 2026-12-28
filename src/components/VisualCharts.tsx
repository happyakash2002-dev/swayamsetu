import React from "react";

export function ProgressRing({
  percentage,
  size = 136,
  strokeWidth = 13,
  label = "Progress",
  color = "#10B981",
  trackColor = "#E2E8F0",
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  color?: string;
  trackColor?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-label={`${label}: ${clamped}%`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono tabular-nums font-bold text-[#0F172A] text-3xl leading-none">
          {clamped}%
        </span>
        <span className="text-[11px] font-medium text-[#475569] mt-1">{label}</span>
      </div>
    </div>
  );
}

export function SkillGrowthBars({
  skills,
}: {
  skills: { name: string; score: number }[];
}) {
  const palette = ["#3B4FE4", "#2563EB", "#0EA5E9", "#10B981", "#F59E0B", "#6366F1"];
  return (
    <div className="space-y-3">
      {skills.map((item, idx) => {
        const clamped = Math.max(0, Math.min(100, Math.round(item.score)));
        return (
          <div key={item.name} className="space-y-1">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-medium text-[#0F172A] truncate pr-3">{item.name}</span>
              <span className="font-mono tabular-nums font-semibold text-[#334155]">{clamped}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#E6ECFA] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${clamped}%`,
                  backgroundColor: palette[idx % palette.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VerticalGrowthChart({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  return (
    <div className="flex items-end justify-between gap-2 sm:gap-3 h-40 pt-4">
      {data.map((pt, i) => {
        const h = Math.max(12, Math.min(100, Math.round(pt.value)));
        const isLast = i === data.length - 1;
        return (
          <div key={pt.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
            <span className="text-[11px] font-mono tabular-nums text-[#475569]">{h}%</span>
            <div className="w-full max-w-[38px] bg-[#E8EEFB] rounded-t-lg overflow-hidden h-full flex items-end">
              <div
                className="w-full rounded-t-lg transition-all duration-500 ease-out"
                style={{
                  height: `${h}%`,
                  background: isLast
                    ? "linear-gradient(180deg, #34D399 0%, #059669 100%)"
                    : "linear-gradient(180deg, #60A5FA 0%, #3B4FE4 100%)",
                }}
              />
            </div>
            <span className="text-[11px] font-medium text-[#475569] truncate max-w-full">
              {pt.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
