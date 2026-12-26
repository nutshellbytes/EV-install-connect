"use client";

import * as React from "react";
import Script from "next/script";
import type { TurnstileAction } from "@/lib/security/turnstile";

type TurnstileWidgetId = string;

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export interface TurnstileWidgetHandle {
  reset: () => void;
}

// Public Cloudflare Turnstile site key (matches PRODUCTION_TURNSTILE_SITE_KEY in cloudflare.config.ts).
// Falling back in production prevents client/server mismatch if a build runs without NEXT_PUBLIC_TURNSTILE_SITE_KEY.
const PRODUCTION_TURNSTILE_SITE_KEY = "0x4AAAAAAGw3O_EK-DADgLqi";

const SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
  (process.env.NODE_ENV === "production" ? PRODUCTION_TURNSTILE_SITE_KEY : "");

export const isClientTurnstileActive = Boolean(SITE_KEY);

export const TurnstileWidget = React.forwardRef<
  TurnstileWidgetHandle,
  {
    action: TurnstileAction;
    onTokenChange: (token: string) => void;
    className?: string;
  }
>(function TurnstileWidget({ action, onTokenChange, className }, ref) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const widgetIdRef = React.useRef<TurnstileWidgetId | null>(null);
  const callbackRef = React.useRef(onTokenChange);
  callbackRef.current = onTokenChange;

  const renderWidget = React.useCallback(() => {
    if (
      !SITE_KEY ||
      !containerRef.current ||
      widgetIdRef.current !== null ||
      typeof window === "undefined" ||
      !window.turnstile
    ) {
      return;
    }

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: SITE_KEY,
      action,
      theme: "light",
      callback: (token: string) => callbackRef.current(token),
      "expired-callback": () => callbackRef.current(""),
      "error-callback": () => callbackRef.current(""),
    });
  }, [action]);

  React.useEffect(() => {
    renderWidget();
    // Poll briefly in case api.js finishes attaching window.turnstile after mount
    const interval = window.setInterval(() => {
      if (widgetIdRef.current !== null) {
        window.clearInterval(interval);
        return;
      }
      renderWidget();
    }, 250);
    const stopTimer = window.setTimeout(() => window.clearInterval(interval), 10_000);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stopTimer);
      if (widgetIdRef.current !== null && typeof window !== "undefined") {
        window.turnstile?.remove?.(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [renderWidget]);

  React.useImperativeHandle(
    ref,
    () => ({
      reset() {
        if (
          widgetIdRef.current !== null &&
          typeof window !== "undefined" &&
          window.turnstile
        ) {
          window.turnstile.reset(widgetIdRef.current);
        }
        callbackRef.current("");
      },
    }),
    []
  );

  if (!SITE_KEY) {
    return null;
  }

  return (
    <div className={className}>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} />
    </div>
  );
});
