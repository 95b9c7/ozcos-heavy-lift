import { useCallback, useEffect, useState } from "react";

import globeLogoImg from "@/assets/globe-logo.png";

const SPLASH_KEY = "orozcos-splash-seen";
const HOLD_MS = 2900;
const EXIT_MS = 650;

type SplashPhase = "idle" | "visible" | "exiting" | "hidden";

export function SplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>("idle");

  const dismiss = useCallback(() => {
    setPhase((current) => {
      if (current === "exiting" || current === "hidden") return current;
      sessionStorage.setItem(SPLASH_KEY, "1");
      window.setTimeout(() => setPhase("hidden"), EXIT_MS);
      return "exiting";
    });
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem(SPLASH_KEY)) {
      setPhase("hidden");
      return;
    }

    setPhase("visible");
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(dismiss, HOLD_MS);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = "";
    };
  }, [dismiss]);

  useEffect(() => {
    if (phase === "exiting" || phase === "hidden") {
      document.body.style.overflow = "";
    }
  }, [phase]);

  if (phase === "idle" || phase === "hidden") return null;

  const isExiting = phase === "exiting";

  return (
    <div
      role="presentation"
      aria-hidden={isExiting}
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex cursor-pointer items-center justify-center transition-opacity duration-500 ease-out ${
        isExiting ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{ background: "var(--gradient-steel)" }}
    >
      <div
        className={`absolute inset-x-0 top-0 h-1 origin-left bg-primary ${
          isExiting ? "opacity-0" : "animate-[splash-red-sweep_0.25s_ease-out_forwards]"
        }`}
      />

      <div
        className={`splash-rig-exit flex items-center justify-center px-8 ${
          isExiting ? "animate-[splash-rig-exit_0.65s_ease-in_forwards]" : ""
        }`}
      >
        <img
          src={globeLogoImg}
          alt="Laredo Orozco's Crane & Towing"
          width={400}
          height={500}
          className={`splash-logo-descend mx-auto w-[min(72vw,280px)] max-w-xs drop-shadow-[0_16px_48px_rgba(0,0,0,0.55)] sm:w-80 ${
            isExiting
              ? "opacity-100"
              : "animate-[splash-logo-descend_1s_0.15s_cubic-bezier(0.22,1,0.36,1)_forwards] opacity-0"
          }`}
        />
      </div>
    </div>
  );
}
