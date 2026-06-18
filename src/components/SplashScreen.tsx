import { useCallback, useEffect, useLayoutEffect, useState } from "react";

import globeLogoImg from "@/assets/globe-logo.png";
import { clearSplashPending, markSplashSeen, shouldShowSplash } from "@/lib/splash";

const HOLD_MS = 2900;
const EXIT_MS = 650;

type SplashPhase = "hidden" | "visible" | "exiting";

export function SplashStaticOverlay() {
  return (
    <div
      id="splash-static"
      className="splash-static-overlay fixed inset-0 z-[100]"
      style={{ background: "var(--gradient-steel)" }}
      aria-hidden="true"
    />
  );
}

export function SplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>("hidden");

  const dismiss = useCallback(() => {
    setPhase((current) => {
      if (current === "exiting" || current === "hidden") return current;
      markSplashSeen();
      window.setTimeout(() => setPhase("hidden"), EXIT_MS);
      return "exiting";
    });
  }, []);

  useEffect(() => {
    if (!shouldShowSplash()) {
      clearSplashPending();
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

  useLayoutEffect(() => {
    if (phase === "visible" || phase === "exiting") {
      document.documentElement.classList.add("splash-react-active");
    } else {
      document.documentElement.classList.remove("splash-react-active");
    }
  }, [phase]);

  useEffect(() => {
    if (phase === "exiting" || phase === "hidden") {
      clearSplashPending();
      document.body.style.overflow = "";
    }
  }, [phase]);

  if (phase === "hidden") return null;

  const isExiting = phase === "exiting";

  return (
    <div
      role="presentation"
      aria-hidden={isExiting}
      onClick={dismiss}
      className={`fixed inset-0 z-[101] flex cursor-pointer items-center justify-center transition-opacity duration-500 ease-out ${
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
