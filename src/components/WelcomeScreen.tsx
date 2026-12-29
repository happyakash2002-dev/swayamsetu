import React from "react";
import { ArrowRight, Compass, ShieldCheck, BookOpen, Gamepad2 } from "lucide-react";
import { MountainSunriseHero, SwayamSetuLogo } from "./Artwork.tsx";
import { PWAInstallButton } from "./PWAInstallButton.tsx";

interface WelcomeScreenProps {
  onStartOnboarding: () => void;
  onStartDemo: () => void;
  onOpenAdmin: () => void;
  onOpenPrivacy: () => void;
  onOpenDeleteAccount: () => void;
}

export function WelcomeScreen({
  onStartOnboarding,
  onStartDemo,
  onOpenAdmin,
  onOpenPrivacy,
  onOpenDeleteAccount,
}: WelcomeScreenProps) {
  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#0F1B4C] text-white flex flex-col">
      {/* Background artwork */}
      <MountainSunriseHero className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0F1B4C]/70 via-[#0F1B4C]/35 to-[#0B1235]/95" />

      {/* Clean 3-zone top bar */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-6 lg:px-12 py-5 max-w-7xl w-full mx-auto">
        <div className="flex items-center gap-2.5 shrink-0">
          <SwayamSetuLogo className="w-8 h-8" />
          <span className="font-display font-bold text-xl tracking-tight whitespace-nowrap">
            SwayamSetu
          </span>
        </div>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/85">
          <a href="#journey" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            How It Works
          </a>
          <a href="#pillars" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Zero-Cost Policy
          </a>
          <button
            onClick={onOpenPrivacy}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Privacy Policy
          </button>
          <button
            onClick={onOpenAdmin}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin Portal
          </button>
        </nav>
        <button
          onClick={onStartOnboarding}
          className="px-4 py-2 text-sm font-semibold rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Get Started
        </button>
      </header>

      {/* Main Hero */}
      <main className="relative z-10 flex-1 flex items-center max-w-7xl w-full mx-auto px-6 lg:px-12 py-10 lg:py-16">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center w-full">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#FDE68A] tracking-wide">
              <span>Learn</span>
              <span aria-hidden="true">·</span>
              <span>Grow</span>
              <span aria-hidden="true">·</span>
              <span>Achieve</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight text-white">
              Tell us who you want to become.
            </h1>

            <p className="text-base sm:text-lg text-blue-100/90 max-w-2xl leading-relaxed">
              SwayamSetu turns any three open-ended ambitions into a personalized learning roadmap, dynamic themed calendar, verified free resources, Brain Arena challenges, and real-life practical assessments.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={onStartOnboarding}
                className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] font-display font-bold text-sm sm:text-base flex items-center gap-2 shadow-lg shadow-[#F59E0B]/25 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onStartDemo}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-white/12 hover:bg-white/22 backdrop-blur-md border border-white/25 text-white font-semibold text-sm sm:text-base flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#FDE68A]" />
                <span>Explore Demo Journey</span>
              </button>
              <PWAInstallButton variant="dark" />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100/75 pt-1">
              <span>Local browser privacy · Free open-license resources only</span>
              <span aria-hidden="true">·</span>
              <button
                onClick={onOpenPrivacy}
                className="text-[#FDE68A] hover:underline cursor-pointer"
              >
                Privacy Policy
              </button>
              <span aria-hidden="true">·</span>
              <button
                onClick={onOpenDeleteAccount}
                className="text-blue-100/90 hover:text-white hover:underline cursor-pointer"
              >
                Delete Account
              </button>
            </div>
          </div>

          <div id="journey" className="lg:col-span-5">
            <div className="rounded-3xl bg-[#0F1B4C]/75 backdrop-blur-xl border border-white/15 p-6 sm:p-7 space-y-5 shadow-2xl">
              <h2 className="font-display text-lg font-bold text-white">
                Your Personal AI Growth Companion
              </h2>
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#3B4FE4]/40 flex items-center justify-center shrink-0">
                    <Compass className="w-5 h-5 text-[#FDE68A]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Three Open-Ended Ambitions</h3>
                    <p className="text-xs text-blue-100/80 mt-0.5 leading-relaxed">
                      No closed course catalog. Describe what to learn, improve, or become in your own words.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#10B981]/30 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5 text-[#6EE7B7]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Zero-Cost Verified Library</h3>
                    <p className="text-xs text-blue-100/80 mt-0.5 leading-relaxed">
                      Every link records creator, license, attribution, and verification status across open platforms.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/30 flex items-center justify-center shrink-0">
                    <Gamepad2 className="w-5 h-5 text-[#FDE68A]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Brain Arena & Real Scenarios</h3>
                    <p className="text-xs text-blue-100/80 mt-0.5 leading-relaxed">
                      Learn through mysteries, negotiations, debates, and rubric-backed real-life simulations.
                    </p>
                  </div>
                </div>
                <div id="pillars" className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-blue-200" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Ethics & Ownership Clarity</h3>
                    <p className="text-xs text-blue-100/80 mt-0.5 leading-relaxed">
                      Separates licensed, public-domain, platform, and AI content with transparent attribution.
                    </p>
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-white/10 text-xs text-blue-100/75 flex items-center justify-between gap-2">
                <span>Demo profile: Akash Joshi</span>
                <button
                  onClick={onStartDemo}
                  className="text-[#FDE68A] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                >
                  Open Demo →
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
