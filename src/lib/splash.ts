export const SPLASH_KEY = "orozcos-splash-seen";
export const SPLASH_PENDING_CLASS = "splash-pending";

export function shouldShowSplash(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname;
  if (path !== "/" && path !== "") return false;
  try {
    return sessionStorage.getItem(SPLASH_KEY) === null;
  } catch {
    return false;
  }
}

export function markSplashPending() {
  document.documentElement.classList.add(SPLASH_PENDING_CLASS);
}

export function clearSplashPending() {
  document.documentElement.classList.remove(SPLASH_PENDING_CLASS);
}

export function markSplashSeen() {
  try {
    sessionStorage.setItem(SPLASH_KEY, "1");
  } catch {
    /* private browsing / blocked storage */
  }
  clearSplashPending();
}

/** Inline script — runs in <head> before first paint on the homepage. */
export const SPLASH_BOOT_SCRIPT = `(function(){try{var p=location.pathname;if(p!=='/'&&p!=='')return;if(sessionStorage.getItem('${SPLASH_KEY}'))return;document.documentElement.classList.add('${SPLASH_PENDING_CLASS}');}catch(e){}})();`;

/** Critical CSS so splash works before the main stylesheet loads. */
export const SPLASH_CRITICAL_CSS = `html.splash-pending .splash-page-content{visibility:hidden}html.splash-pending body{overflow:hidden;background:#1a1a1a}.splash-static-overlay{display:none;position:fixed;inset:0;z-index:100;background:linear-gradient(180deg,#2a2a2a,#1a1a1a)}html.splash-pending .splash-static-overlay{display:block}html.splash-react-active .splash-static-overlay{display:none}`;
