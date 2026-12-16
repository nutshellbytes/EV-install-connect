"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  GA_MEASUREMENT_ID,
  isAnalyticsEnabled,
  readStoredConsent,
  trackEvent,
  trackPageView,
  updateConsent,
  type ConsentChoice,
} from "@/lib/analytics/gtag";

function loadGtag() {
  if (typeof window === "undefined" || window.gtag) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };

  const stored = readStoredConsent();
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: stored ?? "denied",
    wait_for_update: 500,
  });
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    send_page_view: false,
    anonymize_ip: true,
  });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  document.head.appendChild(script);
}

/** Tracks outbound contact clicks (phone, email, installer websites) site-wide. */
function useContactClickTracking(enabled: boolean) {
  React.useEffect(() => {
    if (!enabled) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (href.startsWith("tel:")) {
        trackEvent("contact_phone_click", { page_path: window.location.pathname });
      } else if (href.startsWith("mailto:")) {
        trackEvent("contact_email_click", { page_path: window.location.pathname });
      } else if (
        /^https?:\/\//.test(href) &&
        !href.includes(window.location.hostname)
      ) {
        trackEvent("outbound_website_click", {
          page_path: window.location.pathname,
          link_domain: (() => {
            try {
              return new URL(href).hostname;
            } catch {
              return "";
            }
          })(),
        });
      }
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [enabled]);
}

export function GoogleAnalytics() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const enabled = isAnalyticsEnabled() && !isAdmin;

  const [consent, setConsent] = React.useState<ConsentChoice | null | "unknown">(
    "unknown"
  );
  const loadedRef = React.useRef(false);

  React.useEffect(() => {
    if (!enabled) return;
    setConsent(readStoredConsent());

    // Defer gtag.js until the browser is idle so it never competes with page rendering.
    const start = () => {
      if (loadedRef.current) return;
      loadedRef.current = true;
      loadGtag();
      trackPageView(window.location.pathname + window.location.search);
    };
    const idle = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (idle) {
      idle(start, { timeout: 2500 });
    } else {
      setTimeout(start, 1200);
    }
  }, [enabled]);

  // Route-change page views (skip the first render, handled on load)
  const firstPathRef = React.useRef(true);
  React.useEffect(() => {
    if (!enabled) return;
    if (firstPathRef.current) {
      firstPathRef.current = false;
      return;
    }
    if (loadedRef.current) {
      trackPageView(window.location.pathname + window.location.search);
    }
  }, [pathname, enabled]);

  useContactClickTracking(enabled);

  if (!enabled || consent !== null) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Analytics cookie preferences"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:bottom-4"
    >
      <p className="text-xs leading-snug text-ink/80">
        We use analytics cookies to improve EVInstallConnect.{" "}
        <a
          href="/privacy"
          className="font-semibold text-obsidian underline underline-offset-2"
        >
          Privacy policy
        </a>
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            updateConsent("denied");
            setConsent("denied");
          }}
          className="inline-flex h-7 items-center rounded-full border border-border-strong bg-white px-3 text-[11px] font-bold text-obsidian transition-colors hover:border-obsidian cursor-pointer"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => {
            updateConsent("granted");
            setConsent("granted");
          }}
          className="inline-flex h-7 items-center rounded-full bg-obsidian px-3.5 text-[11px] font-bold text-white transition-colors hover:bg-forest cursor-pointer"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
